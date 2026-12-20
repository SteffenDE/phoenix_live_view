import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("stream reconciliation fixes (N5-N10, N12, N14, multi-stream resets)", () => {
  let socket: LiveSocket;
  let root: HTMLElement;
  let view: any;
  let calls: string[];
  let pushed: number[][];

  const find = <T extends Element = HTMLElement>(selector: string): T =>
    document.querySelector<T>(selector)!;
  const childIds = (selector: string) =>
    Array.from(find(selector).children, (el) => el.id);
  const update = (diff: object) => view.update(diff, []);

  beforeEach(() => {
    calls = [];
    pushed = [];
    const callbacks = ["mounted", "beforeUpdate", "updated", "destroyed"];
    const Hook = Object.fromEntries(
      callbacks.map((name) => [
        name,
        function (this: any) {
          calls.push(`${name} ${this.el.id}`);
        },
      ]),
    );
    socket = new LiveSocket("/live", Socket, { hooks: { Hook } });
    root = rootContainer("");
    root.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(root, socket);
    view.pushWithReply = (_ref: any, event: string, payload: any) => {
      if (event === "cids_will_destroy") pushed.push(payload.cids);
      return new Promise(() => {});
    };
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  // N5 + single destroy report:
  // Imagine `<ul id="items" phx-update="stream">` contains `<li id="a" phx-hook="Hook">`
  // holding LiveComponent CID 1. In a single diff:
  //   - `a` is updated (with new text and CID 2), AND
  //   - `b` is appended with `limit: -1`, evicting `a`.
  // Because `simulateStream` computes final membership before touching the DOM,
  // `a`'s hook must receive `destroyed` (NEVER `updated`), and both CID 1 and
  // the never-mounted CID 2 must be reported destroyed once.
  test("N5: updated row evicted by limit in the same diff is destroyed, not updated", () => {
    update({
      0: {
        k: { 0: { 0: "a", 1: 1 }, kc: 1 },
        stream: ["0", [["a", -1, null, false]], []],
        s: ['<li id="', '" phx-hook="Hook">', "</li>"],
      },
      c: { 1: { 0: "old", r: 1, s: ['<b id="c1">', "</b>"] } },
      s: ['<ul id="items" phx-update="stream">', "</ul>"],
    });
    expect(calls.splice(0)).toEqual(["mounted a"]);

    update({
      0: {
        k: {
          0: { 0: "a", 1: 2 },
          1: { 0: "b", 1: "new" },
          kc: 2,
        },
        stream: [
          "0",
          [
            ["b", -1, -1, false],
            ["a", -1, null, false],
          ],
          [],
        ],
      },
      c: { 2: { 0: "never-shown", r: 1, s: ['<b id="c2">', "</b>"] } },
    });

    expect(childIds("#items")).toEqual(["b"]);
    expect(calls).toEqual(["mounted b", "destroyed a"]);
    expect(pushed.length).toBe(1);
    expect([...pushed[0]].sort()).toEqual([1, 2]);
  });

  // N5 deduplication when the same CID is on both the live evicted row and its
  // incoming update: `cids_will_destroy` must be sent once, not twice.
  test("evicting an updated row with the same component sends one destroy report", () => {
    update({
      0: {
        k: { 0: { 0: "a", 1: 1 }, kc: 1 },
        stream: ["0", [["a", -1, null, false]], []],
        s: ['<li id="', '">', "</li>"],
      },
      c: { 1: { 0: "old", r: 1, s: ['<b id="c1">', "</b>"] } },
      s: ['<ul id="items" phx-update="stream">', "</ul>"],
    });

    update({
      0: {
        k: {
          0: { 0: "a", 1: 1 },
          1: { 0: "b", 1: "" },
          kc: 2,
        },
        stream: [
          "0",
          [
            ["b", -1, -1, false],
            ["a", -1, null, false],
          ],
          [],
        ],
      },
      c: { 1: { 0: "edited" } },
    });

    expect(childIds("#items")).toEqual(["b"]);
    expect(pushed).toEqual([[1]]);
  });

  // N6:
  // Imagine a single diff inserts three items (`a`, `b`, `c`) with `limit: -2`
  // into a stream whose items have `phx-remove`. Each evicted item (`a`) must
  // enter `transitionRemoves` at most once (not repeatedly per insert).
  test("N6: phx-remove runs once per evicted item in a multi-insert limit diff", () => {
    const removedBatches: Element[][] = [];
    (socket as any).transitionRemoves = (
      els: Element[],
      _view: any,
      cb: () => void,
    ) => {
      removedBatches.push([...els]);
      cb();
    };

    update({
      0: {
        k: { 0: { 0: "a" }, 1: { 0: "b" }, kc: 2 },
        stream: [
          "0",
          [
            ["b", -1, null, false],
            ["a", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '" phx-remove="[]"></li>'],
      },
      s: ['<ul id="items" phx-update="stream">', "</ul>"],
    });

    update({
      0: {
        k: { 0: { 0: "c" }, 1: { 0: "d" }, 2: { 0: "e" }, kc: 3 },
        stream: [
          "0",
          [
            ["e", -1, -2, false],
            ["d", -1, -2, false],
            ["c", -1, -2, false],
          ],
          [],
        ],
      },
    });

    expect(childIds("#items")).toEqual(["d", "e"]);
    expect(removedBatches.flat().map((el) => el.id)).toEqual(["a", "b"]);
  });

  // N7:
  // Imagine a single diff mounts a new stream container with multiple items at
  // positive `:at` (e.g. `at: 1` for both `b` and `c`). On `main`, morphdom
  // re-ordered items behind each other in an endless loop. `simulateStream`
  // computes the exact array in O(N) before placing elements once.
  test("N7: adding a container with multiple positive :at items terminates cleanly", () => {
    update({
      0: {
        k: { 0: { 0: "a" }, 1: { 0: "b" }, 2: { 0: "c" }, kc: 3 },
        stream: [
          "0",
          [
            ["c", 1, null, false],
            ["b", 1, null, false],
            ["a", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '"></li>'],
      },
      s: ['<ul id="items" phx-update="stream">', "</ul>"],
    });

    expect(childIds("#items")).toEqual(["a", "c", "b"]);
  });

  // N8:
  // Imagine a new container inserting `a` at `-1`, `b` at `3`, and `c` at `-1`.
  // `b` is beyond the end of `[a]`, so it appends to `[a, b]`, and `c` appends
  // after it to produce `[a, b, c]` (on `main` this produced `[a, c, b]`).
  test("N8: mixed :at positions (-1, 3, -1) produce [a, b, c]", () => {
    update({
      0: {
        k: { 0: { 0: "a" }, 1: { 0: "b" }, 2: { 0: "c" }, kc: 3 },
        stream: [
          "0",
          [
            ["c", -1, null, false],
            ["b", 3, null, false],
            ["a", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '"></li>'],
      },
      s: ['<ul id="items" phx-update="stream">', "</ul>"],
    });

    expect(childIds("#items")).toEqual(["a", "b", "c"]);
  });

  // N9 & N10:
  // Imagine `<ul id="items" phx-update="stream">` contains a non-stream
  // empty-state row `<li id="empty">` wrapping an `r: 1` function component.
  // Both positive (`limit: 2`) and negative (`limit: -2`) stream limits must
  // only count actual stream items — never counting or evicting `#empty` (so a
  // subsequent reset also keeps `#empty`'s function component intact).
  test.each([2, -2])(
    "N9/N10: stream limit %i does not count or evict the non-stream empty-state row",
    (limit) => {
      update({
        0: {
          k: { 0: { 0: "a" }, 1: { 0: "b" }, 2: { 0: "c" }, kc: 3 },
          stream: [
            "0",
            [
              ["c", -1, limit, false],
              ["b", -1, limit, false],
              ["a", -1, limit, false],
            ],
            [],
          ],
          s: ['<li id="', '"></li>'],
        },
        1: { s: ['<li id="empty"><span>No items</span></li>'], r: 1 },
        s: ['<ul id="items" phx-update="stream">', "", "</ul>"],
      });

      const expected = limit > 0 ? ["a", "b", "empty"] : ["b", "c", "empty"];
      expect(childIds("#items")).toEqual(expected);
      expect(find("#empty").textContent).toBe("No items");

      update({
        0: { k: { kc: 0 }, stream: ["0", [], [], true] },
      });
      expect(childIds("#items")).toEqual(["empty"]);
      expect(find("#empty").textContent).toBe("No items");
    },
  );

  // N12:
  // Imagine two streams (`#from` and `#to`). In a single diff, row `r1`
  // (holding unchanged LiveComponent CID 1) is deleted from `#from` and row
  // `r2` (holding CID 1 with `data-phx-skip`) is inserted into `#to`.
  // Deferring stream discards until all streams run lets `#to` reuse the live
  // CID 1 node so it is not rendered blank or destroyed.
  test("N12: LiveComponent keeps its content when moving between two streams in one diff", () => {
    update({
      0: {
        k: { 0: { 0: "r1", 1: 1 }, kc: 1 },
        stream: ["0", [["r1", -1, null, false]], []],
        s: ['<li id="', '">', "</li>"],
      },
      1: {
        k: { kc: 0 },
        stream: ["1", [], []],
        s: ['<li id="', '">', "</li>"],
      },
      c: { 1: { 0: "card body", r: 1, s: ['<div id="card">', "</div>"] } },
      s: [
        '<ul id="from" phx-update="stream">',
        '</ul><ul id="to" phx-update="stream">',
        "</ul>",
      ],
    });
    const card = find("#card");
    expect(card.textContent).toBe("card body");

    update({
      0: { k: { kc: 0 }, stream: ["0", [], ["r1"]] },
      1: {
        k: { 0: { 0: "r2", 1: 1 }, kc: 1 },
        stream: ["1", [["r2", -1, null, false]], []],
      },
    });

    expect(childIds("#from")).toEqual([]);
    expect(childIds("#to")).toEqual(["r2"]);
    expect(find("#to > #r2 > #card")).toBe(card);
    expect(card.textContent).toBe("card body");
    expect(pushed).toEqual([]);
  });

  // N14:
  // Imagine two containers (`#active` and `#inactive`) rendering the SAME
  // stream (`ref = "0"`) with opposite `:if` filters. In one diff, item `i1`
  // flips from active to inactive (no delete is sent on the wire because it is
  // the same stream). `#inactive` steals the live `i1` element from `#active`
  // and updates its text in place.
  test("N14: item switching between two oppositely-filtered stream containers moves cleanly", () => {
    update({
      0: {
        k: { 0: { 0: "i1", 1: "active" }, kc: 1 },
        stream: ["0", [["i1", -1, null, false]], []],
        s: ['<li id="', '">', "</li>"],
      },
      1: {
        k: { kc: 0 },
        stream: ["0", [], []],
        s: ['<li id="', '">', "</li>"],
      },
      s: [
        '<ul id="active" phx-update="stream">',
        '</ul><ul id="inactive" phx-update="stream">',
        "</ul>",
      ],
    });
    const row = find("#i1");

    update({
      0: {
        k: { kc: 0 },
        stream: ["0", [["i1", -1, null, false]], []],
      },
      1: {
        k: { 0: { 0: "i1", 1: "inactive" }, kc: 1 },
        stream: ["0", [["i1", -1, null, false]], []],
      },
    });

    expect(childIds("#active")).toEqual([]);
    expect(childIds("#inactive")).toEqual(["i1"]);
    expect(find("#i1")).toBe(row);
    expect(row.textContent).toBe("inactive");
  });

  // Multi-stream container reset scoping:
  // Imagine `<ul id="shared" phx-update="stream">` contains items from two
  // independent streams (`ref = "0"` and `ref = "1"`). Resetting `"0"` must
  // leave `"1"`'s items intact.
  test("resetting one of two streams sharing a container preserves the other stream", () => {
    update({
      0: {
        k: { 0: { 0: "a1" }, 1: { 0: "a2" }, kc: 2 },
        stream: [
          "0",
          [
            ["a2", -1, null, false],
            ["a1", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '"></li>'],
      },
      1: {
        k: { 0: { 0: "b1" }, kc: 1 },
        stream: ["1", [["b1", -1, null, false]], []],
        s: ['<li id="', '"></li>'],
      },
      s: ['<ul id="shared" phx-update="stream">', "", "</ul>"],
    });
    expect(childIds("#shared")).toEqual(["a1", "a2", "b1"]);

    update({
      0: {
        k: { 0: { 0: "a3" }, kc: 1 },
        stream: ["0", [["a3", -1, null, false]], [], true],
      },
    });
    expect(childIds("#shared")).toEqual(["b1", "a3"]);
  });

  // Disjoint comprehensions over the same stream in one container:
  // Both comprehensions emit `<template data-phx-stream-id="0">` inside `#list`.
  // `extractStreams` deduplicates `(container, ref)` so resetting keeps both
  // groups instead of the second marker running an empty reset that wipes both.
  test("resetting two disjoint comprehensions of one stream in a single container keeps both groups", () => {
    const group = (ids: string[], allIds: string[], reset = false) => ({
      k: {
        ...Object.fromEntries(ids.map((id, i) => [i, { 0: id }])),
        kc: ids.length,
      },
      stream: reset
        ? ["0", allIds.map((id) => [id, -1, null, false]), [], true]
        : ["0", allIds.map((id) => [id, -1, null, false]), []],
    });

    update({
      0: { ...group(["a0"], ["a0", "i0"]), s: ['<li id="', '"></li>'] },
      1: { ...group(["i0"], ["a0", "i0"]), s: ['<li id="', '"></li>'] },
      s: ['<ul id="list" phx-update="stream">', "", "</ul>"],
    });
    expect(childIds("#list")).toEqual(["a0", "i0"]);

    update({
      0: group(["a1"], ["a1", "i1"], true),
      1: group(["i1"], ["a1", "i1"], true),
    });
    expect(childIds("#list")).toEqual(["a1", "i1"]);
  });
});
