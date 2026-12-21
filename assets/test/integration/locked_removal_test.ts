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
      expect(calls).toEqual([]);
      if (returns) update({ 1: 1 });
      ack(ref);

      for (const call of calls) {
        call.resolve({ type: "ok", resp: { cids: call.cids } });
        await new Promise((r) => setTimeout(r, 0));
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
});
