import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import View from "phoenix_live_view/view";
import ViewClone from "phoenix_live_view/view_clone";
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
  // delete diff. Deferring detached child LiveView diffs into `child.clone` and
  // flushing them once `#to` unlocks ensures both updates apply cleanly (N20).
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
  // mount `r1`'s hook fresh.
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

  // Codex R2 #1:
  // Imagine a component CID 1 rendered inside an existing `phx-update="ignore"`
  // region (so CID 1 is never mounted on the page, yet remains referenced at
  // root dynamic `0` in `view.rendered`), alongside an unrelated counter `1`.
  // Receiving `{ c: { 1: { 0: "edited" } } }` must NOT report CID 1 for
  // destruction (it was never removed!), so a subsequent unrelated counter
  // update `{ 1: "1" }` renders cleanly without throwing
  // `Cannot continue render due to missing component: 1`.
  test("Codex R2 #1: component-only edit for ignored-region component does not destroy it or break unrelated renders", () => {
    update({
      0: "",
      1: "0",
      s: ['<div id="ig" phx-update="ignore">', '</div><p id="count">', "</p>"],
    });
    update({
      0: 1,
      c: { 1: { 0: "init", r: 1, s: ['<p id="hidden">', "</p>"] } },
    });
    update({ c: { 1: { 0: "edited" } } });
    expect(reports).toEqual([]);

    update({ 1: "1" });
    expect(by("count").textContent).toBe("1");
  });

  // Codex R2 #4 (both full-diff nested child view AND sibling component column):
  // Imagine `#a` holds `<section id="i"><div id="kid" data-phx-session="s1" ...></div></section>`.
  // In a single source-first diff, `#a` deletes `i` and `#b` inserts `j`
  // containing the same child LiveView `#kid` (without a lock). Because
  // `takeStreamRestorable` checks `!staged.isConnected` (allowing descendants
  // inside detached rows), `#kid` keeps its exact DOM node and LiveView instance.
  test("Codex R2 #4: unlocked source-first move across streams preserves nested LiveView instance", () => {
    const kidHtml =
      '<div id="kid" data-phx-session="s1" data-phx-parent-id="root" data-phx-root-id="root"></div>';
    update({
      0: {
        k: { 0: { 0: "i" }, kc: 1 },
        stream: ["0", [["i", -1, null, false]], []],
        s: ['<section id="', `">${kidHtml}</section>`],
      },
      1: {
        k: { kc: 0 },
        stream: ["1", [], []],
        s: ['<section id="', `">${kidHtml}</section>`],
      },
      s: [
        '<div id="a" phx-update="stream">',
        '</div><div id="b" phx-update="stream">',
        "</div>",
      ],
    });
    const kidEl = by("kid");
    const kidView = socket.getViewByEl(kidEl)!;
    expect(kidView.isDestroyed()).toBe(false);

    update({
      0: { k: { kc: 0 }, stream: ["0", [], ["i"]] },
      1: {
        k: { 0: { 0: "j" }, kc: 1 },
        stream: ["1", [["j", -1, null, false]], []],
      },
    });
    expect(ids("a")).toEqual([]);
    expect(ids("b")).toEqual(["j"]);
    expect(by("kid")).toBe(kidEl);
    expect(kidView.isDestroyed()).toBe(false);
    expect(socket.getViewByEl(by("kid"))).toBe(kidView);
  });

  // Codex R2 #4 (sibling component-only diff without phx-remove):
  // Two LiveComponent stream columns (CID 1 and CID 2) move a hooked section
  // wrapping a nested LiveView in one source-first component-only diff.
  test("Codex R2 #4: sibling component-only diff transfer preserves row hook and child LiveView", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      RowHook: {
        mounted() {
          events.push("mounted");
        },
        destroyed() {
          events.push("destroyed");
        },
      },
    };
    const kidHtml =
      '<div id="kid" data-phx-session="s1" data-phx-parent-id="root" data-phx-root-id="root"></div>';
    update({
      0: 1,
      1: 2,
      s: ["", "", ""],
      c: {
        1: {
          0: {
            k: { 0: { 0: "i" }, kc: 1 },
            stream: ["1-0", [["i", -1, null, false]], []],
            s: ['<section id="', `" phx-hook="RowHook">${kidHtml}</section>`],
          },
          r: 1,
          s: ['<div id="col1" phx-update="stream">', "</div>"],
        },
        2: {
          0: {
            k: { kc: 0 },
            stream: ["2-0", [], []],
            s: ['<section id="', `" phx-hook="RowHook">${kidHtml}</section>`],
          },
          r: 1,
          s: ['<div id="col2" phx-update="stream">', "</div>"],
        },
      },
    });
    const kidEl = by("kid");
    const kidView = socket.getViewByEl(kidEl)!;
    expect(events).toEqual(["mounted"]);

    update({
      c: {
        1: { 0: { k: { kc: 0 }, stream: ["1-0", [], ["i"]] } },
        2: {
          0: {
            k: { 0: { 0: "i" }, kc: 1 },
            stream: ["2-0", [["i", -1, null, false]], []],
          },
        },
      },
    });

    expect(ids("col1")).toEqual([]);
    expect(ids("col2")).toEqual(["i"]);
    expect(by("kid")).toBe(kidEl);
    expect(kidView.isDestroyed()).toBe(false);
    expect(events).toEqual(["mounted"]);
  });

  // Claude R2-1:
  // Imagine `[i, j, k]` with a client-inserted `<div id="ghost">` between `i`
  // and `j`. Locking `#outside` or `#a` and appending `n` must place `n` at
  // the end (`[i, ghost, j, k, n]`), NOT ahead of `ghost`.
  test.each(["outside", "a"])(
    "R2-1: appending with %s locked places new row after a client-inserted middle node",
    (lockId) => {
      update({
        0: list(["i", "j", "k"]),
        s: [
          '<button id="outside">x</button><ul id="a" phx-update="stream">',
          "</ul>",
        ],
      });
      const ghost = document.createElement("div");
      ghost.id = "ghost";
      by("a").insertBefore(ghost, by("j"));

      const ref = hold(lockId);
      update({ 0: rows(["n"]) });
      ack(ref);
      expect(ids("a")).toEqual(["i", "ghost", "j", "k", "n"]);
    },
  );

  // Claude R2-2 + R2-5 (locked variant):
  // Imagine `#a` holds direct LiveComponent row `<p id="i" phx-remove="[]">`.
  // With `#outside` locked, Diff 1 deletes `i` (fade starts). Before the fade
  // ends, Diff 2 inserts CID 1 into `#a` or `#b`. The fading row must NOT be
  // cut short or reused; after unlock and fade completion, the new row stays
  // intact with full content and zero `cids_will_destroy` reports.
  test.each(["same", "other"])(
    "R2-2/R2-5: re-inserting a fading LiveComponent row into %s list under an unrelated lock preserves full content",
    (dest) => {
      const finish: (() => void)[] = [];
      jest
        .spyOn(socket, "transitionRemoves")
        .mockImplementation((_nodes, _view, done) => {
          finish.push(done);
        });
      update({
        0: {
          k: { 0: { 0: 1 }, kc: 1 },
          stream: ["0", [["i", -1, null, false]], []],
          s: ["", ""],
        },
        1: { k: { kc: 0 }, stream: ["1", [], []], s: ["", ""] },
        c: {
          1: { 0: "hello", r: 1, s: ['<p id="i" phx-remove="[]">', "</p>"] },
        },
        s: [
          '<button id="outside">x</button><div id="a" phx-update="stream">',
          '</div><div id="b" phx-update="stream">',
          "</div>",
        ],
      });

      const ref = hold("outside");
      update({ 0: { k: { kc: 0 }, stream: ["0", [], ["i"]] } });
      // Fading row is still in `#a` before transition completes.
      expect(ids("a")).toEqual(["i"]);
      if (dest === "same") {
        update({
          0: {
            k: { 0: { 0: 1 }, kc: 1 },
            stream: ["0", [["i", -1, null, false]], []],
          },
        });
      } else {
        update({
          1: {
            k: { 0: { 0: 1 }, kc: 1 },
            stream: ["1", [["i", -1, null, false]], []],
          },
        });
        // R2-5: fading row in `#a` is not cut short before transition finishes.
        expect(ids("a")).toEqual(["i"]);
      }
      ack(ref);
      finish.forEach((done) => done());

      const targetId = dest === "same" ? "a" : "b";
      expect(ids(targetId)).toEqual(["i"]);
      expect(by("i").textContent).toBe("hello");
      expect(by("i").hasAttribute("data-phx-skip")).toBe(false);
      expect(reports).toEqual([]);
    },
  );

  // Codex R3 #1:
  // Imagine `#a` holds direct component row CID 1 `<p id="i"><span id="locked">old</span></p>`.
  // Lock `#locked`, update CID 1 to `"new"`, then in a single full diff move
  // unchanged CID 1 from `#a` to `#b`. Pruning `clone.visited` only at the end
  // of `patchClone` preserves `#locked`'s deferred edit so unlocking `#locked`
  // reveals `"new"` instead of staying stuck at `"old"`.
  test("Codex R3 #1: deferred edit on locked descendant survives a continuous stream move", () => {
    update({
      0: {
        k: { 0: { 0: 1 }, kc: 1 },
        stream: ["0", [["i", -1, null, false]], []],
        s: ["", ""],
      },
      1: { k: { kc: 0 }, stream: ["1", [], []], s: ["", ""] },
      c: {
        1: {
          0: "old",
          r: 1,
          s: ['<p id="i"><span id="locked">', "</span></p>"],
        },
      },
      s: [
        '<div id="a" phx-update="stream">',
        '</div><div id="b" phx-update="stream">',
        "</div>",
      ],
    });
    const ref = hold("locked");
    update({ c: { 1: { 0: "new" } } });
    expect(by("locked").textContent).toBe("old");

    update({
      0: { k: { kc: 0 }, stream: ["0", [], ["i"]] },
      1: {
        k: { 0: { 0: 1 }, kc: 1 },
        stream: ["1", [["i", -1, null, false]], []],
      },
    });
    expect(ids("b")).toEqual(["i"]);
    expect(by("locked").textContent).toBe("old");

    ack(ref);
    expect(by("locked").textContent).toBe("new");
  });

  // Codex R3 #2:
  // Imagine CID 1 (`<article id="parent">`) is removed (`cids_will_destroy [1]`).
  // Before its destroy reply finishes, the server updates CID 1 to render a
  // brand-new child CID 2. Both CID 1 AND newly introduced CID 2 must be
  // reported for destruction so CID 2 is not leaked on the server.
  test("Codex R3 #2: newly rendered child of a destroying parent is also reported", () => {
    update({
      0: 1,
      s: ["", ""],
      c: { 1: { 0: "", r: 1, s: ['<article id="parent">', "</article>"] } },
    });
    update({ 0: "" });
    expect(reports.flat()).toEqual([1]);

    update({
      c: {
        1: { 0: 2 },
        2: { 0: "kid", r: 1, s: ['<b id="kid">', "</b>"] },
      },
    });
    const secondRound = reports.slice(1).flat();
    expect(secondRound).toContain(1);
    expect(secondRound).toContain(2);
  });

  // Codex R3 #3:
  // Imagine `<template id="i" data-phx-portal="#target">` (wrapping CID 1) is
  // itself the direct stream row, evicted by `limit: -1` in the same diff.
  // `DOM.portalRoots` must include the root template's `.content` so CID 1 is
  // reported to `cids_will_destroy`.
  test("Codex R3 #3: direct portal template stream row evicted by limit reports its CID", () => {
    update({
      0: { k: { kc: 0 }, stream: ["0", [], []], s: ["", ""] },
      s: ['<div id="target"></div><div id="a" phx-update="stream">', "</div>"],
    });
    update({
      0: {
        k: {
          0: {
            0: '<template id="i" data-phx-portal="#target"><div id="pi">',
            1: 1,
            2: "</div></template>",
          },
          1: {
            0: '<template id="j" data-phx-portal="#target"><div id="pj">',
            1: "ok",
            2: "</div></template>",
          },
          kc: 2,
        },
        stream: [
          "0",
          [
            ["j", -1, -1, false],
            ["i", -1, null, false],
          ],
          [],
        ],
        s: ["", "", "", ""],
      },
      c: { 1: { 0: "v1", r: 1, s: ['<p id="c1">', "</p>"] } },
    });
    expect(ids("a")).toEqual(["j"]);
    expect(reports.flat()).toEqual([1]);
  });

  // Claude R3-1:
  // Moving an unchanged LiveComponent with `phx-remove="[]"` into a portal
  // in one full diff without a lock must move the live node with its content
  // and hook intact (not render an empty `data-phx-skip` shell).
  test("R3-1: moving a phx-remove LiveComponent into a portal in one diff preserves content and hook", () => {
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
      1: "",
      s: [
        '<div id="target"></div><div id="plain">',
        '</div><template id="pt" data-phx-portal="#target"><div id="wrap">',
        "</div></template>",
      ],
      c: {
        1: {
          0: "v1",
          r: 1,
          s: ['<p id="card" phx-remove="[]" phx-hook="Card">', "</p>"],
        },
      },
    });
    const card = by("card");
    expect(events).toEqual(["mounted"]);

    update({ 0: "", 1: 1 });
    expect(by("card")).toBe(card);
    expect(card.textContent).toBe("v1");
    expect(card.hasAttribute("data-phx-skip")).toBe(false);
    expect(events).toEqual(["mounted"]);
    expect(reports).toEqual([]);
  });

  // Claude R3-2:
  // Resetting `[a1, b1, c1, d1, e1]` with `phx-remove="[]"` to `[a1, c1, e1]`
  // under an unrelated or list lock must keep fading rows `b1, d1` in place
  // during the fade (same as unlocked).
  test.each(["outside", "list"])(
    "R3-2: locked reset with phx-remove keeps fading rows in place (%s locked)",
    (lockId) => {
      const finish: (() => void)[] = [];
      jest
        .spyOn(socket, "transitionRemoves")
        .mockImplementation((_nodes, _view, done) => {
          finish.push(done);
        });
      const rowS = ['<li id="', '" phx-remove="[]">item</li>'];
      update({
        0: { ...list(["a1", "b1", "c1", "d1", "e1"]), s: rowS },
        s: [
          '<button id="outside">x</button><ul id="list" phx-update="stream">',
          "</ul>",
        ],
      });
      const ref = hold(lockId);
      update({
        0: {
          k: { 0: { 0: "a1" }, 1: { 0: "c1" }, 2: { 0: "e1" }, kc: 3 },
          stream: [
            "0",
            [
              ["e1", -1, null, false],
              ["c1", -1, null, false],
              ["a1", -1, null, false],
            ],
            [],
            true,
          ],
        },
      });
      if (lockId === "list") ack(ref);
      expect(ids("list")).toEqual(["a1", "b1", "c1", "d1", "e1"]);
      finish.forEach((done) => done());
      if (lockId === "outside") ack(ref);
      expect(ids("list")).toEqual(["a1", "c1", "e1"]);
    },
  );

  // Claude R4-1:
  // Imagine a stream `[a, b, c]` with `phx-remove="[]"`.
  //   1. Diff 1 deletes `b` so `b` begins fading.
  //   2. While `b` is still fading, a lock is taken on `#x`, `#list`, or `#wrap`
  //      and another diff arrives (creating `ViewClone` mid-fade).
  //   3. `ViewClone` must drop copies of already-removing elements so `b` is
  //      never duplicated during the fade or resurrected after the fade/ack.
  test.each(["x", "list", "wrap"])(
    "Claude R4-1: locking #%s during a phx-remove fade does not resurrect the deleted stream row",
    (lockId) => {
      const finish: (() => void)[] = [];
      jest
        .spyOn(socket, "transitionRemoves")
        .mockImplementation((_nodes, _view, done) => {
          finish.push(done);
        });

      update({
        0: "v0",
        1: {
          k: { 0: { 0: "a" }, 1: { 0: "b" }, 2: { 0: "c" }, kc: 3 },
          stream: [
            "0",
            [
              ["c", -1, null, false],
              ["b", -1, null, false],
              ["a", -1, null, false],
            ],
            [],
          ],
          s: ['<li id="', '" phx-remove="[]">row</li>'],
        },
        s: [
          '<button id="x">',
          '</button><div id="wrap"><ul id="list" phx-update="stream">',
          "</ul></div>",
        ],
      });

      // Delete b; fade transition stays in flight.
      update({ 1: { k: { kc: 0 }, stream: ["0", [], ["b"]] } });
      expect(ids("list")).toEqual(["a", "b", "c"]);

      // Take a lock mid-fade and send an unrelated diff (and a stream insert).
      const ref = hold(lockId);
      update({
        0: "v1",
        1: {
          k: { 0: { 0: "d" }, kc: 1 },
          stream: ["0", [["d", -1, null, false]], []],
        },
      });
      // No duplicate `b` while fading.
      expect(
        Array.from(by("list").children).filter((el) => el.id === "b"),
      ).toHaveLength(1);

      finish.forEach((done) => done());
      ack(ref);
      expect(ids("list")).toEqual(["a", "c", "d"]);
    },
  );

  // Claude R4-2:
  // Imagine a deeply nested chain of 16 keyed divs removed while an unrelated
  // button `#x` is locked. `ViewClone.park` must scan descendants in a single
  // pass (1 call) rather than recursing exponentially (2^15 calls).
  test("Claude R4-2: ViewClone.park removes deeply nested keyed subtrees in a single pass", () => {
    let html = '<span id="leaf">leaf</span>';
    for (let i = 15; i >= 0; i--) {
      html = `<div id="d${i}">${html}</div>`;
    }
    update({
      0: html,
      s: ['<button id="x"></button><main id="main">', "</main>"],
    });

    const spy = jest.spyOn(ViewClone.prototype, "park");
    const ref = hold("x");
    update({ 0: '<p id="other">other</p>' });
    ack(ref);

    expect(spy).toHaveBeenCalledTimes(1);
    expect(by("main").innerHTML).toBe('<p id="other">other</p>');
    spy.mockRestore();
  });

  // Codex R4 #3:
  // Imagine `#from` contains CID 1 and is locked before Diff 1 removes CID 1.
  // Because `#card` is still visible inside locked `#from`, the initial
  // `cids_will_destroy` is deferred (`destroyReports` and `destroyingCIDs` are
  // empty). Before `#from` unlocks, Diff 2 updates CID 1 to render a new child
  // CID 2. Neither returns. When `#from` unlocks, BOTH CID 2 and CID 1 must be
  // reported and destroyed so CID 2 does not leak on the server.
  test.each(["locked-source", "fading-remove"])(
    "Codex R4 #3: child component rendered under a removed-from-clone parent is reported (%s)",
    async (mode) => {
      const calls: {
        event: string;
        cids: number[];
        resolve: (v: any) => void;
      }[] = [];
      view.pushWithReply = (_ref: any, event: string, { cids }: any) =>
        new Promise((resolve) => calls.push({ event, cids, resolve }));

      const finish: (() => void)[] = [];
      jest
        .spyOn(socket, "transitionRemoves")
        .mockImplementation((_nodes, _view, done) => {
          finish.push(done);
        });

      const cardStatic =
        mode === "fading-remove"
          ? ['<p id="card" phx-remove="[]">', "</p>"]
          : ['<p id="card">', "</p>"];
      update({
        0: 1,
        s: ['<aside id="other"></aside><section id="from">', "</section>"],
        c: { 1: { 0: "details", r: 1, s: cardStatic } },
      });

      const ref = hold(mode === "locked-source" ? "from" : "other");
      update({ 0: "" });
      update({
        c: { 1: { 0: 2 }, 2: { 0: "kid", r: 1, s: ["<i>", "</i>"] } },
      });
      finish.forEach((done) => done());
      ack(ref);

      for (const call of calls) {
        call.resolve({ type: "ok", resp: { cids: call.cids } });
        await new Promise((r) => setTimeout(r, 0));
      }

      const destroyed = calls
        .filter((c) => c.event === "cids_destroyed")
        .flatMap((c) => c.cids)
        .sort();
      expect(destroyed).toEqual([1, 2]);
      expect(Object.keys(view.rendered.get().c)).toEqual([]);
    },
  );

  // Imagine `#from` holds CID 1 and is locked while Diff 1 removes CID 1.
  // Before `#from` unlocks, Diff 2 updates CID 1 to render a new child CID 2.
  // Because CID 1 is still visible on the page, NEITHER CID 1 nor CID 2 may
  // be reported while `#from` stays locked (otherwise the server could delete
  // CID 2 while CID 1 stays unmarked, crashing if CID 1 later returns unchanged).
  // Once CID 1 returns in `#to`, both CID 1 and CID 2 render cleanly with zero
  // destroy reports.
  test("a newly rendered child is not reported before its still-visible locked parent", () => {
    const calls: { event: string; cids: number[] }[] = [];
    view.pushWithReply = (_ref: any, event: string, { cids }: any) => {
      calls.push({ event, cids });
      return new Promise(() => {});
    };

    update({
      0: 1,
      1: "",
      s: ['<section id="from">', '</section><section id="to">', "</section>"],
      c: { 1: { 0: "details", r: 1, s: ['<p id="card">', "</p>"] } },
    });

    const ref = hold("from");
    update({ 0: "" });
    update({
      c: { 1: { 0: 2 }, 2: { 0: "kid", r: 1, s: ['<i id="kid">', "</i>"] } },
    });
    // Neither parent nor child may be reported while the parent is still on screen.
    expect(calls).toEqual([]);

    // Parent returns unchanged in `#to` while `#from` is still locked.
    update({ 1: 1 });
    ack(ref);

    expect(by("to").contains(by("card"))).toBe(true);
    expect(by("kid").textContent).toBe("kid");
    expect(calls).toEqual([]);
  });

  test.each(["", "L", "x"] as const)(
    "moves a keyed sibling into the preceding element without leaving trailing nodes (N1, lock=%s)",
    (lockId) => {
      update({
        0: '<div id="box"></div><p id="k">k</p><u>old</u>',
        s: ['<button id="x"></button><div id="L">', "</div>"],
      });
      const ref = lockId ? hold(lockId) : null;
      update({ 0: '<div id="box"><p id="k">k</p></div>' });
      if (ref !== null) ack(ref);
      expect(by("L").innerHTML).toBe('<div id="box"><p id="k">k</p></div>');
    },
  );

  test.each([
    ["unlocked", "", "source-first"],
    ["source-lock", "a", "source-first"],
    ["dest-lock", "b", "source-first"],
    ["unrelated-lock", "x", "source-first"],
    ["unlocked", "", "dest-first"],
    ["source-lock", "a", "dest-first"],
    ["dest-lock", "b", "dest-first"],
    ["unrelated-lock", "x", "dest-first"],
  ] as const)(
    "sibling component stream transfer preserves nested stream rows and hook (%s, %s)",
    (_label, lockId, order) => {
      const hookEvents: string[] = [];
      (socket as any).hooks = {
        RowHook: {
          mounted(this: any) {
            hookEvents.push(`mount:${this.el.id}`);
          },
          destroyed(this: any) {
            hookEvents.push(`destroy:${this.el.id}`);
          },
        },
      };
      const makeRow = (refId: string, has: boolean, init: boolean) => ({
        k: has
          ? {
              0: {
                0: "i",
                1: init
                  ? {
                      k: { 0: { 0: "kid" }, kc: 1 },
                      stream: ["3", [["kid", -1, null, false]], []],
                      s: ['<p id="', '">kid</p>'],
                    }
                  : {
                      k: { kc: 0 },
                      stream: ["3", [], []],
                      s: ['<p id="', '">kid</p>'],
                    },
              },
              kc: 1,
            }
          : { kc: 0 },
        stream: [
          refId,
          has ? [["i", -1, null, false]] : [],
          !has && !init ? ["i"] : [],
        ],
        s: [
          '<section id="',
          '" phx-hook="RowHook"><div id="inner" phx-update="stream">',
          "</div></section>",
        ],
      });
      const col = (id: string, has: boolean) => ({
        0: makeRow(id, has, true),
        r: 1,
        s: [`<div id="${id}" phx-update="stream">`, "</div>"],
      });

      const cidA = order === "source-first" ? 1 : 2;
      const cidB = order === "source-first" ? 2 : 1;
      update({
        0: 1,
        1: 2,
        s: ['<button id="x"></button>', "", ""],
        c: {
          [cidA]: col("a", true),
          [cidB]: col("b", false),
        },
      });
      const original = by("i");
      const originalKid = by("kid");

      const ref = lockId ? hold(lockId) : null;
      update({
        c: {
          [cidA]: { 0: makeRow("a", false, false) },
          [cidB]: { 0: makeRow("b", true, false) },
        },
      });
      if (ref !== null) ack(ref);

      expect(by("a").children.length).toBe(0);
      expect(by("b").querySelector("#i")).toBe(original);
      expect(by("b").querySelector("#kid")).toBe(originalKid);
      expect(hookEvents).toEqual(["mount:i"]);
    },
  );

  test.each(["", "a", "b", "x"] as const)(
    "incompatible-tag cross-stream move never exposes duplicate IDs (lock=%s)",
    (lockId) => {
      const diff = (inA: boolean, text = "v1") => ({
        0: {
          k: inA ? { 0: { 0: "i", 1: text }, kc: 1 } : { kc: 0 },
          stream: ["0", inA ? [["i", -1, null, false]] : [], []],
          s: ['<p id="', '">', "</p>"],
        },
        1: {
          k: inA ? { kc: 0 } : { 0: { 0: "i", 1: text }, kc: 1 },
          stream: ["0", inA ? [] : [["i", -1, null, false]], []],
          s: ['<div id="', '">', "</div>"],
        },
      });

      update({
        ...diff(true),
        s: [
          '<button id="x"></button><div id="a" phx-update="stream">',
          '</div><div id="b" phx-update="stream">',
          "</div>",
        ],
      });

      const ref = lockId ? hold(lockId) : null;
      update(diff(false, "v2"));

      // Intermediate DOM must never contain duplicate `#i` elements.
      expect(document.querySelectorAll("#i").length).toBeLessThanOrEqual(1);
      if (lockId !== "b") {
        expect(by("a").querySelector("#i")).toBeNull();
        expect(by("b").querySelector("div#i")?.textContent).toBe("v2");
      }

      // A follow-up update while lock is still held targets the new element cleanly.
      update(diff(false, "v3"));
      expect(document.querySelectorAll("#i").length).toBeLessThanOrEqual(1);

      if (ref !== null) ack(ref);
      expect(document.querySelectorAll("#i").length).toBe(1);
      expect(by("a").innerHTML).toBe("");
      expect(by("b").querySelector("div#i")?.textContent).toBe("v3");
    },
  );

  test("supports LiveViews mounted directly on document.body", () => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
    document.body.id = "body-root";
    document.body.setAttribute("data-phx-session", "session");
    const bodyView: any = simulateJoinedView(document.body, socket);

    // Empty / text-only render does not throw.
    bodyView.onJoin({
      rendered: { 0: "Hello", s: ["", ""] },
      liveview_version: socket.version(),
    });
    expect(document.body.textContent).toBe("Hello");

    // Multi-element DOM and top-level streams render intact.
    bodyView.update(
      {
        0: '<h1>Title</h1><ul id="s" phx-update="stream"></ul>',
        s: ["", ""],
      },
      [],
    );
    expect(document.body.querySelector("h1")?.textContent).toBe("Title");
    expect(document.body.querySelector("#s")).not.toBeNull();
    bodyView.destroy();
    document.body.removeAttribute("id");
    document.body.removeAttribute("data-phx-session");
  });

  test("resolves stream containers within the owning view and skips fading containers", () => {
    // Two root LiveViews using the same stream container id both populate.
    const el2 = rootContainer("");
    el2.id = "root2";
    el2.setAttribute("data-phx-session", "session2");
    const view2: any = simulateJoinedView(el2, socket);

    const streamDiff = (item: string) => ({
      0: {
        k: { 0: { 0: item }, kc: 1 },
        stream: ["0", [[item, -1, null, false]], []],
        s: ['<li id="', '">row</li>'],
      },
      s: ['<ul id="shared-list" phx-update="stream">', "</ul>"],
    });
    update(streamDiff("v1-row"));
    view2.update(streamDiff("v2-row"), []);
    expect(by("root").querySelectorAll("#shared-list > li").length).toBe(1);
    expect(by("root2").querySelectorAll("#shared-list > li").length).toBe(1);
    view2.destroy();
    el2.remove();

    // Fading ul#items replaced by ol#items sends items to the new ol.
    const finishes: Array<() => void> = [];
    socket.transitionRemoves = (_els, _v, done) => {
      if (done) finishes.push(done);
    };
    update({
      0: {
        0: {
          k: { 0: { 0: "a1" }, kc: 1 },
          stream: ["0", [["a1", -1, null, false]], []],
          s: ['<li id="', '">A</li>'],
        },
        s: ['<ul id="swap-list" phx-update="stream" phx-remove="[]">', "</ul>"],
      },
      s: ["<main>", "</main>"],
    });
    update({
      0: {
        0: {
          k: { 0: { 0: "b1" }, kc: 1 },
          stream: ["0", [["b1", -1, null, false]], []],
          s: ['<li id="', '">B</li>'],
        },
        s: ['<ol id="swap-list" phx-update="stream" phx-remove="[]">', "</ol>"],
      },
    });
    finishes.forEach((fn) => fn());
    expect(
      Array.from(document.querySelectorAll("ol#swap-list > li"), (el) => el.id),
    ).toEqual(["b1"]);
  });

  test("bulk stream appends of id-less r:1 rows under a lock avoid per-row document.querySelector scans", () => {
    const makeBatch = (from: number, count: number) => {
      const k: Record<string, any> = { kc: count };
      const inserts: any[] = [];
      for (let i = 0; i < count; i++) {
        const id = `r-${from + i}`;
        k[i] = { 0: id, 1: { 0: id, r: 1, s: ["<span>", "</span>"] } };
        inserts.unshift([id, -1, null, false]);
      }
      return {
        k,
        stream: ["0", inserts, []],
        s: ['<li id="', '">', "</li>"],
      };
    };

    update({
      0: makeBatch(0, 20),
      s: [
        '<button id="x"></button><ul id="rows" phx-update="stream">',
        "</ul>",
      ],
    });
    const ref = hold("x");
    const spy = jest.spyOn(document, "querySelector");
    update({ 0: makeBatch(20, 50) });
    ack(ref);

    const magicQueries = spy.mock.calls.filter(([sel]) =>
      String(sel).includes("data-phx-id"),
    );
    spy.mockRestore();
    expect(magicQueries.length).toBe(0);
    expect(by("rows").children.length).toBe(70);
  });

  test("re-inserting a fading phx-remove stream row with a LiveComponent and child view stays live", () => {
    const finishes: Array<() => void> = [];
    socket.transitionRemoves = (_els, _v, done) => {
      if (done) finishes.push(done);
    };

    const row = (present: boolean, del = false) => ({
      k: present
        ? {
            0: {
              0: "items-1",
              1: 1,
              2: '<div id="child-lv" data-phx-session="s" data-phx-static="" data-phx-parent-id="root" data-phx-root-id="root"></div>',
            },
            kc: 1,
          }
        : { kc: 0 },
      stream: [
        "0",
        present ? [["items-1", -1, null, false]] : [],
        del ? ["items-1"] : [],
      ],
      s: ['<li id="', '" phx-remove="[]"><div>', "</div>", "</li>"],
    });

    update({
      0: row(true),
      s: ['<ul id="items" phx-update="stream">', "</ul>"],
      c: {
        1: { 0: "Initial", r: 1, s: ['<article id="card-1">', "</article>"] },
      },
    });
    // Delete row -> starts fading.
    update({ 0: row(false, true) });
    // send_update while fading must not consume resetRender.
    update({ c: { 1: { 0: "Updated" } } });
    // Re-insert before fade completes.
    update({ 0: row(true) });
    // Finish fading the old row.
    finishes.forEach((fn) => fn());

    const card = by("card-1");
    expect(card.textContent).toBe("Updated");
    expect(card.hasAttribute("data-phx-skip")).toBe(false);
    expect(socket.getViewByEl(by("child-lv"))).toBeDefined();
  });

  test("tag change on a phx-remove element while locked retires stale node without duplicate IDs", () => {
    const finishes: Array<() => void> = [];
    socket.transitionRemoves = (_els, _v, done) => {
      if (done) finishes.push(done);
    };

    update({
      0: '<p id="badge" phx-remove="[]">v1</p>',
      s: ['<button id="x"></button><div id="slot">', "</div>"],
    });
    const ref = hold("x");
    update({ 0: '<article id="badge" phx-remove="[]">v2</article>' });
    ack(ref);

    expect(finishes.length).toBe(0);
    expect(document.querySelectorAll("#badge").length).toBe(1);
    expect(by("badge").localName).toBe("article");
    expect(by("badge").textContent).toBe("v2");
  });

  test("preserves hooked element with clientsideIdAttribute when moving into a locked destination", () => {
    const hookCalls: string[] = [];
    (socket as any).hooks = {
      Widget: {
        mounted() {
          hookCalls.push("mounted");
        },
        destroyed() {
          hookCalls.push("destroyed");
        },
      },
    };
    const widget = {
      0: "hello",
      r: 1,
      s: ['<div id="server-id" phx-hook="Widget">', "</div>"],
    };

    update({
      0: widget,
      1: "",
      s: ['<section id="from">', '</section><section id="to">', "</section>"],
    });
    const el = by("server-id");
    socket.js().setAttribute(el, "id", "client-custom-id");

    const ref = hold("to");
    update({ 0: "", 1: widget });
    ack(ref);

    expect(by("to").contains(el)).toBe(true);
    expect(el.id).toBe("client-custom-id");
    expect(hookCalls).toEqual(["mounted"]);
  });

  test("component-only diff propagates nested component update through unchanged r:1 wrapper", () => {
    update({
      0: 1,
      s: ["", ""],
      c: {
        1: {
          0: "outer1",
          1: { 0: 2, r: 1, s: ['<div id="wrap">', "</div>"] },
          r: 1,
          s: ['<section id="outer">', "", "</section>"],
        },
        2: { 0: "inner1", r: 1, s: ['<span id="inner">', "</span>"] },
      },
    });
    update({ c: { 1: { 0: "outer2" }, 2: { 0: "inner2" } } });
    expect(by("outer").textContent).toBe("outer2inner2");
  });

  test("component moving from locked area into ignore and back before unlock renders in full", () => {
    update({
      0: 1,
      1: "",
      2: "",
      3: "0",
      s: [
        '<section id="a">',
        '</section><div id="ig" phx-update="ignore">',
        '</div><section id="b">',
        "</section><span>",
        "</span>",
      ],
      c: { 1: { 0: "v1", r: 1, s: ['<p id="c1">', "</p>"] } },
    });
    const ref = hold("a");
    // Move CID 1 into ignore, then tick an extra full diff, then update & move to #b.
    update({ 0: "", 1: 1 });
    update({ 3: "1" });
    update({ 1: "", 2: 1, c: { 1: { 0: "v2" } } });
    ack(ref);

    expect(by("b").querySelector("#c1")?.textContent).toBe("v2");
    expect(by("b").querySelector("#c1")?.hasAttribute("data-phx-skip")).toBe(
      false,
    );
  });

  test("undoRefs still dispatches phx:undo-lock if an updated hook throws", () => {
    let shouldThrow = false;
    (socket as any).hooks = {
      BadHook: {
        updated() {
          if (shouldThrow) throw new Error("boom");
        },
      },
    };
    update({
      0: "v1",
      s: ['<button id="x"></button><div id="h" phx-hook="BadHook">', "</div>"],
    });
    const btn = by("x");
    const [ref] = view.putRef(
      [{ el: btn, lock: true, loading: true }],
      "event",
      "click",
    );
    let undone = false;
    btn.addEventListener(`phx:undo-lock:${ref}`, () => {
      undone = true;
    });
    shouldThrow = true;
    expect(() =>
      view.undoRefs(ref, "event", null, () => update({ 0: "v2" })),
    ).toThrow("boom");
    expect(undone).toBe(true);
  });

  test("delete + update_only:true repositions an existing row while keeping an absent row absent", () => {
    update({
      0: {
        k: { 0: { 0: "x" }, 1: { 0: "y" }, kc: 2 },
        stream: [
          "s",
          [
            ["y", -1, null, false],
            ["x", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '">row</li>'],
      },
      s: ['<ul id="lst" phx-update="stream">', "</ul>"],
    });
    expect(ids("lst")).toEqual(["x", "y"]);

    // Reposition existing x with update_only: true, and skip absent z with update_only: true.
    update({
      0: {
        k: { 0: { 0: "x" }, 1: { 0: "z" }, kc: 2 },
        stream: [
          "s",
          [
            ["z", -1, null, true],
            ["x", -1, null, true],
          ],
          ["x", "z"],
        ],
      },
    });
    expect(ids("lst")).toEqual(["y", "x"]);
  });

  test("bulk stream appends without locks perform zero view querySelectorAll scans", () => {
    const batch = (from: number, count: number) => {
      const k: Record<string, any> = { kc: count };
      const inserts: any[] = [];
      for (let i = 0; i < count; i++) {
        const id = `row-${from + i}`;
        k[i] = { 0: id };
        inserts.unshift([id, -1, null, false]);
      }
      return { k, stream: ["0", inserts, []], s: ['<li id="', '">ok</li>'] };
    };

    update({
      0: batch(0, 20),
      s: ['<ul id="lst" phx-update="stream">', "</ul>"],
    });
    const spy = jest.spyOn(view.el, "querySelectorAll");
    update({ 0: batch(20, 40) });
    const idScans = spy.mock.calls.filter(([sel]) =>
      String(sel).includes('[id="'),
    );
    spy.mockRestore();
    expect(idScans.length).toBe(0);
    expect(by("lst").children.length).toBe(60);
  });

  test("moves a LiveComponent from an existing or phx-remove row into a newly appended row of the same stream", () => {
    const hookCalls: string[] = [];
    (socket as any).hooks = {
      EdHook: {
        mounted() {
          hookCalls.push("mounted");
        },
        destroyed() {
          hookCalls.push("destroyed");
        },
      },
    };
    const rowDiff = (
      items: Array<[string, number | string]>,
      deletes: string[] = [],
    ) => ({
      k: {
        ...items.map(([id, content]) => ({ 0: id, 1: content })),
        kc: items.length,
      },
      stream: [
        "0",
        items.map(([id]) => [id, -1, null, false]).reverse(),
        deletes,
      ],
      s: ['<li id="', '">', "</li>"],
    });

    update({
      0: rowDiff([["items-1", 1]]),
      s: ['<ul id="items" phx-update="stream">', "</ul>"],
      c: {
        1: {
          0: "editor",
          r: 1,
          s: ['<div id="ed" phx-hook="EdHook">', "</div>"],
        },
      },
    });
    const ed = by("ed");
    expect(hookCalls).toEqual(["mounted"]);

    // Move CID 1 from surviving items-1 into newly appended items-2.
    update({
      0: rowDiff([
        ["items-1", ""],
        ["items-2", 1],
      ]),
    });
    expect(by("items-2").querySelector("#ed")).toBe(ed);
    expect(ed.hasAttribute("data-phx-skip")).toBe(false);
    expect(ed.textContent).toBe("editor");
    expect(hookCalls).toEqual(["mounted"]);
  });

  test("applyJoinPatch preserves locked inputs during rejoin or pending child join", () => {
    update({
      0: "dead",
      s: [
        '<form id="f" phx-change="validate"><input id="a" name="a" value=""><p id="msg">',
        "</p></form>",
      ],
    });
    const input = by("a") as HTMLInputElement;
    input.value = "typed-a";
    const [ref] = view.putRef(
      [{ el: by("f"), lock: true, loading: true }],
      "validate",
      "change",
    );

    // Join patch arrives while the form is still locked.
    view.applyJoinPatch(
      null,
      '<div><form id="f" phx-change="validate"><input id="a" name="a" value=""><p id="msg">joined</p></form></div>',
      new Set(),
      [],
    );
    expect(input.value).toBe("typed-a");
    expect(by("msg").textContent).toBe("dead");

    view.undoRefs(ref, "validate");
    expect(by("msg").textContent).toBe("joined");
  });

  test("defers a child LiveView join patch while the child host is parked behind a parent lock", () => {
    update({
      0: '<div id="child" data-phx-session="s" data-phx-static="" data-phx-parent-id="root" data-phx-root-id="root"></div>',
      1: "",
      s: ['<section id="out">', '</section><section id="box">', "</section>"],
    });
    const child = view.getChildById("child");
    expect(child).toBeDefined();
    stubChannel(child);

    // Park #child inside locked #box.
    const ref = hold("box");
    update({
      0: "",
      1: '<div id="child" data-phx-session="s" data-phx-static="" data-phx-parent-id="root" data-phx-root-id="root"></div>',
    });
    expect(child.el.isConnected).toBe(false);

    // Child join arrives while parked: must not throw, and must apply on unlock.
    expect(() =>
      child.onJoin({
        rendered: { s: ["<p>joined</p>"] },
        liveview_version: socket.version(),
      }),
    ).not.toThrow();

    ack(ref);
    expect(by("box").querySelector("#child p")?.textContent).toBe("joined");
  });

  test("parent ViewClone does not steal an element with matching ID from a parked nested LiveView", () => {
    update({
      0: '<div id="wrap"><div id="child" data-phx-session="s" data-phx-static="" data-phx-parent-id="root" data-phx-root-id="root"></div></div>',
      1: "",
      2: "",
      s: [
        '<section id="src">',
        '</section><section id="locked">',
        '</section><section id="main">',
        "</section>",
      ],
    });
    const child = view.getChildById("child");
    stubChannel(child);
    child.onJoin({
      rendered: { s: ['<div id="badge">Child Badge</div>'] },
      liveview_version: socket.version(),
    });
    const childBadge = child.el.querySelector("#badge");

    const ref = hold("locked");
    // Park #wrap (containing #child) behind #locked and render parent's own #badge.
    update({
      0: "",
      1: '<div id="wrap"><div id="child" data-phx-session="s" data-phx-static="" data-phx-parent-id="root" data-phx-root-id="root"></div></div>',
      2: '<div id="badge">Parent Badge</div>',
    });
    ack(ref);

    expect(child.el.querySelector("#badge")).toBe(childBadge);
    expect(childBadge.textContent).toBe("Child Badge");
    expect(by("main").querySelector("#badge")?.textContent).toBe(
      "Parent Badge",
    );
  });

  test("moving a keyed hook and nested LiveView between retained stream rows preserves live instances", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Editor: {
        mounted() {
          events.push("mounted");
        },
        destroyed() {
          events.push("destroyed");
        },
      },
    };
    const childHtml = (staticTok: string) =>
      `<div id="inspector" data-phx-parent-id="root" data-phx-session="s" data-phx-static="${staticTok}"></div>`;

    update({
      0: {
        k: {
          0: {
            0: "a",
            1: `<div id="ed" phx-hook="Editor" phx-update="ignore"></div>${childHtml("tok-1")}`,
          },
          1: { 0: "b", 1: "" },
          kc: 2,
        },
        stream: [
          "0",
          [
            ["b", -1, null, false],
            ["a", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '">', "</li>"],
      },
      s: ['<ul id="rows" phx-update="stream">', "</ul>"],
    });
    const ed = by("ed");
    ed.textContent = "client-state";
    const child = view.getChildById("inspector");
    stubChannel(child);
    child.onJoin({
      rendered: { s: ["<span>child-state</span>"] },
      liveview_version: socket.version(),
    });
    expect(events).toEqual(["mounted"]);

    // Move both keyed elements from retained row `a` to retained row `b`.
    update({
      0: {
        k: {
          0: { 0: "a", 1: "" },
          1: {
            0: "b",
            1: `<div id="ed" phx-hook="Editor" phx-update="ignore"></div>${childHtml("")}`,
          },
          kc: 2,
        },
        stream: [
          "0",
          [
            ["b", -1, null, false],
            ["a", -1, null, false],
          ],
          [],
        ],
      },
    });

    expect(by("b").querySelector("#ed")).toBe(ed);
    expect(ed.textContent).toBe("client-state");
    expect(events).toEqual(["mounted"]);
    expect(child.isDestroyed()).toBe(false);
    expect(by("inspector").getAttribute("data-phx-static")).toBe("tok-1");
    expect(by("b").querySelector("#inspector span")?.textContent).toBe(
      "child-state",
    );
  });

  test.each([false, true])(
    "nested stream waits for outer row tag replacement and respects phx-update=ignore (locked=%p)",
    (withLock) => {
      const nestedStream = (ref: string, id: string, reset = false) => ({
        k: { 0: { 0: id }, kc: 1 },
        stream: reset
          ? [ref, [[id, -1, null, false]], [], true]
          : [ref, [[id, -1, null, false]], []],
        s: ['<p id="', '">item</p>'],
      });
      update({
        0: {
          k: {
            0: {
              0: "a",
              1: {
                0: nestedStream("inner-tag", "sub1"),
                s: ['<div id="nested-tag" phx-update="stream">', "</div>"],
              },
              2: {
                0: nestedStream("inner-ign", "ign1"),
                s: [
                  '<div id="ign-box" phx-update="ignore"><div id="nested-ign" phx-update="stream">',
                  "</div></div>",
                ],
              },
            },
            kc: 1,
          },
          stream: ["0", [["a", -1, null, false]], []],
          s: ['<div id="', '">', "", "</div>"],
        },
        s: [
          '<button id="lock"></button><div id="rows" phx-update="stream">',
          "</div>",
        ],
      });
      expect(ids("nested-tag")).toEqual(["sub1"]);
      expect(ids("nested-ign")).toEqual(["ign1"]);

      const ref = withLock ? hold("lock") : null;
      update({
        0: {
          k: {
            0: {
              0: "a",
              1: {
                0: nestedStream("inner-tag", "sub2", true),
                s: [
                  '<section id="nested-tag" phx-update="stream">',
                  "</section>",
                ],
              },
              2: {
                0: nestedStream("inner-ign", "ign2"),
                s: [
                  '<div id="ign-box" phx-update="ignore"><div id="nested-ign" phx-update="stream">',
                  "</div></div>",
                ],
              },
            },
            kc: 1,
          },
          stream: ["0", [["a", -1, null, false]], []],
        },
      });
      if (ref !== null) ack(ref);

      expect(document.querySelector("section#nested-tag")).not.toBeNull();
      expect(ids("nested-tag")).toEqual(["sub2"]);
      expect(ids("nested-ign")).toEqual(["ign1"]);
    },
  );

  test("dynamically added phx-update=ignore in a stream row anchors its LiveComponent CID", () => {
    (socket as any).hooks = {
      Widget: {
        mounted(this: any) {
          this.el.innerHTML = "<canvas></canvas>";
        },
      },
    };
    update({
      0: { k: { kc: 0 }, s: ['<li id="', '">', "</li>"] },
      s: ['<ul id="rows" phx-update="stream">', "</ul>"],
    });
    update({
      0: {
        k: {
          0: {
            0: "row-1",
            1: {
              0: 1,
              s: [
                '<div id="w1" phx-hook="Widget" phx-update="ignore">',
                "</div>",
              ],
            },
          },
          kc: 1,
        },
        stream: ["0", [["row-1", -1, null, false]], []],
      },
      c: { 1: { 0: "A", r: 1, s: ['<div class="card">', "</div>"] } },
    });

    expect(reports).toEqual([]);
    expect(() =>
      update({
        0: {
          k: { 0: { 0: "row-2", 1: 2 }, kc: 1 },
          stream: ["0", [["row-2", -1, null, false]], []],
        },
        c: { 2: { 0: "B", r: 1, s: -1 } },
      }),
    ).not.toThrow();
  });

  test("ViewClone does not steal host layout elements outside the LiveView", () => {
    const header = document.createElement("header");
    header.innerHTML = '<div id="brand">Host Brand</div>';
    document.body.prepend(header);
    const hostBrand = header.querySelector("#brand")!;

    update({
      0: "",
      s: ['<button id="btn"></button><div id="slot">', "</div>"],
    });
    const ref = hold("btn");
    update({ 0: '<div id="brand">LV Brand</div>' });
    ack(ref);

    expect(header.querySelector("#brand")).toBe(hostBrand);
    expect(hostBrand.textContent).toBe("Host Brand");
    header.remove();
  });

  test("connected-only child LiveView behind a locked parent element flushes on unlock", () => {
    const freshEl = document.createElement("div");
    freshEl.id = "fresh-root";
    freshEl.setAttribute("data-phx-session", "p");
    freshEl.innerHTML = '<form id="f"><input id="q" value="" /></form>';
    document.body.appendChild(freshEl);
    const fresh = new View(freshEl, socket, null, null, null);
    stubChannel(fresh);
    (socket as any).roots[fresh.id] = fresh;
    fresh.isConnected = () => true;

    fresh.onJoin({
      rendered: {
        s: [
          '<form id="f"><input id="q" value="" /><div id="child-lv" data-phx-parent-id="fresh-root" data-phx-session="c" data-phx-static=""></div></form>',
        ],
      },
      liveview_version: socket.version(),
    });
    const child = fresh.getChildById("child-lv");
    stubChannel(child);
    child.isConnected = () => true;

    const [ref] = fresh.putRef(
      [
        { el: by("q"), lock: true, loading: true },
        { el: by("f"), lock: true, loading: true },
      ],
      "validate",
      "change",
    );
    child.onJoin({
      rendered: { s: ['<span id="child-msg">Ready</span>'] },
      liveview_version: socket.version(),
    });

    fresh.undoRefs(ref, "validate");
    expect(child.isJoinPending()).toBe(false);
    expect(by("child-msg").textContent).toBe("Ready");
    freshEl.remove();
  });

  test("tag-changed un-ided LiveComponent and locked element leaving locked ancestor avoid duplicates", () => {
    update({
      0: 1,
      1: '<div id="item-x">Old</div>',
      2: "",
      c: { 1: { r: 1, s: ["<div>Card v1</div>"] } },
      s: ['<div id="col-a">', "", '</div><div id="col-b">', "</div>"],
    });
    const ref1 = hold("col-a");
    const ref2 = hold("item-x");

    update({
      0: "",
      1: "",
      2: {
        0: 1,
        s: ["", '<span id="item-x">New</span>'],
      },
      c: { 1: { r: 1, s: ["<span>Card v2</span>"] } },
    });

    expect(document.querySelectorAll('[data-phx-component="1"]').length).toBe(
      1,
    );
    expect(document.querySelectorAll("#item-x").length).toBe(1);
    ack(ref2);
    ack(ref1);
  });

  test("parked sticky LiveView updated off-DOM flushes when reconnected by parent diff", () => {
    update({
      0: '<div id="sticky-lv" data-phx-sticky="" data-phx-session="s-sess"></div>',
      1: "",
      2: "",
      s: [
        '<div id="col-a">',
        '</div><div id="col-b">',
        '</div><div id="col-c">',
        "</div>",
      ],
    });
    const stickyView = socket.getRootById("sticky-lv")!;
    expect(stickyView).toBeDefined();
    stubChannel(stickyView);
    stickyView.isConnected = () => true;
    stickyView.onJoin({
      rendered: { 0: "Track 1", s: ['<span id="track">', "</span>"] },
      liveview_version: socket.version(),
    });

    const ref = hold("col-b");
    update({
      0: "",
      1: '<div id="sticky-lv" data-phx-sticky="" data-phx-session="s-sess"></div>',
    });
    expect(stickyView.el.isConnected).toBe(false);

    stickyView.update({ 0: "Track 2" }, []);
    update({
      1: "",
      2: '<div id="sticky-lv" data-phx-sticky="" data-phx-session="s-sess"></div>',
    });

    expect(stickyView.el.isConnected).toBe(true);
    expect(by("track").textContent).toBe("Track 2");
    ack(ref);
  });

  test("re-adding a fading element/component does not reuse or target the fading copy", () => {
    const finish: (() => void)[] = [];
    jest
      .spyOn(socket, "transitionRemoves")
      .mockImplementation((_nodes, _view, done) => {
        finish.push(done);
      });
    update({
      0: 1,
      c: {
        1: { 0: "v1", r: 1, s: ['<div id="toast" phx-remove="[]">', "</div>"] },
      },
      s: ["<div>", "</div>"],
    });
    const first = by("toast");
    update({ 0: "" });
    expect(document.contains(first)).toBe(true);

    // Re-add before fade ends, then send component-only update.
    update({ 0: 1 });
    update({ c: { 1: { 0: "v2" } } });
    finish.forEach((done) => done());

    const live = by("toast");
    expect(live).not.toBe(first);
    expect(live.textContent).toBe("v2");
  });

  test("fading phx-remove element does not swallow an unkeyed same-tag sibling", () => {
    const finish: (() => void)[] = [];
    jest
      .spyOn(socket, "transitionRemoves")
      .mockImplementation((_nodes, _view, done) => {
        finish.push(done);
      });
    update({
      0: '<div id="toast" phx-remove="[]">bye</div>',
      1: "<div>keep 1</div>",
      s: ["<main>", "", "</main>"],
    });
    // Diff 1 starts fade on #toast; Diff 2 updates unkeyed sibling while #toast fades.
    update({ 0: "" });
    update({ 1: "<div>keep 2</div>" });
    finish.forEach((done) => done());

    expect(document.getElementById("toast")).toBeNull();
    expect(document.querySelector("main > div")?.textContent).toBe("keep 2");
  });

  test.each([false, true])(
    "switching a keyed list to phx-update=stream does not duplicate row IDs or CIDs (locked=%p)",
    (withLock) => {
      update({
        0: { 0: 1, s: ['<ul id="s">', "</ul>"] },
        c: { 1: { 0: "old", r: 1, s: ['<li id="a">', "</li>"] } },
        s: ['<button id="lock"></button>', ""],
      });
      const origA = by("a");
      const ref = withLock ? hold("lock") : null;

      update({
        0: {
          0: {
            k: { 0: { 0: 1 }, 1: { 0: '<li id="b">new</li>' }, kc: 2 },
            stream: [
              "0",
              [
                ["b", -1, null, false],
                ["a", -1, null, false],
              ],
              [],
              true,
            ],
            s: ["", ""],
          },
          s: ['<ul id="s" phx-update="stream">', "</ul>"],
        },
        c: { 1: { 0: "updated" } },
      });
      if (ref !== null) ack(ref);

      expect(ids("s")).toEqual(["a", "b"]);
      expect(document.querySelectorAll("#a").length).toBe(1);
      expect(document.querySelectorAll('[data-phx-component="1"]').length).toBe(
        1,
      );
      expect(by("a")).toBe(origA);
      expect(by("a").textContent).toBe("updated");

      // Deleting `a` leaves only `b`.
      update({
        0: { 0: { k: { kc: 0 }, stream: ["0", [], ["a"]] } },
      });
      expect(ids("s")).toEqual(["b"]);
    },
  );

  test("bulk LiveComponent appends under a lock do not run per-row document.querySelector", () => {
    const compStream = (start: number, count: number) => {
      const k: Record<string, any> = { kc: count };
      const inserts: any[] = [];
      const c: Record<number, any> = {};
      for (let i = 0; i < count; i++) {
        const cid = start + i;
        k[i] = { 0: cid };
        inserts.unshift([`c${cid}`, -1, null, false]);
        c[cid] = { 0: `v${cid}`, r: 1, s: [`<li id="c${cid}">`, "</li>"] };
      }
      return {
        stream: { k, stream: ["0", inserts, []], s: ["", ""] },
        c,
      };
    };
    const init = compStream(1, 50);
    update({
      0: init.stream,
      c: init.c,
      s: [
        '<button id="lock"></button><ul id="a" phx-update="stream">',
        "</ul>",
      ],
    });

    const spy = jest.spyOn(document, "querySelector");
    try {
      const ref = hold("lock");
      const batch = compStream(51, 50);
      update({ 0: batch.stream, c: batch.c });
      ack(ref);
      expect(spy).not.toHaveBeenCalled();
      expect(ids("a").length).toBe(100);
    } finally {
      spy.mockRestore();
    }
  });

  test("empty hooked stream container fires beforeUpdate and updated on insert and delete", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      ListHook: {
        mounted(this: any) {
          events.push(`mounted:${this.el.children.length}`);
        },
        beforeUpdate(this: any) {
          events.push(`beforeUpdate:${this.el.children.length}`);
        },
        updated(this: any) {
          events.push(`updated:${this.el.children.length}`);
        },
      },
    };
    update({
      0: { k: { kc: 0 }, s: ['<li id="', '">', "</li>"] },
      s: ['<ul id="msgs" phx-update="stream" phx-hook="ListHook">', "</ul>"],
    });
    expect(events).toEqual(["mounted:0"]);

    update({
      0: {
        k: { 0: { 0: "m1", 1: "hi" }, kc: 1 },
        stream: ["0", [["m1", -1, null, false]], []],
      },
    });
    expect(events).toEqual(["mounted:0", "beforeUpdate:0", "updated:1"]);

    update({ 0: { k: { kc: 0 }, stream: ["0", [], ["m1"]] } });
    expect(events).toEqual([
      "mounted:0",
      "beforeUpdate:0",
      "updated:1",
      "beforeUpdate:1",
      "updated:0",
    ]);

    update({
      0: {
        k: { 0: { 0: "m2", 1: "again" }, kc: 1 },
        stream: ["0", [["m2", -1, null, false]], []],
      },
    });
    expect(events).toEqual([
      "mounted:0",
      "beforeUpdate:0",
      "updated:1",
      "beforeUpdate:1",
      "updated:0",
      "beforeUpdate:0",
      "updated:1",
    ]);
  });

  test("streams and PHX_SKIP inside phx-update=ignore preserve and release CIDs cleanly, and plain <template> strips markers", () => {
    update({
      0: { k: { kc: 0 }, s: ['<article id="', '">', "</article>"] },
      1: "",
      2: {
        k: { 0: { 0: "t1", 1: "ok" }, kc: 1 },
        stream: ["1", [["t1", -1, null, false]], []],
        s: ['<p id="', '">', "</p>"],
      },
      s: [
        '<div id="ig" phx-update="ignore"><section id="rows" phx-update="stream">',
        '</section></div><aside id="vis">',
        '</aside><template id="tpl"><div id="ts" phx-update="stream">',
        "</div></template>",
      ],
    });
    const tpl = by("tpl") as HTMLTemplateElement;
    expect(tpl.content.querySelector("[data-phx-stream-id]")).toBeNull();

    // Stream insert inside ignored subtree must not prematurely destroy CID 1.
    update({
      0: {
        k: { 0: { 0: "r1", 1: 1 }, kc: 1 },
        stream: ["0", [["r1", -1, null, false]], []],
      },
      c: { 1: { 0: "Kid", r: 1, s: ['<b id="kid">', "</b>"] } },
    });
    expect(reports).toEqual([]);

    // Moving CID 1 out of ignored stream to visible DOM renders cleanly.
    expect(() =>
      update({
        0: { k: { kc: 0 }, stream: ["0", [], ["r1"]] },
        1: 1,
      }),
    ).not.toThrow();
    expect(by("vis").querySelector("#kid")?.textContent).toBe("Kid");
  });

  test("moving a hooked element and child LiveView out of a deleted phx-remove stream row into an existing row preserves instances", () => {
    const finish: (() => void)[] = [];
    jest
      .spyOn(socket, "transitionRemoves")
      .mockImplementation((_nodes, _view, done) => {
        finish.push(done);
      });
    const events: string[] = [];
    (socket as any).hooks = {
      Ed: {
        mounted() {
          events.push("mounted");
        },
        updated() {
          events.push("updated");
        },
        destroyed() {
          events.push("destroyed");
        },
      },
    };
    const childHtml =
      '<div id="kid-lv" data-phx-session="s" data-phx-static="st" data-phx-parent-id="root"></div>';

    update({
      0: {
        k: {
          0: {
            0: "r1",
            1: `<div id="ed" phx-hook="Ed">v1</div>${childHtml}`,
          },
          1: { 0: "r2", 1: "<span>empty</span>" },
          kc: 2,
        },
        stream: [
          "0",
          [
            ["r2", -1, null, false],
            ["r1", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '" phx-remove="[]">', "</li>"],
      },
      s: ['<ul id="rows" phx-update="stream">', "</ul>"],
    });
    const ed = by("ed");
    const childView = view.getChildById("kid-lv");
    stubChannel(childView);

    update({
      0: {
        k: {
          0: {
            0: "r2",
            1: `<div id="ed" phx-hook="Ed">v2</div>${childHtml}`,
          },
          kc: 1,
        },
        stream: ["0", [["r2", -1, null, false]], ["r1"]],
      },
    });
    expect(document.querySelectorAll("#ed").length).toBe(1);
    expect(document.querySelectorAll("#kid-lv").length).toBe(1);
    expect(by("r2").querySelector("#ed")).toBe(ed);
    expect(childView.isDestroyed()).toBe(false);

    finish.forEach((done) => done());
    expect(document.getElementById("r1")).toBeNull();
    expect(events).toEqual(["mounted", "updated"]);
    expect(childView.isDestroyed()).toBe(false);
  });

  test("evicting a direct child LiveView on initial join cleans up its registration for later reinsertion", () => {
    const freshEl = document.createElement("div");
    freshEl.id = "evict-root";
    freshEl.setAttribute("data-phx-session", "p");
    const row = (id: string) =>
      `<div id="${id}" data-phx-parent-id="evict-root" data-phx-session="c" data-phx-static=""></div>`;
    freshEl.innerHTML = `<div id="list" phx-update="stream">${row("ca")}${row("cb")}</div>`;
    document.body.appendChild(freshEl);
    const fresh = new View(freshEl, socket, null, null, null);
    stubChannel(fresh);
    (socket as any).roots[fresh.id] = fresh;
    fresh.isConnected = () => true;

    fresh.onJoin({
      rendered: {
        0: {
          k: { 0: { 0: row("ca") }, 1: { 0: row("cb") }, kc: 2 },
          stream: [
            "0",
            [
              ["cb", -1, -1, false],
              ["ca", -1, -1, false],
            ],
            [],
          ],
          s: ["", ""],
        },
        s: ['<div id="list" phx-update="stream">', "</div>"],
      },
      liveview_version: socket.version(),
    });
    const ca = fresh.getChildById("ca");
    const cb = fresh.getChildById("cb");
    stubChannel(ca);
    stubChannel(cb);
    ca.onJoin({ rendered: { s: ["A"] }, liveview_version: socket.version() });
    cb.onJoin({ rendered: { s: ["B"] }, liveview_version: socket.version() });

    expect(ca.isDestroyed()).toBe(true);
    expect(fresh.getChildById("ca")).toBeUndefined();
    expect(cb.isDestroyed()).toBe(false);

    // Reinserting `ca` later joins a fresh child view bound to the live node.
    fresh.update(
      {
        0: {
          k: { 0: { 0: row("ca") }, kc: 1 },
          stream: ["0", [["ca", -1, null, false]], []],
        },
      },
      [],
    );
    const ca2 = fresh.getChildById("ca");
    expect(ca2).toBeDefined();
    expect(ca2.el).toBe(document.getElementById("ca"));
    freshEl.remove();
  });

  test("destroying a child owner retires its parked sticky LiveView so later mounts join fresh", () => {
    update({
      0: '<div id="owner" data-phx-parent-id="root" data-phx-session="o" data-phx-static=""></div>',
      1: "",
      s: ["<section>", "</section><aside>", "</aside>"],
    });
    const owner = view.getChildById("owner");
    stubChannel(owner);
    owner.isConnected = () => true;
    owner.onJoin({
      rendered: {
        0: '<div id="sticky-x" data-phx-sticky="" data-phx-session="s"></div>',
        1: "",
        s: ['<div id="sa">', '</div><div id="sb">', "</div>"],
      },
      liveview_version: socket.version(),
    });
    const sticky = socket.getRootById("sticky-x")!;
    expect(sticky).toBeDefined();
    stubChannel(sticky);

    // Park sticky inside owner's locked #sb, then remove owner from parent.
    owner.putRef([{ el: by("sb"), lock: true, loading: true }], "e", "click");
    owner.update(
      {
        0: "",
        1: '<div id="sticky-x" data-phx-sticky="" data-phx-session="s"></div>',
      },
      [],
    );
    expect(sticky.el.isConnected).toBe(false);

    update({ 0: "" });
    expect(sticky.isDestroyed()).toBe(true);
    expect(socket.getRootById("sticky-x")).toBeUndefined();

    // Mounting #sticky-x again joins a fresh sticky view.
    update({
      1: '<div id="sticky-x" data-phx-sticky="" data-phx-session="s"></div>',
    });
    const sticky2 = socket.getRootById("sticky-x")!;
    expect(sticky2).toBeDefined();
    expect(sticky2.el).toBe(by("sticky-x"));
  });

  test("dom.onBeforeElUpdated text edits are preserved under an unrelated lock", () => {
    socket.domCallbacks.onBeforeElUpdated = (_from, to) => {
      if (to.id === "txt" && to.firstChild) to.firstChild.nodeValue = "edited";
    };
    update({
      0: "old",
      s: ['<button id="lock"></button><div id="txt">', "</div>"],
    });
    const ref = hold("lock");
    update({ 0: "new" });
    ack(ref);
    expect(by("txt").textContent).toBe("edited");
  });

  test("removing a wrapper preserves a sticky LiveView moving into a locked destination", () => {
    update({
      0: '<section id="wrap"><div id="sticky-m" data-phx-sticky="" data-phx-session="s"></div></section>',
      1: "",
      s: ["<div>", '</div><div id="dest">', "</div>"],
    });
    const sticky = socket.getRootById("sticky-m")!;
    stubChannel(sticky);
    sticky.isConnected = () => true;
    sticky.onJoin({
      rendered: { 0: "old", s: ['<p id="st">', "</p>"] },
      liveview_version: socket.version(),
    });

    const ref = hold("dest");
    update({
      0: "",
      1: '<div id="sticky-m" data-phx-sticky="" data-phx-session="s"></div>',
    });
    expect(sticky.isDestroyed()).toBe(false);
    sticky.update({ 0: "new" }, []);
    ack(ref);

    expect(socket.getRootById("sticky-m")).toBe(sticky);
    expect(by("dest").querySelector("#st")?.textContent).toBe("new");
  });

  test.each([false, true])(
    "promoting a direct non-stream placeholder into a stream row avoids duplicate IDs (locked=%p)",
    (withLock) => {
      const events: string[] = [];
      (socket as any).hooks = {
        Row: {
          mounted() {
            events.push("mounted");
          },
          updated() {
            events.push("updated");
          },
          destroyed() {
            events.push("destroyed");
          },
        },
      };
      update({
        0: '<li id="a" phx-hook="Row">pending</li>',
        1: {
          k: { kc: 0 },
          stream: ["0", [], []],
          s: ['<li id="', '" phx-hook="Row">', "</li>"],
        },
        s: [
          '<button id="lock"></button><ul id="rows" phx-update="stream">',
          "",
          "</ul>",
        ],
      });
      const ref = withLock ? hold("lock") : null;
      update({
        0: "",
        1: {
          k: { 0: { 0: "a", 1: "ready" }, kc: 1 },
          stream: ["0", [["a", -1, null, false]], []],
        },
      });
      if (ref !== null) ack(ref);

      expect(document.querySelectorAll("#a").length).toBe(1);
      expect(by("a").textContent).toBe("ready");
      expect(events).toEqual(["mounted", "updated"]);

      update({ 1: { k: { kc: 0 }, stream: ["0", [], ["a"]] } });
      expect(document.getElementById("a")).toBeNull();
      expect(events).toEqual(["mounted", "updated", "destroyed"]);
    },
  );

  test("hooked stream container beforeUpdate receives incoming rows and preserves mutations", () => {
    const seen: string[] = [];
    (socket as any).hooks = {
      StreamHook: {
        beforeUpdate(this: any, toEl: Element) {
          seen.push(toEl.innerHTML);
          const b = toEl.querySelector("#b");
          if (b) b.setAttribute("data-client", "yes");
        },
      },
    };
    update({
      0: list(["a"]),
      s: ['<ul id="items" phx-hook="StreamHook" phx-update="stream">', "</ul>"],
    });
    update({ 0: rows(["b"]) });
    expect(seen.length).toBe(1);
    expect(seen[0]).toContain('id="b"');
    expect(by("b").getAttribute("data-client")).toBe("yes");
  });

  test("stream_delete and stream reset reach a row moved out of its container by client JS", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Card: {
        destroyed(this: any) {
          events.push(`destroyed ${this.el.id}`);
        },
      },
    };
    update({
      0: {
        k: { 0: { 0: "x" }, 1: { 0: "y" }, kc: 2 },
        stream: [
          "0",
          [
            ["y", -1, null, false],
            ["x", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '" phx-hook="Card">item</li>'],
      },
      s: [
        '<ul id="s1" phx-update="stream">',
        '</ul><ul id="trash" phx-update="ignore"></ul>',
      ],
    });
    by("trash").appendChild(by("x"));
    update({ 0: { k: { kc: 0 }, stream: ["0", [], ["x"]] } });
    expect(document.getElementById("x")).toBeNull();
    expect(events).toEqual(["destroyed x"]);

    by("trash").appendChild(by("y"));
    update({ 0: { k: { kc: 0 }, stream: ["0", [], [], true] } });
    expect(document.getElementById("y")).toBeNull();
    expect(events).toEqual(["destroyed x", "destroyed y"]);
  });

  test("<select phx-update=stream> deletes and prepends cleanly under a lock and adopts parked options", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Opt: {
        mounted() {
          events.push("mounted");
        },
        destroyed() {
          events.push("destroyed");
        },
      },
    };
    update({
      0: {
        k: { 0: { 0: "o1" }, 1: { 0: "o2" }, kc: 2 },
        stream: [
          "0",
          [
            ["o2", -1, null, false],
            ["o1", -1, null, false],
          ],
          [],
        ],
        s: ['<option id="', '">opt</option>'],
      },
      1: '<option id="oa" phx-hook="Opt">A</option>',
      2: "",
      s: [
        '<button id="lock"></button><select id="sel" phx-update="stream">',
        '</select><select id="sel2"><optgroup id="g1">',
        '</optgroup><optgroup id="g2">',
        "</optgroup></select>",
      ],
    });
    const origOpt = by("oa");
    const r1 = hold("lock");
    const r2 = hold("g2");

    update({
      0: {
        k: { 0: { 0: "o0" }, kc: 1 },
        stream: ["0", [["o0", 0, null, false]], ["o1"]],
      },
      1: "",
      2: '<option id="oa" phx-hook="Opt">A2</option>',
    });
    ack(r1);
    ack(r2);

    expect(ids("sel")).toEqual(["o0", "o2"]);
    expect(by("g2").querySelector("#oa")).toBe(origOpt);
    expect(events).toEqual(["mounted"]);
  });

  test("ComponentPlaces does not steal or PHX_SKIP stale LiveComponents from phx-update=ignore", () => {
    update({
      0: 10,
      1: 20,
      c: {
        1: { 0: "V1", r: 1, s: ['<div class="w">', "</div>"] },
        10: {
          0: 1,
          r: 1,
          s: [
            '<div id="c10"><div id="ign" phx-update="ignore">',
            "</div></div>",
          ],
        },
        20: { 0: "", r: 1, s: ['<div id="c20">', "</div>"] },
      },
      s: ["", "", ""],
    });
    // Full diff updates CID 1 inside #ign; #ign keeps V1 while Rendered has V2.
    update({ 0: 10, c: { 1: { 0: "V2" } } });
    expect(by("ign").querySelector(".w")?.textContent).toBe("V1");

    // Render CID 1 in #c20 while #ign remains: #ign stays untouched, #c20 gets V2.
    update({ c: { 10: { 0: "" }, 20: { 0: 1 } } });
    expect(by("ign").querySelector(".w")?.textContent).toBe("V1");
    expect(by("c20").querySelector(".w")?.textContent).toBe("V2");
  });

  test("phx-update=ignore destroys removed sibling CIDs beside r:1 function components and on ignored stream reset/limit/update", () => {
    update({
      0: 1,
      1: { r: 1, s: ['<i class="icon"></i>'] },
      2: {
        k: { kc: 0 },
        stream: ["0", [], []],
        s: ['<li id="', '">', "</li>"],
      },
      c: {
        1: { 0: "C1", r: 1, s: ['<b id="c1">', "</b>"] },
      },
      s: [
        '<div id="ig" phx-update="ignore">',
        "",
        '<ul id="is" phx-update="stream">',
        "</ul></div>",
      ],
    });
    // Client JS owns #ig.innerHTML; insert stream row with CID 2 while #ig is ignored.
    by("ig").innerHTML = '<ul id="is" phx-update="stream"></ul>';
    update({
      2: {
        k: { 0: { 0: "r1", 1: 2 }, kc: 1 },
        stream: ["0", [["r1", -1, null, false]], []],
      },
      c: { 2: { 0: "C2", r: 1, s: ['<b id="c2">', "</b>"] } },
    });
    expect(reports).toEqual([]);

    // Remove conditional CID 1 beside unchanged r:1 icon and reset ignored stream (dropping CID 2).
    update({
      0: "",
      2: { k: { kc: 0 }, stream: ["0", [], [], true] },
    });
    expect(reports.flat()).toContain(1);
    expect(reports.flat()).toContain(2);
  });

  test("DOM.findExistingParentCIDs skips fading phx-remove subtrees so live siblings receive send_update", () => {
    const finish: (() => void)[] = [];
    jest
      .spyOn(socket, "transitionRemoves")
      .mockImplementation((_nodes, _view, done) => {
        finish.push(done);
      });
    update({
      0: 1,
      1: "",
      c: {
        1: { 0: 2, r: 1, s: ['<div id="p1" phx-remove="[]">', "</div>"] },
        2: { 0: "V1", r: 1, s: ['<span id="k2">', "</span>"] },
      },
      s: ['<div id="old">', '</div><div id="live">', "</div>"],
    });
    // Fade #p1 (wrapping #k2), then mount CID 1 and CID 2 as live siblings.
    update({ 0: "" });
    update({
      1: { 0: 1, 1: 2, s: ["", "", ""] },
      c: {
        1: { 0: "Parent V1", r: 1, s: ['<div id="live-p1">', "</div>"] },
        2: { 0: "Child V1", r: 1, s: ['<span id="live-k2">', "</span>"] },
      },
    });
    // Component-only update touching both must update #live-k2 too.
    update({ c: { 1: { 0: "Parent V2" }, 2: { 0: "Child V2" } } });
    expect(by("live-p1").textContent).toBe("Parent V2");
    expect(by("live-k2").textContent).toBe("Child V2");
    finish.forEach((done) => done());
  });

  test("cross-view loading locks release and flush surviving views on rejoin and destroy", () => {
    const stickyEl = document.createElement("div");
    stickyEl.id = "sticky-badge";
    stickyEl.setAttribute("data-phx-sticky", "");
    stickyEl.setAttribute("data-phx-session", "s");
    document.body.appendChild(stickyEl);
    const sticky = new View(stickyEl, socket, null, null, null);
    stubChannel(sticky);
    (socket as any).roots[sticky.id] = sticky;
    sticky.isConnected = () => true;
    sticky.onJoin({
      rendered: { 0: "0", s: ['<span id="badge">', "</span>"] },
      liveview_version: socket.version(),
    });

    // Lock #badge from root view, update sticky view, then rejoin root view.
    view.putRef(
      [{ el: by("badge"), lock: true, loading: true }],
      "go",
      "click",
    );
    sticky.update({ 0: "1" }, []);
    expect(by("badge").textContent).toBe("0");

    view.onJoin({
      rendered: { s: ["<div>rejoined</div>"] },
      liveview_version: socket.version(),
    });
    expect(by("badge").textContent).toBe("1");

    // Lock #badge again, destroy root view before reply, then update sticky view.
    view.putRef(
      [{ el: by("badge"), lock: true, loading: true }],
      "go2",
      "click",
    );
    view.destroy();
    expect(by("badge").hasAttribute("data-phx-ref-lock")).toBe(false);
    sticky.update({ 0: "2" }, []);
    expect(by("badge").textContent).toBe("2");
    stickyEl.remove();
  });

  test.each([false, true])(
    "deleting or resetting a stream row while moving its ID/component to ordinary DOM keeps it and strips stream ref (reset=%p)",
    (reset) => {
      const events: string[] = [];
      (socket as any).hooks = {
        H: {
          mounted() {
            events.push("mount");
          },
          updated() {
            events.push("update");
          },
          destroyed() {
            events.push("destroy");
          },
        },
      };
      update({
        0: {
          k: { 0: { 0: 1 }, kc: 1 },
          stream: ["0", [["a", -1, null, false]], []],
          s: ["", ""],
        },
        1: "",
        c: {
          1: { 0: "init", r: 1, s: ['<li id="a" phx-hook="H">', "</li>"] },
        },
        s: ['<ul id="one" phx-update="stream">', '</ul><ul id="two">', "</ul>"],
      });
      update({
        0: {
          k: { kc: 0 },
          stream: reset ? ["0", [], [], true] : ["0", [], ["a"]],
        },
        1: 1,
        c: { 1: { 0: "new" } },
      });
      expect(ids("one")).toEqual([]);
      expect(ids("two")).toEqual(["a"]);
      expect(by("a").hasAttribute("data-phx-stream")).toBe(false);
      expect(by("a").textContent).toBe("new");

      // A later reset of stream "0" must not touch #a in ordinary DOM.
      update({
        0: { k: { kc: 0 }, stream: ["0", [], [], true] },
        c: { 1: { 0: "updated" } },
      });
      expect(by("a").textContent).toBe("updated");
      expect(events).toEqual(["mount", "update", "update"]);
    },
  );

  test("resetting a stream rendered across two disjoint filtered containers preserves both containers", () => {
    const grp = (items: string[], allInserts: string[], reset = false) => ({
      k: Object.assign(
        { kc: items.length },
        Object.fromEntries(items.map((id, i) => [i, { 0: id }])),
      ),
      stream: [
        "0",
        allInserts.map((id) => [id, -1, null, false]).reverse(),
        [],
        ...(reset ? [true] : []),
      ],
      s: ['<li id="', '">row</li>'],
    });
    update({
      0: grp(["a"], ["a", "b"]),
      1: grp(["b"], ["a", "b"]),
      s: [
        '<ul id="g1" phx-update="stream">',
        '</ul><ul id="g2" phx-update="stream">',
        "</ul>",
      ],
    });
    expect(ids("g1")).toEqual(["a"]);
    expect(ids("g2")).toEqual(["b"]);

    // Reset with c in g1 and d in g2.
    update({
      0: grp(["c"], ["c", "d"], true),
      1: grp(["d"], ["c", "d"], true),
    });
    expect(ids("g1")).toEqual(["c"]);
    expect(ids("g2")).toEqual(["d"]);

    // Reset with e in g1 and empty g2.
    update({
      0: grp(["e"], ["e"], true),
      1: grp([], ["e"], true),
    });
    expect(ids("g1")).toEqual(["e"]);
    expect(ids("g2")).toEqual([]);
  });

  test("stream reuse does not steal keyed DOM from inside a deleted child LiveView", () => {
    const kidHtml =
      '<div id="kid" data-phx-parent-id="root" data-phx-session="s" data-phx-static=""></div>';
    update({
      0: {
        k: { 0: { 0: "a", 1: kidHtml }, kc: 1 },
        stream: ["0", [["a", -1, null, false]], []],
        s: ['<li id="', '">', "</li>"],
      },
      1: {
        k: { kc: 0 },
        stream: ["1", [], []],
        s: ['<li id="', '">', "</li>"],
      },
      s: [
        '<ul id="s1" phx-update="stream">',
        '</ul><ul id="s2" phx-update="stream">',
        "</ul>",
      ],
    });
    const child = view.getChildById("kid");
    stubChannel(child);
    child.isConnected = () => true;
    child.onJoin({
      rendered: { s: ['<p id="match" phx-update="ignore">OLD</p>'] },
      liveview_version: socket.version(),
    });

    update({
      0: { k: { kc: 0 }, stream: ["0", [], ["a"]] },
      1: {
        k: { 0: { 0: "b", 1: '<p id="match">NEW</p>' }, kc: 1 },
        stream: ["1", [["b", -1, null, false]], []],
      },
    });
    expect(child.isDestroyed()).toBe(true);
    expect(by("match").textContent).toBe("NEW");
    expect(by("match").hasAttribute("phx-update")).toBe(false);
  });

  test("component send_update with new statics while removed from ViewClone renders in full when re-added", () => {
    update({
      0: 1,
      1: "",
      c: { 1: { 0: "v1", r: 1, s: ['<div id="a"><b>', "</b></div>"] } },
      s: ['<div id="outer">', '</div><div id="before">', "</div>"],
    });
    const ref = hold("outer");
    // Remove CID 1 while #outer is locked, update CID 1 with new statics (tag change), then re-add into #before.
    update({ 0: "" });
    update({
      c: { 1: { 0: "v2", r: 1, s: ['<section id="a"><b>', "</b></section>"] } },
    });
    update({ 1: 1 });
    ack(ref);

    expect(by("before").querySelector("section#a b")?.textContent).toBe("v2");
  });

  test("parent rejoin releases locks held inside a child LiveView and flushes waiting child diffs", () => {
    update({
      0: '<div id="kid-l" data-phx-parent-id="root" data-phx-session="s" data-phx-static=""></div>',
      s: ["<div>", "</div>"],
    });
    const child = view.getChildById("kid-l");
    stubChannel(child);
    child.isConnected = () => true;
    child.onJoin({
      rendered: { 0: "0", s: ['<b id="b">', "</b>"] },
      liveview_version: socket.version(),
    });

    // Parent locks #b inside child, child gets update while locked, then parent rejoins.
    view.putRef([{ el: by("b"), lock: true, loading: true }], "go", "click");
    child.update({ 0: "1" }, []);
    expect(by("b").textContent).toBe("0");

    view.onJoin({
      rendered: {
        0: '<div id="kid-l" data-phx-parent-id="root" data-phx-session="s" data-phx-static=""></div>',
        s: ["<div>", "</div>"],
      },
      liveview_version: socket.version(),
    });
    expect(by("b").textContent).toBe("1");
  });

  test("removing a child LiveView that locked a parent element does not crash or freeze the parent", () => {
    const tpl = ['<div id="page">', "</div>", "", ""];
    update({
      0: "v0",
      1: '<div id="child-xl" data-phx-parent-id="root" data-phx-session="s" data-phx-static=""></div>',
      2: '<span id="tail">bye</span>',
      s: tpl,
    });
    const child = view.getChildById("child-xl");
    stubChannel(child);
    child.isConnected = () => true;
    child.onJoin({
      rendered: { s: ["<b>child</b>"] },
      liveview_version: socket.version(),
    });

    // Child locks sibling #page on the parent, then parent removes child and #tail in one diff.
    child.putRef(
      [{ el: by("page"), lock: true, loading: true }],
      "save",
      "click",
    );
    expect(() => update({ 0: "v1", 1: "", 2: "" })).not.toThrow();
    expect(child.isDestroyed()).toBe(true);
    expect(document.getElementById("tail")).toBeNull();
    expect(by("page").textContent).toBe("v1");
    expect(view.clone).toBeNull();

    // Same on rejoin: parent must not throw or stay stuck in joinPending.
    update({
      1: '<div id="child-xl2" data-phx-parent-id="root" data-phx-session="s" data-phx-static=""></div>',
      2: '<span id="tail2">bye</span>',
    });
    const child2 = view.getChildById("child-xl2");
    stubChannel(child2);
    child2.isConnected = () => true;
    child2.onJoin({
      rendered: { s: ["<b>c2</b>"] },
      liveview_version: socket.version(),
    });
    child2.putRef(
      [{ el: by("page"), lock: true, loading: true }],
      "save",
      "click",
    );
    expect(() =>
      view.onJoin({
        rendered: {
          0: "rejoined",
          1: "",
          2: "",
          s: tpl,
        },
        liveview_version: socket.version(),
      }),
    ).not.toThrow();
    expect(view.isJoinPending()).toBe(false);
    expect(by("page").textContent).toBe("rejoined");
  });
});
