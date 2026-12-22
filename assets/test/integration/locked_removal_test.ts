import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import {
  rootContainer,
  simulateJoinedView,
  stubChannel,
} from "../test_helpers";

describe("removal while a placement waits behind a lock", () => {
  let socket: LiveSocket;
  let view: any;
  let events: string[];

  const by = (id: string) => document.getElementById(id)!;
  const update = (diff: object) => view.update(diff, []);
  const hold = (id: string) =>
    view.putRef(
      [{ el: by(id), lock: true, loading: true }],
      "event",
      "click",
    )[0];
  const ack = (ref: number) => view.undoRefs(ref, "event");

  beforeEach(() => {
    events = [];
    socket = new LiveSocket("/live", Socket, {
      hooks: {
        Card: {
          mounted() {
            events.push("mount");
          },
          destroyed() {
            events.push("destroy");
          },
        },
      },
    });
    const el = rootContainer("");
    el.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(el, socket);
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  // Imagine the following DOM and sequence of events:
  //   1. `#old-box` contains a hooked `<article id="card">` and a joined
  //      nested LiveView `#child`.
  //   2. `#to` is locked and Diff 1 moves `#old-box` into `#to`, parking
  //      `#old-box` off-DOM.
  //   3. Before `#to` unlocks, Diff 2 replaces `#old-box` with `#new-box`
  //      keeping `#card` and `#child` inside.
  //   4. Destroying obsolete parked `#old-box` must park its surviving keyed
  //      descendants first (recognizing them even though `#old-box` is detached)
  //      so `#card`'s hook and `#child`'s LiveView stay connected and responsive.
  test("replacing a parked wrapper keeps the hook and child LiveView inside it alive", () => {
    const box = (id: string) =>
      `<div id="${id}"><article id="card" phx-hook="Card"><div id="child" data-phx-session="child" data-phx-parent-id="root" data-phx-root-id="root"></div></article></div>`;
    update({
      0: box("old-box"),
      1: "",
      s: ['<section id="from">', '</section><section id="to">', "</section>"],
    });
    const card = by("card");
    const child: any = socket.getViewByEl(by("child"));
    stubChannel(child);
    child.onJoin({
      rendered: { 0: "one", s: ["<b>", "</b>"] },
      liveview_version: socket.version(),
    });
    child.isConnected = () => true;

    const ref = hold("to");
    update({ 0: "", 1: box("old-box") });
    expect(child.isDestroyed()).toBe(false);
    update({ 1: box("new-box") });
    ack(ref);

    expect(by("new-box").firstElementChild).toBe(card);
    expect(child.isDestroyed()).toBe(false);
    expect(socket.getViewByEl(by("child"))).toBe(child);
    expect(events).toEqual(["mount"]);
    child.update({ 0: "two" }, []);
    expect(by("child").textContent).toBe("two");
  });

  // Imagine the following DOM and sequence of events:
  //   1. `#from` holds parent LiveComponent 1 and is locked.
  //   2. Diff 1 removes parent 1 (it remains visible behind `#from`).
  //   3. Two updates to parent 1 render child 2, then clear or replace it with
  //      child 3 (and optionally restore child 2 before returning parent 1).
  //   4. No intermediate child may be destroyed before unlock (since a later
  //      update could restore it), and once `#from` unlocks every truly
  //      unreferenced intermediate child is reported and destroyed without leak.
  test.each(["replace", "clear", "return", "restore"])(
    "a removed parent renders a child then drops it before the source unlocks (%s)",
    async (mode) => {
      const calls: {
        event: string;
        cids: number[];
        resolve: (value: any) => void;
      }[] = [];
      view.pushWithReply = (_ref: any, event: string, { cids }: any) =>
        new Promise((resolve) => calls.push({ event, cids, resolve }));

      update({
        0: 1,
        1: "",
        s: ['<section id="from">', '</section><section id="to">', "</section>"],
        c: { 1: { 0: "", r: 1, s: ['<div id="parent">', "</div>"] } },
      });
      const ref = hold("from");
      update({ 0: "" });
      update({
        c: {
          1: { 0: 2 },
          2: { 0: "first", r: 1, s: ['<i id="first">', "</i>"] },
        },
      });
      expect(calls).toEqual([]);
      if (mode === "clear") {
        update({ c: { 1: { 0: "" } } });
      } else {
        update({
          c: {
            1: { 0: 3 },
            3: { 0: "second", r: 1, s: ['<i id="second">', "</i>"] },
          },
        });
      }
      if (mode === "restore") update({ c: { 1: { 0: 2 } } });
      const returns = mode === "return" || mode === "restore";
      // Any unreferenced intermediate child may already be marked via
      // `cids_will_destroy`, while a child restored before confirmation arrives
      // must NOT be destroyed because the parent references it again.
      if (mode === "restore") {
        // Resolve the earlier `cids_will_destroy [2]` while `#from` is still locked:
        // parent 1 now references 2 again, so 2 must survive!
        const firstCall = calls.find(
          (c) => c.event === "cids_will_destroy" && c.cids.includes(2),
        );
        if (firstCall) {
          firstCall.resolve({ type: "ok", resp: { cids: firstCall.cids } });
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      if (returns) update({ 1: 1 });
      ack(ref);

      const resolved = new Set<object>();
      while (calls.some((c) => !resolved.has(c))) {
        for (const call of [...calls]) {
          if (resolved.has(call)) continue;
          resolved.add(call);
          call.resolve({ type: "ok", resp: { cids: call.cids } });
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      const deleted = calls
        .filter((c) => c.event === "cids_destroyed")
        .flatMap((c) => c.cids)
        .sort();
      expect(deleted).toEqual(
        mode === "restore"
          ? [3]
          : mode === "return"
            ? [2]
            : mode === "clear"
              ? [1, 2]
              : [1, 2, 3],
      );
      expect(Object.keys(view.rendered.get().c)).toEqual(
        mode === "restore" ? ["1", "2"] : mode === "return" ? ["1", "3"] : [],
      );
      if (returns) {
        expect(by("to").textContent).toBe(
          mode === "restore" ? "first" : "second",
        );
      }
    },
  );

  // Imagine the following DOM and sequence of events:
  //   1. Parent component 1 contains `<div id="ig" phx-update="ignore"></div>`.
  //      A `send_update` renders child 2 inside `#ig`, so `Rendered` references
  //      child 2 even though `#ig` stays empty in the DOM.
  //   2. `#from` is locked and parent 1 is removed from the copy while still
  //      visible in `#from`.
  //   3. `maybePushComponentsDestroyed` must filter out still-present parents
  //      BEFORE expanding `withRenderedChildren`, otherwise child 2 is destroyed
  //      alone while parent 1 stays unmarked, crashing when parent 1 returns.
  test("a child behind phx-update=ignore is not destroyed ahead of its locked parent", async () => {
    const calls: {
      event: string;
      cids: number[];
      resolve: (value: any) => void;
    }[] = [];
    view.pushWithReply = (_ref: any, event: string, { cids }: any) =>
      new Promise((resolve) => calls.push({ event, cids, resolve }));

    update({
      0: 1,
      1: "",
      s: ['<section id="from">', '</section><section id="to">', "</section>"],
      c: {
        1: {
          0: "",
          r: 1,
          s: [
            '<div id="parent"><div id="ig" phx-update="ignore">',
            "</div></div>",
          ],
        },
      },
    });
    update({
      c: {
        1: { 0: 2 },
        2: { 0: "first", r: 1, s: ['<i id="first">', "</i>"] },
      },
    });
    expect(by("ig").childElementCount).toBe(0);
    expect(calls).toEqual([]);

    const ref = hold("from");
    update({ 0: "" });
    for (const call of calls) {
      call.resolve({ type: "ok", resp: { cids: call.cids } });
      await new Promise((r) => setTimeout(r, 0));
    }
    update({ 1: 1 });
    ack(ref);

    expect(by("to").contains(by("parent"))).toBe(true);
    expect(calls).toEqual([]);
  });
});

describe("children referenced inside ignored regions", () => {
  let socket: LiveSocket;
  let view: any;
  let calls: { event: string; cids: number[]; resolve: (value: any) => void }[];
  const by = (id: string) => document.getElementById(id)!;
  const update = (diff: object) => view.update(diff, []);
  const hold = () =>
    view.putRef(
      [{ el: by("from"), lock: true, loading: true }],
      "event",
      "click",
    )[0];
  const ack = (ref: number) => view.undoRefs(ref, "event");
  const child = () => ({ 0: "first", r: 1, s: ['<i id="first">', "</i>"] });
  const flush = async () => {
    for (const call of calls) {
      call.resolve({ type: "ok", resp: { cids: call.cids } });
      await new Promise((r) => setTimeout(r, 0));
    }
    return calls
      .filter((c) => c.event === "cids_destroyed")
      .flatMap((c) => c.cids)
      .sort();
  };

  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
    const el = rootContainer("");
    el.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(el, socket);
    calls = [];
    view.pushWithReply = (_ref: any, event: string, { cids }: any) =>
      new Promise((resolve) => calls.push({ event, cids, resolve }));
    update({
      0: 1,
      1: "",
      2: "0",
      s: [
        '<section id="from">',
        '</section><div id="to" phx-update="ignore">',
        '</div><span id="tick">',
        "</span>",
      ],
      c: {
        1: {
          0: "",
          r: 1,
          s: [
            '<div id="parent"><div id="ig" phx-update="ignore">',
            "</div></div>",
          ],
        },
      },
    });
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  // Imagine the following DOM and sequence of events:
  //   1. Parent component 1 renders child 2 inside its ignored `#ig` div.
  //   2. In one diff, the view removes parent 1 and renders child 2 inside the
  //      LiveView's ignored `#to` div (or removes both in `"remove"` mode).
  //   3. Because child 2 has no DOM element in either ignored region,
  //      `excludeIgnoredReferences` must check active `Rendered` references so
  //      only parent 1 is destroyed and subsequent view updates do not crash.
  test.each(["normal", "locked", "remove"])(
    "a child moves to another ignored region in the same diff (%s)",
    async (mode) => {
      update({ c: { 1: { 0: 2 }, 2: child() } });
      expect(by("ig").childElementCount).toBe(0);
      const ref = mode === "locked" ? hold() : null;
      update(
        mode === "remove"
          ? { 0: "" }
          : { 0: "", 1: 2, c: { 2: { 0: "moved" } } },
      );
      if (ref !== null) ack(ref);
      const deleted = await flush();
      expect(by("to").childElementCount).toBe(0);
      update({ 2: "1" });
      expect(by("tick").textContent).toBe("1");
      expect(deleted).toEqual(mode === "remove" ? [1, 2] : [1]);
    },
  );

  // An unseen child was added and cleared under a locked removed parent, then
  // placed inside the LiveView's ignored `#to` div before unlock. Unlocking
  // must keep child 2 alive because the view still references it.
  test("an unseen child is still referenced by the view at unlock", async () => {
    const ref = hold();
    update({ 0: "" });
    update({ c: { 1: { 0: 2 }, 2: child() } });
    update({ c: { 1: { 0: "" } } });
    update({ 1: 2, c: { 2: { 0: "moved" } } });
    ack(ref);
    const deleted = await flush();
    update({ 2: "1" });
    expect(by("tick").textContent).toBe("1");
    expect(deleted).toEqual([1]);
  });

  // Child 2 returns inside the LiveView's ignored `#to` div while
  // `cids_will_destroy` is in flight; confirmation must recheck ignored
  // references so child 2 is not destroyed.
  test("the child returns inside ignore while cids_will_destroy is pending", async () => {
    update({ c: { 1: { 0: 2 }, 2: child() } });
    update({ 0: "" });
    expect(calls[0].cids).toContain(2);
    update({ 1: 2 });
    const deleted = await flush();
    update({ 2: "1" });
    expect(by("tick").textContent).toBe("1");
    expect(deleted).toEqual([1]);
  });
});

describe("leaving an ignored region", () => {
  let socket: LiveSocket;
  let view: any;
  let calls: { event: string; cids: number[]; resolve: (value: any) => void }[];
  const by = (id: string) => document.getElementById(id);
  const update = (diff: object) => view.update(diff, []);
  const flush = async () => {
    for (const call of calls) {
      call.resolve({ type: "ok", resp: { cids: call.cids } });
      await new Promise((r) => setTimeout(r, 0));
    }
    return calls
      .filter((c) => c.event === "cids_destroyed")
      .flatMap((c) => c.cids);
  };

  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
    const el = rootContainer("");
    el.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(el, socket);
    calls = [];
    view.pushWithReply = (_ref: any, event: string, { cids }: any) =>
      new Promise((resolve) => calls.push({ event, cids, resolve }));
  });

  const showCounter = () => {
    update({
      0: 1,
      1: "",
      2: "0",
      s: [
        '<section id="from">',
        '</section><div id="slot" phx-update="ignore">',
        '</div><span id="tick">',
        "</span>",
      ],
      c: { 1: { 0: "42", r: 1, s: ['<div id="counter">', "</div>"] } },
    });
    expect(by("counter")?.textContent).toBe("42");
  };

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  // Imagine a LiveComponent displaying 42 that moves into a pre-existing
  // `phx-update="ignore"` container (dropping its DOM element while staying
  // referenced in `Rendered`), survives 0, 1, or 2 unrelated updates, and then
  // moves back unchanged into `#from`. Renewing `resetRender(cid)` while
  // hidden ensures it renders "42" in full rather than an empty `data-phx-skip`.
  test.each([0, 1, 2])(
    "returning an unchanged component after %i unrelated updates",
    async (ticks) => {
      showCounter();
      update({ 0: "", 1: 1 });
      expect(by("counter")).toBeNull();
      for (let i = 1; i <= ticks; i++) update({ 2: String(i) });
      expect(calls).toEqual([]);
      update({ 0: 1, 1: "" });
      expect(by("counter")?.textContent).toBe("42");
      expect(by("counter")?.hasAttribute("data-phx-skip")).toBe(false);
      expect(calls).toEqual([]);
    },
  );

  // Removing the final server reference from `phx-update="ignore"` has no
  // corresponding DOM discard; re-evaluating `ignoredRemovals` on subsequent
  // updates ensures the CID is reported and pruned on the server.
  test.each(["normal", "locked", "in-flight"])(
    "the last reference is removed from ignore (%s)",
    async (mode) => {
      showCounter();
      if (mode === "locked") {
        const ref = view.putRef(
          [{ el: by("from"), lock: true, loading: true }],
          "event",
          "click",
        )[0];
        update({ 0: "", 1: 1 });
        view.undoRefs(ref, "event");
      } else if (mode === "in-flight") {
        update({ 0: "" });
        expect(calls[0].event).toBe("cids_will_destroy");
        update({ 1: 1 });
        expect(await flush()).toEqual([]);
        calls = [];
      } else {
        update({ 0: "", 1: 1 });
      }
      expect(by("counter")).toBeNull();
      update({ 2: "1" });
      expect(calls).toEqual([]);
      update({ 1: "" });
      expect(await flush()).toEqual([1]);
      expect(view.rendered.get().c[1]).toBeUndefined();
    },
  );

  // The locked parent still references its hidden child after the copy
  // drops the whole subtree. An unrelated ignored div must make no difference.
  test.each(["return", "other-ignore", "delete"])(
    "a child must not be deleted ahead of its locked parent (%s)",
    async (mode) => {
      update({
        0: 1,
        1: "",
        2:
          mode === "other-ignore"
            ? '<div id="unrelated" phx-update="ignore"></div>'
            : "",
        s: [
          '<section id="from">',
          '</section><section id="to">',
          "</section>",
          "",
        ],
        c: {
          1: {
            0: 2,
            1: "",
            r: 1,
            s: [
              '<article id="parent"><div id="shown">',
              '</div><div id="slot" phx-update="ignore">',
              "</div></article>",
            ],
          },
          2: { 0: "shown", r: 1, s: ['<div id="counter">', "</div>"] },
        },
      });
      expect(by("counter")?.textContent).toBe("shown");
      // The child is still referenced by its parent, but has no DOM element.
      update({ c: { 1: { 0: "", 1: 2 }, 2: { 0: "hidden" } } });
      expect(by("counter")).toBeNull();
      expect(calls).toEqual([]);

      const ref = view.putRef(
        [{ el: by("from"), lock: true, loading: true }],
        "event",
        "click",
      )[0];
      update({ 0: "" });
      expect(by("from")?.contains(by("parent"))).toBe(true);
      const early = await flush();
      if (mode !== "delete") update({ 1: 1 });
      view.undoRefs(ref, "event");
      expect(early).toEqual([]);
      if (mode === "delete") {
        expect((await flush()).sort()).toEqual([1, 2]);
      } else {
        expect(by("to")?.contains(by("parent"))).toBe(true);
        update({ c: { 1: { 0: 2, 1: "" }, 2: { 0: "visible" } } });
        expect(by("counter")?.textContent).toBe("visible");
        expect(calls).toEqual([]);
      }
    },
  );

  // Imagine the following DOM and sequence of events:
  //   1. `<div id="ig" phx-update="ignore"></div>` already exists on the page.
  //   2. Diff 1 introduces component 1 (or parent 1 + hooked child 2) *first*
  //      inside `#ig` so it never mounted in the DOM.
  //   3. One or more unrelated counter ticks follow.
  //   4. Either:
  //      - (return) the unchanged component moves from `#ig` into `#to` -> it
  //        must render in full (not an empty `data-phx-skip` shell) and mount
  //        its hook; or
  //      - (delete) the reference is removed from `#ig` -> its CID(s) must be
  //        reported via `cids_will_destroy` -> `cids_destroyed` and pruned.
  test.each([
    ["single", "return"],
    ["single", "delete"],
    ["nested", "return"],
    ["nested", "delete"],
  ] as const)(
    "component first introduced inside phx-update=ignore (%s, %s)",
    async (shape, outcome) => {
      const hookEvents: string[] = [];
      (socket as any).hooks = {
        Card: {
          mounted(this: any) {
            hookEvents.push(`mount:${this.el.id}`);
          },
          destroyed(this: any) {
            hookEvents.push(`destroy:${this.el.id}`);
          },
        },
      };
      update({
        0: "",
        1: "",
        2: "0",
        s: [
          '<div id="ig" phx-update="ignore">',
          '</div><section id="to">',
          '</section><span id="tick">',
          "</span>",
        ],
      });

      if (shape === "single") {
        update({
          0: 1,
          c: {
            1: {
              0: "42",
              r: 1,
              s: ['<p id="card" phx-hook="Card">', "</p>"],
            },
          },
        });
      } else {
        update({
          0: 1,
          c: {
            1: { 0: 2, r: 1, s: ['<article id="wrap">', "</article>"] },
            2: {
              0: "42",
              r: 1,
              s: ['<p id="card" phx-hook="Card">', "</p>"],
            },
          },
        });
      }
      expect(by("card")).toBeNull();
      expect(calls).toEqual([]);

      update({ 2: "1" });
      update({ 2: "2" });
      expect(calls).toEqual([]);

      if (outcome === "return") {
        update({ 0: "", 1: 1 });
        expect(by("card")?.textContent).toBe("42");
        expect(by("card")?.hasAttribute("data-phx-skip")).toBe(false);
        expect(hookEvents).toEqual(["mount:card"]);
        expect(calls).toEqual([]);
      } else {
        update({ 0: "" });
        expect((await flush()).sort()).toEqual(
          shape === "single" ? [1] : [1, 2],
        );
        expect(Object.keys(view.rendered.get().c)).toEqual([]);
      }
    },
  );

  // Imagine the following DOM and sequence of events:
  //   1. `#from` holds card CID 1 and is locked.
  //   2. Diff 1 adds child CID 2 inside card 1 (only the copy receives child 2;
  //      the live page still shows card 1 without child 2).
  //   3. Diff 2 removes card 1 from `#from` while `#from` stays locked.
  //   4. Child 2 must NOT be reported destroyed while card 1 is still visible on
  //      the page: if card 1 returns unchanged in `#to`, child 2 renders intact;
  //      if `#from` unlocks without returning, `[1, 2]` are destroyed together.
  test.each(["return", "delete"] as const)(
    "a copy-only child is not reported ahead of its visible locked parent (%s)",
    async (mode) => {
      update({
        0: 1,
        1: "",
        s: ['<section id="from">', '</section><section id="to">', "</section>"],
        c: { 1: { 0: "", r: 1, s: ['<article id="card">', "</article>"] } },
      });
      const ref = view.putRef(
        [{ el: by("from"), lock: true, loading: true }],
        "event",
        "click",
      )[0];

      update({
        c: {
          1: { 0: 2 },
          2: { 0: "nested", r: 1, s: ['<span id="child">', "</span>"] },
        },
      });
      expect(by("child")).toBeNull();
      expect(calls).toEqual([]);

      update({ 0: "" });
      expect(by("from")?.contains(by("card"))).toBe(true);
      const early = await flush();
      expect(early).toEqual([]);

      if (mode === "return") {
        update({ 1: 1 });
        view.undoRefs(ref, "event");
        expect(by("to")?.contains(by("card"))).toBe(true);
        expect(by("child")?.textContent).toBe("nested");
        expect(calls).toEqual([]);
      } else {
        view.undoRefs(ref, "event");
        expect((await flush()).sort()).toEqual([1, 2]);
        expect(Object.keys(view.rendered.get().c)).toEqual([]);
      }
    },
  );

  // Imagine the following DOM and sequence of events:
  //   1. `#from` holds CID 1 (`<p id="card" phx-hook="Card">`) and an unrelated
  //      sibling button `#btn` is locked.
  //   2. Diff 1 replaces the slot with CID 2 (`<article id="card" phx-hook="Card">`).
  //   3. Diff 2 replaces the slot with CID 3 (`<div id="card" phx-hook="Card">`,
  //      or reverses back to `<p id="card">`).
  //   4. Because `<p>` is tag-incompatible with `<article>`, it must NOT be
  //      parked under key `"card"` (where a second replacement would overwrite
  //      it and permanently leak its hook and CID). All three mounts, both
  //      destroys, and both CID cleanups must complete cleanly.
  test.each([
    ["slot", "three-tags"],
    ["slot", "reversal"],
    ["stream", "three-tags"],
    ["stream", "reversal"],
  ] as const)(
    "successive same-ID tag replacements under an unrelated lock clean up hooks and CIDs (%s, %s)",
    async (container, pattern) => {
      const hookEvents: string[] = [];
      (socket as any).hooks = {
        Card: {
          mounted(this: any) {
            hookEvents.push(`mount:${this.el.tagName.toLowerCase()}`);
          },
          destroyed(this: any) {
            hookEvents.push(`destroy:${this.el.tagName.toLowerCase()}`);
          },
        },
      };
      const makeComp = (tag: string, label: string) => ({
        0: label,
        r: 1,
        s: [`<${tag} id="card" phx-hook="Card">`, `</${tag}>`],
      });
      const thirdTag = pattern === "three-tags" ? "div" : "p";

      if (container === "slot") {
        update({
          0: 1,
          s: ['<div id="from">', '</div><button id="btn">lock</button>'],
          c: { 1: makeComp("p", "one") },
        });
      } else {
        update({
          0: {
            k: { 0: { 0: 1 }, kc: 1 },
            stream: ["0", [["card", -1, null, false]], []],
            s: ["", ""],
          },
          s: [
            '<div id="from" phx-update="stream">',
            '</div><button id="btn">lock</button>',
          ],
          c: { 1: makeComp("p", "one") },
        });
      }
      const originalP = by("card");
      const ref = view.putRef(
        [{ el: by("btn"), lock: true, loading: true }],
        "event",
        "click",
      )[0];

      const replaceWith = (cid: number, tag: string, label: string) => {
        if (container === "slot") {
          update({ 0: cid, c: { [cid]: makeComp(tag, label) } });
        } else {
          update({
            0: {
              k: { 0: { 0: cid }, kc: 1 },
              stream: ["0", [["card", -1, null, false]], []],
            },
            c: { [cid]: makeComp(tag, label) },
          });
        }
      };

      replaceWith(2, "article", "two");
      replaceWith(3, thirdTag, "three");
      view.undoRefs(ref, "event");

      const deleted = (await flush()).sort();
      expect(deleted).toEqual([1, 2]);
      expect(Object.keys(view.rendered.get().c)).toEqual(["3"]);
      expect(view.getHook(originalP)).toBeUndefined();
      expect(by("card")?.tagName.toLowerCase()).toBe(thirdTag);
      expect(by("card")?.textContent).toBe("three");
      expect(hookEvents.filter((e) => e.startsWith("mount:"))).toHaveLength(3);
      expect(hookEvents.filter((e) => e.startsWith("destroy:"))).toHaveLength(
        2,
      );
    },
  );

  // Imagine 200 keyed siblings (both leaf and nested) parked behind a locked
  // `#to`, followed by 200 brand-new keyed siblings added to an unlocked `#free`.
  // Looking up each new key must not scan every parked root quadratically via
  // `querySelector` (0 queries for leaves, at most O(N) index build for nested).
  test.each(["leaf", "nested"] as const)(
    "parking many keyed siblings does not trigger quadratic querySelector scans (%s)",
    (shape) => {
      const N = 200;
      const makeItems = (prefix: string) =>
        Array.from({ length: N }, (_, i) =>
          shape === "leaf"
            ? `<div id="${prefix}${i}"></div>`
            : `<div id="${prefix}${i}"><span id="${prefix}c${i}"></span></div>`,
        ).join("");
      update({
        0: makeItems("p"),
        1: "",
        2: "",
        s: [
          '<section id="from">',
          '</section><section id="to">',
          '</section><section id="free">',
          "</section>",
        ],
      });
      const ref = view.putRef(
        [{ el: by("to"), lock: true, loading: true }],
        "event",
        "click",
      )[0];
      // Park all N siblings inside locked `#to`.
      update({ 0: "", 1: makeItems("p") });

      let parkedQS = 0;
      let parkedQSA = 0;
      const origQS = Element.prototype.querySelector;
      const origQSA = Element.prototype.querySelectorAll;
      const parkedSet = new Set(view.clone.parked.values());
      Element.prototype.querySelector = function (this: Element, sel: string) {
        if (parkedSet.has(this)) parkedQS++;
        return origQS.call(this, sel);
      };
      Element.prototype.querySelectorAll = function (
        this: Element,
        sel: string,
      ) {
        if (parkedSet.has(this)) parkedQSA++;
        return origQSA.call(this, sel);
      };
      try {
        update({ 2: makeItems("n") });
      } finally {
        Element.prototype.querySelector = origQS;
        Element.prototype.querySelectorAll = origQSA;
      }

      expect(parkedQS).toBe(0);
      expect(parkedQSA).toBeLessThanOrEqual(shape === "leaf" ? 0 : N * 2);
      view.undoRefs(ref, "event");
      expect(by("to")?.children.length).toBe(N);
      expect(by("free")?.children.length).toBe(N);
    },
  );

  // Imagine a LiveComponent rendered inside a plain `<template>` (e.g. Alpine
  // `x-if`) or with a `<form>` root inside an outer `<form>` (where the HTML
  // parser drops the nested `<form>` tag). Even though `document.querySelector`
  // finds no element for it, `Rendered` still references it — diff-only
  // candidates must NOT hit the fast path and destroy it on the server.
  test.each(["plain-template", "nested-form"] as const)(
    "diff-only component without a queryable DOM element is not destroyed (%s)",
    async (kind) => {
      if (kind === "plain-template") {
        update({
          0: 1,
          1: "t0",
          s: [
            '<div id="w"><template id="tpl">',
            '</template><span id="txt">',
            "</span></div>",
          ],
          c: { 1: { 0: "v1", r: 1, s: ['<p id="card">', "</p>"] } },
        });
      } else {
        update({
          0: 1,
          1: "t0",
          s: [
            '<form id="outer"><input name="a">',
            '</form><span id="txt">',
            "</span>",
          ],
          c: {
            1: {
              0: "v1",
              r: 1,
              s: ['<form id="inner"><input name="b" value="', '"></form>'],
            },
          },
        });
      }
      expect(await flush()).toEqual([]);
      expect(calls).toEqual([]);
      // A subsequent full render must succeed without missing component errors.
      update({ 1: "t1" });
      expect(by("txt")?.textContent).toBe("t1");
      expect(calls).toEqual([]);
      expect(view.rendered.get().c[1]).toBeDefined();
    },
  );

  // Imagine a patch that throws partway through (e.g. a portal whose target
  // selector is absent) while also introducing a new LiveComponent.
  // `withRemovalBatch` must not flush destruction reports against the broken
  // partial DOM after an exception.
  test("a throwing patch does not report new diff components as destroyed", () => {
    expect(() =>
      update({
        0: 1,
        s: [
          '<template id="tp" data-phx-portal="#missing"><div id="wrap">',
          "</div></template>",
        ],
        c: { 1: { 0: "v1", r: 1, s: ['<p id="card">', "</p>"] } },
      }),
    ).toThrow(/portal target/);
    expect(calls).toEqual([]);
  });

  // Imagine a retained stream row `<article id="rows-1"><div id="ig" phx-update="ignore"></div></article>`.
  // Even though `Rendered` frees stream entries after rendering, anchoring the
  // skipped CID on `#ig` keeps component 1 alive while `#rows-1` stays in the
  // stream (unlocked or locked), renders it in full on a continuous move to
  // `#to`, and destroys it cleanly once `#rows-1` is deleted.
  test.each([
    ["move-out", false],
    ["move-out", true],
    ["delete-row", false],
  ] as const)(
    "component inside phx-update=ignore of a retained stream row survives until moved or row deleted (%s, locked=%s)",
    async (outcome, locked) => {
      const streamRow = (inner: any) => ({
        k: { 0: { 0: "rows-1", 1: inner }, kc: 1 },
        stream: ["0", [["rows-1", -1, null, false]], []],
      });
      update({
        0: {
          ...streamRow(""),
          s: [
            '<article id="',
            '"><div id="ig" phx-update="ignore">',
            "</div></article>",
          ],
        },
        1: "",
        s: [
          '<section id="l" phx-update="stream">',
          '</section><section id="to">',
          "</section>",
        ],
      });

      const ref = locked
        ? view.putRef(
            [{ el: by("l"), lock: true, loading: true }],
            "event",
            "click",
          )[0]
        : null;

      update({
        0: streamRow(1),
        c: { 1: { 0: "one", r: 1, s: ['<p id="card">', "</p>"] } },
      });
      expect(await flush()).toEqual([]);
      expect(calls).toEqual([]);

      if (ref !== null) view.undoRefs(ref, "event");
      expect(await flush()).toEqual([]);

      if (outcome === "move-out") {
        update({ 0: streamRow(""), 1: 1 });
        expect(by("to")?.contains(by("card"))).toBe(true);
        expect(by("card")?.textContent).toBe("one");
        expect(by("card")?.hasAttribute("data-phx-skip")).toBe(false);
        expect(calls).toEqual([]);
      } else {
        update({ 0: { k: { kc: 0 }, stream: ["0", [], ["rows-1"]] } });
        expect(await flush()).toEqual([1]);
        expect(view.rendered.get().c[1]).toBeUndefined();
      }
    },
  );

  // Imagine a LiveComponent first present inside an existing `phx-update="ignore"`
  // element right on rejoin, or returned into `phx-update="ignore"` while an
  // earlier `cids_will_destroy` is still in flight. Anchoring the skipped CID
  // on the ignored element keeps `resetRender` active so moving it to `#to`
  // renders in full instead of an empty `data-phx-skip` shell.
  test("returning a component into ignore before cids_will_destroy resolves renders in full when moved out", async () => {
    showCounter();
    // Remove component 1 (hold `cids_will_destroy [1]` in flight).
    update({ 0: "" });
    expect(calls).toHaveLength(1);
    expect(calls[0].event).toBe("cids_will_destroy");
    // Return unchanged component 1 into `#ig`, then move it to `#to` before
    // the earlier `cids_will_destroy` reply arrives.
    update({ 1: 1 });
    expect(by("counter")).toBeNull();
    update({ 1: "", 0: 1 });
    expect(by("counter")?.textContent).toBe("42");
    expect(by("counter")?.hasAttribute("data-phx-skip")).toBe(false);
    // Delivering the stale `cids_will_destroy` reply must not destroy 1.
    expect(await flush()).toEqual([]);
    expect(view.rendered.get().c[1]).toBeDefined();
  });

  test("rejoin into an existing phx-update=ignore tracks the hidden CID for return or removal", async () => {
    update({
      0: "",
      1: "",
      2: "0",
      s: [
        '<div id="ig" phx-update="ignore">',
        '</div><section id="to">',
        '</section><span id="tick">',
        "</span>",
      ],
    });
    // Simulate a rejoin whose rendered tree places CID 1 directly inside `#ig`.
    view.onJoin({
      rendered: {
        0: 1,
        1: "",
        2: "0",
        s: [
          '<div id="ig" phx-update="ignore">',
          '</div><section id="to">',
          '</section><span id="tick">',
          "</span>",
        ],
        c: { 1: { 0: "rejoined", r: 1, s: ['<p id="card">', "</p>"] } },
      },
      liveview_version: socket.version(),
    });
    expect(by("card")).toBeNull();
    update({ 2: "1" });
    expect(calls).toEqual([]);
    update({ 0: "", 1: 1 });
    expect(by("card")?.textContent).toBe("rejoined");
    expect(by("card")?.hasAttribute("data-phx-skip")).toBe(false);
    expect(calls).toEqual([]);
  });

  // Imagine parent CID 1 and nested child CID 2 rendered into an existing
  // `phx-update="ignore"` slot, then a component-only `send_update` makes
  // parent 1 drop child 2 while parent 1 stays in the ignored slot. Because
  // only root CID 1 is anchored on the ignored element (and descendants are
  // followed via `Rendered`), child 2 must be destroyed cleanly without leak.
  test.each([false, true])(
    "send_update removing a hidden child while its parent stays in an ignored slot releases the child (lock=%s)",
    async (locked) => {
      update({
        0: "",
        s: [
          '<section id="from"><div id="slot" phx-update="ignore">',
          "</div></section>",
        ],
      });
      const ref = locked
        ? view.putRef(
            [{ el: by("from"), lock: true, loading: true }],
            "event",
            "click",
          )[0]
        : null;
      update({
        0: 1,
        c: {
          1: { 0: 2, r: 1, s: ['<article id="parent">', "</article>"] },
          2: { 0: "shown", r: 1, s: ['<div id="child">', "</div>"] },
        },
      });
      expect(by("slot")?.childElementCount).toBe(0);
      expect(await flush()).toEqual([]);

      update({ c: { 1: { 0: "" } } });
      if (ref !== null) view.undoRefs(ref, "event");
      expect(await flush()).toEqual([2]);
      expect(Object.keys(view.rendered.get().c)).toEqual(["1"]);

      calls = [];
      update({ 0: "" });
      expect(await flush()).toEqual([1]);
    },
  );

  // Imagine a retained stream row containing a plain `<template>` holding a
  // LiveComponent. Anchoring the hidden root CID on `<template>` keeps the
  // component alive across updates (unlocked or locked), renders it in full
  // when moved out, and releases it when cleared or when the row is deleted.
  test.each([
    [false, "delete-row"],
    [true, "delete-row"],
    [false, "clear-template"],
    [true, "clear-template"],
    [false, "move-out"],
    [true, "move-out"],
  ] as const)(
    "a plain template in a retained stream row keeps its component until removed (lock=%s, %s)",
    async (locked, outcome) => {
      update({
        0: {
          k: { kc: 0 },
          s: [
            '<article id="',
            '"><template id="tpl">',
            "</template></article>",
          ],
        },
        1: "",
        s: [
          '<section id="rows" phx-update="stream">',
          '</section><aside id="visible">',
          "</aside>",
        ],
      });
      const ref = locked
        ? view.putRef(
            [{ el: by("rows"), lock: true, loading: true }],
            "event",
            "click",
          )[0]
        : null;
      update({
        0: {
          k: { 0: { 0: "rows-1", 1: 1 }, kc: 1 },
          stream: ["0", [["rows-1", -1, null, false]], []],
        },
        c: { 1: { 0: "shown", r: 1, s: ['<div id="child">', "</div>"] } },
      });
      if (ref !== null) view.undoRefs(ref, "event");
      expect(
        (by("tpl") as HTMLTemplateElement).content.querySelector("#child")
          ?.textContent,
      ).toBe("shown");
      expect(await flush()).toEqual([]);

      update({ c: { 1: { 0: "edited" } } });
      expect(await flush()).toEqual([]);

      const next = locked
        ? view.putRef(
            [{ el: by("rows"), lock: true, loading: true }],
            "event",
            "click",
          )[0]
        : null;
      if (outcome === "delete-row") {
        update({ 0: { k: { kc: 0 }, stream: ["0", [], ["rows-1"]] } });
      } else {
        update({
          0: {
            k: { 0: { 0: "rows-1", 1: "" }, kc: 1 },
            stream: ["0", [["rows-1", -1, null, false]], []],
          },
          1: outcome === "move-out" ? 1 : "",
        });
      }
      if (next !== null) view.undoRefs(next, "event");
      if (outcome === "move-out") {
        expect(by("visible")?.textContent).toBe("edited");
        expect(await flush()).toEqual([]);
      } else {
        expect(await flush()).toEqual([1]);
      }
    },
  );

  test.each(["unlocked", "locked-wrapper", "unrelated-lock"] as const)(
    "reports retired CIDs when components swap in place on the same element (%s)",
    async (mode) => {
      const hookEvents: string[] = [];
      (socket as any).hooks = {
        Card: {
          mounted() {
            hookEvents.push("mount");
          },
          destroyed() {
            hookEvents.push("destroy");
          },
        },
      };
      const destroyed: number[] = [];
      view.pushWithReply = (_ref: any, event: string, { cids }: any) => {
        if (event === "cids_destroyed") destroyed.push(...cids);
        return Promise.resolve({ type: "ok", resp: { cids } });
      };
      const drain = async () => {
        await new Promise((r) => setTimeout(r, 0));
        await new Promise((r) => setTimeout(r, 0));
      };
      const card = (n: number) => ({
        0: String(n),
        s: ['<p id="k" phx-hook="Card">', "</p>"],
        r: 1,
      });

      update({
        0: 1,
        s: ['<button id="x"></button><div id="L">', "</div>"],
        c: { 1: card(1) },
      });
      const lockTarget =
        mode === "locked-wrapper"
          ? by("L")
          : mode === "unrelated-lock"
            ? by("x")
            : null;
      const ref = lockTarget
        ? view.putRef(
            [{ el: lockTarget, lock: true, loading: true }],
            "event",
            "click",
          )[0]
        : null;

      update({ 0: 2, c: { 2: card(2) } });
      update({ 0: 3, c: { 3: card(3) } });
      if (ref !== null) view.undoRefs(ref, "event");
      await drain();

      expect(by("k")!.textContent).toBe("3");
      expect(by("k")!.getAttribute("data-phx-component")).toBe("3");
      expect(destroyed.slice().sort()).toEqual([1, 2]);
      expect(Object.keys(view.rendered.get().c)).toEqual(["3"]);
      expect(hookEvents).toEqual(["mount"]);
    },
  );

  test("in-place CID replacement expands to children and preserves components moved elsewhere", async () => {
    const destroyed: number[] = [];
    view.pushWithReply = (_ref: any, event: string, { cids }: any) => {
      if (event === "cids_destroyed") destroyed.push(...cids);
      return Promise.resolve({ type: "ok", resp: { cids } });
    };
    const drain = async () => {
      await new Promise((r) => setTimeout(r, 0));
      await new Promise((r) => setTimeout(r, 0));
    };

    update({
      0: 1,
      1: "",
      s: ['<div id="slot">', '</div><aside id="other">', "</aside>"],
      c: {
        1: { 0: 2, s: ['<p id="k">', "</p>"], r: 1 },
        2: { 0: "kid", s: ['<span id="kid">', "</span>"], r: 1 },
      },
    });

    // Replace CID 1 in place with plain HTML while moving CID 2 into `#other`.
    update({ 0: '<p id="k">plain</p>', 1: 2 });
    await drain();
    expect(by("k")!.textContent).toBe("plain");
    expect(by("other")!.querySelector("#kid")?.textContent).toBe("kid");
    expect(destroyed).toEqual([1]);
    expect(Object.keys(view.rendered.get().c)).toEqual(["2"]);
  });

  test("reports CIDs evicted by a stream limit during connected join", async () => {
    const destroyed: number[] = [];
    view.pushWithReply = (_ref: any, event: string, { cids }: any) => {
      if (event === "cids_destroyed") destroyed.push(...cids);
      return Promise.resolve({ type: "ok", resp: { cids } });
    };

    view.onJoin({
      rendered: {
        0: {
          k: { 0: { 0: "a", 1: 1 }, 1: { 0: "b", 1: 2 }, kc: 2 },
          s: ['<section id="', '">', "</section>"],
          stream: [
            "0",
            [
              ["b", -1, -1, false],
              ["a", -1, -1, false],
            ],
            [],
          ],
        },
        s: ['<main id="lst" phx-update="stream">', "</main>"],
        c: {
          1: { r: 1, s: ['<i id="one">1</i>'] },
          2: { r: 1, s: ['<i id="two">2</i>'] },
        },
      },
      liveview_version: socket.version(),
    });
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));

    expect(Array.from(by("lst")!.children, (el) => el.id)).toEqual(["b"]);
    expect(destroyed).toEqual([1]);
    expect(Object.keys(view.rendered.get().c)).toEqual(["2"]);
  });
});
