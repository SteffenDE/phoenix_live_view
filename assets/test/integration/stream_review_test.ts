import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import {
  rootContainer,
  simulateJoinedView,
  stubChannel,
} from "../test_helpers";

describe("linked-clone stream, child LiveView, and C6 regressions", () => {
  let socket: LiveSocket;
  let view: any;
  let reports: number[][];

  const by = (id: string) => document.getElementById(id)!;
  const ids = (id: string) => Array.from(by(id).children, (child) => child.id);
  const update = (diff: object) => view.update(diff, []);
  const hold = (id: string) =>
    view.putRef(
      [{ el: by(id), lock: true, loading: true }],
      "event",
      "click",
    )[0];
  const ack = (ref: number) => view.undoRefs(ref, "event");
  const rows = (
    items: string[],
    deletes: string[] = [],
    at = -1,
    ref = "0",
  ) => ({
    k: { ...items.map((id) => ({ 0: id })), kc: items.length },
    stream: [ref, items.map((id) => [id, at, null, false]).reverse(), deletes],
  });
  const list = (items: string[], ref = "0", reset = false) => ({
    ...rows(items, [], -1, ref),
    ...(reset
      ? {
          stream: [
            ref,
            items.map((id) => [id, -1, null, false]).reverse(),
            [],
            true,
          ],
        }
      : {}),
    s: ['<li id="', '">item</li>'],
  });

  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
    const el = rootContainer("");
    el.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(el, socket);
    reports = [];
    view.pushWithReply = (_ref: any, event: string, payload: any) => {
      if (event === "cids_will_destroy") reports.push(payload.cids);
      return new Promise(() => {});
    };
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  // Imagine `<button id="outside">` and `<ul id="list" phx-update="stream">`
  // containing `[a, b, c]`. Either `#outside` or `#list` is locked while the
  // server repositions `c` to the front (`stream_delete(c) |> stream_insert(c, at: 0)`).
  // In the copy, `applyStream`'s backwards walk puts `[c, a, b]` in order by
  // moving `b` and `a` behind `c` instead of moving `c` itself. Explicitly
  // marking surviving delete+reinsert rows in `clone.moved` ensures `ClonePatch`
  // replays `c`'s move onto the live page.
  test.each(["outside", "list"])(
    "delete and prepend the last row with %s locked",
    (id) => {
      update({
        0: list(["a", "b", "c"]),
        s: [
          '<button id="outside">click</button><ul id="list" phx-update="stream">',
          "</ul>",
        ],
      });
      const ref = hold(id);
      update({ 0: rows(["c"], ["c"], 0) });
      if (id === "list") expect(ids("list")).toEqual(["a", "b", "c"]);
      ack(ref);
      expect(ids("list")).toEqual(["c", "a", "b"]);
    },
  );

  // Exhaustive single-item reorder matrix across all (from -> to) indices for
  // a 5-element list under all three lock conditions: no lock, unrelated lock,
  // and list locked.
  test.each(["none", "outside", "list"])(
    "all single-item delete+reinsert reorders match expected order with %s locked",
    (mode) => {
      const initial = ["a", "b", "c", "d", "e"];
      for (let from = 0; from < initial.length; from++) {
        for (let to = -1; to <= initial.length; to++) {
          update({
            0: list(initial, "0", true),
            s: [
              '<button id="outside">click</button><ul id="list" phx-update="stream">',
              "</ul>",
            ],
          });
          const item = initial[from];
          const expected = initial.filter((x) => x !== item);
          if (to === -1 || to >= expected.length) expected.push(item);
          else expected.splice(to, 0, item);

          const ref = mode === "none" ? null : hold(mode);
          update({ 0: rows([item], [item], to) });
          if (mode === "list") expect(ids("list")).toEqual(initial);
          if (ref !== null) ack(ref);
          expect(ids("list")).toEqual(expected);
        }
      }
    },
  );

  // Imagine a child LiveView `#child` lives inside LiveComponent `#host`, which
  // moves from `#from` into a locked `#to` container. `#host` (and `#child`) is
  // parked off-DOM in `root.clone.parked` until `#to` unlocks.
  // While parked, `#child` receives either a component-only diff or a stream
  // delete diff. Searching `this.el` when `!this.el.isConnected` ensures both
  // updates apply to `#child` before `#to` unlocks (N20).
  test.each(["component", "delete"])(
    "a child LiveView receives a %s diff while its host is parked",
    (op) => {
      const nested =
        '<div id="child" data-phx-session="child" data-phx-parent-id="root" data-phx-root-id="root"></div>';
      update({
        0: 1,
        1: "",
        s: ['<section id="from">', '</section><section id="to">', "</section>"],
        c: { 1: { s: ['<div id="host">' + nested + "</div>"], r: 1 } },
      });
      const original = by("child");
      const child: any = socket.getViewByEl(original);
      stubChannel(child);
      child.onJoin({
        rendered: {
          0: 1,
          1: list(["a", "b"]),
          s: ["", '<ul id="list" phx-update="stream">', "</ul>"],
          c: { 1: { 0: "old", s: ['<p id="title">', "</p>"], r: 1 } },
        },
        liveview_version: socket.version(),
      });
      child.isConnected = () => true;

      const ref = hold("to");
      update({ 0: "", 1: 1 });
      if (op === "component") child.update({ c: { 1: { 0: "edited" } } }, []);
      else child.update({ 1: rows([], ["a"]) }, []);
      ack(ref);

      expect(by("child")).toBe(original);
      if (op === "component") expect(by("title").textContent).toBe("edited");
      else expect(ids("list")).toEqual(["b"]);
    },
  );

  // C6:
  // Imagine LiveComponent CID 1 contains child CID 2.
  //   1. A diff removes CID 1 -> client sends `cids_will_destroy: [1, 2]`.
  //   2. Before `cids_destroyed` completes, the server runs `send_update` on
  //      CID 2 and sends `{ c: { 2: { 0: "edited" } } }`, which clears CID 2's
  //      deletion mark on the server (`diff.ex`).
  //   3. Because CID 2 is still absent from the page, clone, and parked trees,
  //      the client must send a fresh `cids_will_destroy` for CID 2 so the
  //      server does not leak it.
  test("C6: re-reports an absent child rendered during its parent's deletion", () => {
    update({
      0: 1,
      s: ["", ""],
      c: {
        1: { 0: 2, r: 1, s: ['<article id="parent">', "</article>"] },
        2: { 0: "old", r: 1, s: ['<p id="child">', "</p>"] },
      },
    });
    update({ 0: "" });
    expect(reports.flat()).toContain(2);

    // A render before cids_destroyed clears the server's deletion mark for CID 2.
    update({ c: { 2: { 0: "edited" } } });
    expect(reports.slice(1).flat()).toContain(2);
  });

  // H1:
  // Imagine `[a1, b1, c1]` with either `#outside` or `#list` locked.
  // In a single diff, `n1` is prepended with `limit: 3` (evicting `c1`), and
  // then `c1` is prepended with `limit: 3` (evicting `b1`).
  // Because `c1` left via limit eviction (not `deleteIds`) and re-entered,
  // `simulateStream` marks `c1` in `repositioned` so `ClonePatch.patchStream`
  // moves `c1` to the front (`[c1, n1, a1]`).
  test.each(["none", "outside", "list"])(
    "H1: limit-evict and same-diff reinsert replays exact order with %s locked",
    (mode) => {
      update({
        0: list(["a1", "b1", "c1"]),
        s: [
          '<button id="outside">click</button><ul id="list" phx-update="stream">',
          "</ul>",
        ],
      });
      const ref = mode === "none" ? null : hold(mode);
      update({
        0: {
          k: { 0: { 0: "n1" }, 1: { 0: "c1" }, kc: 2 },
          stream: [
            "0",
            [
              ["c1", 0, 3, false],
              ["n1", 0, 3, false],
            ],
            [],
          ],
        },
      });
      if (mode === "list") expect(ids("list")).toEqual(["a1", "b1", "c1"]);
      if (ref !== null) ack(ref);
      expect(ids("list")).toEqual(["c1", "n1", "a1"]);
    },
  );

  // Codex #2:
  // Imagine two stream containers (`#a` ref `"0"` and `#b` ref `"1"`) and a
  // locked button `#outside`. Direct stream row `i` is LiveComponent CID 1.
  // One diff deletes `i` from `"0"` and inserts unchanged CID 1 into `"1"`.
  // Even though `PHX_SKIP` skips `onBeforeElUpdated` on CID 1, `ClonePatch`
  // must update `data-phx-stream` to `"1"` so a later reset of `#b` clears it.
  test.each(["outside", "a", "b"])(
    "moving an unchanged component row between streams updates its stream ref with %s locked",
    (lockId) => {
      update({
        0: {
          k: { 0: { 0: 1 }, kc: 1 },
          stream: ["0", [["i", -1, null, false]], []],
          s: ["", ""],
        },
        1: { k: { kc: 0 }, stream: ["1", [], []], s: ["", ""] },
        c: { 1: { 0: "card", r: 1, s: ['<p id="i">', "</p>"] } },
        s: [
          '<button id="outside">x</button><div id="a" phx-update="stream">',
          '</div><div id="b" phx-update="stream">',
          "</div>",
        ],
      });
      const node = by("i");
      const ref = hold(lockId);
      update({
        0: { k: { kc: 0 }, stream: ["0", [], ["i"]] },
        1: {
          k: { 0: { 0: 1 }, kc: 1 },
          stream: ["1", [["i", -1, null, false]], []],
        },
      });
      ack(ref);
      expect(ids("a")).toEqual([]);
      expect(ids("b")).toEqual(["i"]);
      expect(by("i")).toBe(node);
      expect(node.getAttribute("data-phx-stream")).toBe("1");

      update({ 1: { k: { kc: 0 }, stream: ["1", [], [], true] } });
      expect(ids("b")).toEqual([]);
    },
  );

  // Codex #3:
  // Imagine two LiveComponent stream columns (CID 1 and CID 2). Column 1 holds
  // `<section id="i" phx-remove="[]">` wrapping hooked card CID 3 with its own
  // streamed comment `#c1`. A single component-only diff deletes `i` from CID 1
  // and inserts `i` (with unchanged CID 3) into CID 2. Deferring pending remove
  // transitions until all sibling component patches finish keeps CID 3's hook
  // and comments intact.
  test("source-first multi-component transfer with phx-remove preserves card hook and comments", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          events.push("mounted");
        },
        destroyed() {
          events.push("destroyed");
        },
      },
    };
    update({
      0: 1,
      1: 2,
      s: ["", "", ""],
      c: {
        1: {
          0: {
            k: { 0: { 0: "i", 1: 3 }, kc: 1 },
            stream: ["1-0", [["i", -1, null, false]], []],
            s: ['<section id="', '" phx-remove="[]">', "</section>"],
          },
          r: 1,
          s: ['<div id="col1" phx-update="stream">', "</div>"],
        },
        2: {
          0: {
            k: { kc: 0 },
            stream: ["2-0", [], []],
            s: ['<section id="', '" phx-remove="[]">', "</section>"],
          },
          r: 1,
          s: ['<div id="col2" phx-update="stream">', "</div>"],
        },
        3: {
          0: {
            k: { 0: { 0: "c1" }, kc: 1 },
            stream: ["3-0", [["c1", -1, null, false]], []],
            s: ['<li id="', '">comment 1</li>'],
          },
          r: 1,
          s: [
            '<article id="card" phx-hook="Card"><ul id="comments" phx-update="stream">',
            "</ul></article>",
          ],
        },
      },
    });
    const card = by("card");
    expect(events).toEqual(["mounted"]);
    expect(ids("comments")).toEqual(["c1"]);

    update({
      c: {
        1: { 0: { k: { kc: 0 }, stream: ["1-0", [], ["i"]] } },
        2: {
          0: {
            k: { 0: { 0: "i", 1: 3 }, kc: 1 },
            stream: ["2-0", [["i", -1, null, false]], []],
          },
        },
      },
    });

    expect(ids("col1")).toEqual([]);
    expect(ids("col2")).toEqual(["i"]);
    expect(by("card")).toBe(card);
    expect(ids("comments")).toEqual(["c1"]);
    expect(events).toEqual(["mounted"]);
  });

  // Claude H2 + B3:
  // Imagine `#a = [i, j]` and `#b = []`, rows with `phx-remove`.
  // Diff 1 deletes `i` from `#a` (starting a fade transition).
  // Before the fade finishes, Diff 2 inserts `i` into `#b` (with or without an
  // unrelated lock `#outside`). Because the fading row is skipped rather than
  // reused, `#b` gets a fresh visible `i` and stays `[i]` after the old fade
  // completes.
  test.each(["none", "outside"])(
    "H2/B3: inserting a row while its old copy is still fading keeps the new row with %s locked",
    (mode) => {
      const finish: (() => void)[] = [];
      jest
        .spyOn(socket, "transitionRemoves")
        .mockImplementation((_nodes, _view, done) => {
          finish.push(done);
        });
      const rowS = ['<li id="', '" phx-remove="[]">item</li>'];
      update({
        0: { ...list(["i", "j"]), s: rowS },
        1: { ...list([], "1"), s: rowS },
        s: [
          '<button id="outside">x</button><ul id="a" phx-update="stream">',
          '</ul><ul id="b" phx-update="stream">',
          "</ul>",
        ],
      });
      const ref = mode === "none" ? null : hold("outside");
      update({ 0: rows([], ["i"]) });
      update({ 1: rows(["i"], [], -1, "1") });
      if (ref !== null) ack(ref);
      finish.forEach((done) => done());
      expect(ids("a")).toEqual(["j"]);
      expect(ids("b")).toEqual(["i"]);
    },
  );

  // Claude H3 + Codex #6:
  // While `#child` is parked inside `#host` behind locked `#to`:
  //   1. Adding a hooked element `<p id="hk" phx-hook="Hook">` must NOT run
  //      `mounted()` while detached; `mounted()` must run with `isConnected === true`
  //      once `#to` unlocks.
  //   2. Adding a grandchild LiveView `<div id="grand" data-phx-session="grand" ...>`
  //      must join `#grand` in `root.children["child"]` once `#to` unlocks.
  test("H3 / Codex #6: parked child LiveView defers hook mount and joins grandchild on unlock", () => {
    const mountLog: boolean[] = [];
    (socket as any).hooks = {
      Hook: {
        mounted() {
          mountLog.push((this as any).el.isConnected);
        },
      },
    };
    const nested =
      '<div id="child" data-phx-session="child" data-phx-parent-id="root" data-phx-root-id="root"></div>';
    update({
      0: 1,
      1: "",
      s: ['<section id="from">', '</section><section id="to">', "</section>"],
      c: { 1: { s: ['<div id="host">' + nested + "</div>"], r: 1 } },
    });
    const child: any = socket.getViewByEl(by("child"));
    stubChannel(child);
    child.onJoin({
      rendered: { 0: "", s: ["<div>", "</div>"] },
      liveview_version: socket.version(),
    });
    child.isConnected = () => true;

    const ref = hold("to");
    update({ 0: "", 1: 1 });
    child.update(
      {
        0: '<p id="hk" phx-hook="Hook">hi</p><div id="grand" data-phx-session="grand" data-phx-parent-id="child" data-phx-root-id="root"></div>',
      },
      [],
    );
    // Hook must NOT have mounted while detached.
    expect(mountLog).toEqual([]);

    ack(ref);
    expect(mountLog).toEqual([true]);
    expect(by("hk").isConnected).toBe(true);
    expect(socket.getViewByEl(by("grand"))).toBeTruthy();
  });

  // Claude H4:
  // Imagine an empty stream inserts `r1, r2, r3` with `limit: -2`, each
  // wrapping a LiveComponent with a hooked `<span>`. `r1` is evicted before
  // reaching the DOM. Reinserting `r1` before `cids_will_destroy` replies must
  // mount `r1`'s hook fresh (not reuse an unmounted element from `pendingRemoval`).
  test("H4: limit-evicted never-shown component mounts hooks fresh when it returns", () => {
    const mounted: string[] = [];
    (socket as any).hooks = {
      Hook: {
        mounted() {
          mounted.push((this as any).el.id);
        },
      },
    };
    update({
      0: {
        k: { kc: 0 },
        stream: ["0", [], []],
        s: ['<li id="', '">', "</li>"],
      },
      s: ['<ul id="list" phx-update="stream">', "</ul>"],
    });
    update({
      0: {
        k: {
          0: { 0: "r1", 1: 1 },
          1: { 0: "r2", 1: 2 },
          2: { 0: "r3", 1: 3 },
          kc: 3,
        },
        stream: [
          "0",
          [
            ["r3", -1, -2, false],
            ["r2", -1, -2, false],
            ["r1", -1, -2, false],
          ],
          [],
        ],
      },
      c: {
        1: {
          r: 1,
          s: ['<div id="c1"><span id="h1" phx-hook="Hook">1</span></div>'],
        },
        2: {
          r: 1,
          s: ['<div id="c2"><span id="h2" phx-hook="Hook">2</span></div>'],
        },
        3: {
          r: 1,
          s: ['<div id="c3"><span id="h3" phx-hook="Hook">3</span></div>'],
        },
      },
    });
    expect(ids("list")).toEqual(["r2", "r3"]);
    expect(mounted).toEqual(["h2", "h3"]);
    expect(reports).toEqual([[1]]);

    update({
      0: {
        k: { 0: { 0: "r1", 1: 1 }, kc: 1 },
        stream: ["0", [["r1", 0, null, false]], []],
      },
      c: {
        1: {
          r: 1,
          s: ['<div id="c1"><span id="h1" phx-hook="Hook">1</span></div>'],
        },
      },
    });
    expect(ids("list")).toEqual(["r1", "r2", "r3"]);
    expect(mounted).toEqual(["h2", "h3", "h1"]);
  });
});
