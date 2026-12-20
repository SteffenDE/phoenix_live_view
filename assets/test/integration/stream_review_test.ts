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
});
