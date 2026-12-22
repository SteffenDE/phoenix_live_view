import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import {
  rootContainer,
  simulateJoinedView,
  stubChannel,
} from "../test_helpers";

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

  // Imagine `<div id="list" phx-update="stream">` contains `<li id="item">item</li>`.
  // The server re-renders `item` as `<div id="item">changed</div>`.
  // `morphdom` replaces the `<li>` with a new `<div>` and returns that new node;
  // `applyStream` must track the replacement node instead of re-inserting the
  // discarded `<li>` alongside it.
  test("a stream row changing its HTML tag keeps a single root without duplicate IDs", () => {
    update({
      0: {
        k: { 0: { 0: "item" }, kc: 1 },
        stream: ["0", [["item", -1, null, false]], []],
        s: ['<li id="', '">item</li>'],
      },
      s: ['<div id="list" phx-update="stream">', "</div>"],
    });

    update({
      0: {
        k: { 0: { 0: "item" }, kc: 1 },
        stream: ["0", [["item", -1, null, false]], []],
        s: ['<div id="', '">changed</div>'],
      },
    });

    expect(childIds("#list")).toEqual(["item"]);
    expect(find("#item").tagName).toBe("DIV");
    expect(find("#item").textContent).toBe("changed");
  });

  // Imagine two filtered containers over the same stream (`ref = "0"`):
  //   - `#left` renders `<li>` items (`<li id="a">item</li>`)
  //   - `#right` renders `<div>` items (initially empty)
  // In one diff, `a` stops matching `#left` and starts matching `#right` with
  // a different tag (`<div>`). Because `takeStreamRestorable` finds `<li id="a">`
  // in `#left` with a different `nodeName`, `applyStream` must discard the old
  // `<li>` from `#left` when inserting `<div id="a">` into `#right`.
  test("a filtered row changing tags while switching containers removes the old element", () => {
    update({
      0: {
        k: { 0: { 0: "a" }, kc: 1 },
        stream: ["0", [["a", -1, null, false]], []],
        s: ['<li id="', '">A</li>'],
      },
      1: {
        k: { kc: 0 },
        stream: ["0", [], []],
        s: ['<div id="', '">B</div>'],
      },
      s: [
        '<ul id="left" phx-update="stream">',
        '</ul><section id="right" phx-update="stream">',
        "</section>",
      ],
    });

    update({
      0: { k: { kc: 0 }, stream: ["0", [["a", -1, null, false]], []] },
      1: {
        k: { 0: { 0: "a" }, kc: 1 },
        stream: ["0", [["a", -1, null, false]], []],
      },
    });

    expect(childIds("#left")).toEqual([]);
    expect(childIds("#right")).toEqual(["a"]);
    expect(find("#a").tagName).toBe("DIV");
  });

  // Imagine `<li id="a" phx-remove="[]">` in `#left` is transferred to `#right`
  // in a single diff (deleted from stream `"0"`, inserted into stream `"1"`).
  // `#left` queues `a` in `pendingRemoves` before `#right` runs and reuses `a`.
  // Canceling the pending removal when `#right` reclaims `a` ensures `a` is not
  // deleted when removal transitions finish.
  test("a stream transfer survives completion of phx-remove transitions", () => {
    const finish: (() => void)[] = [];
    jest
      .spyOn(socket, "transitionRemoves")
      .mockImplementation((_nodes, _view, done) => {
        finish.push(done);
      });

    update({
      0: {
        k: { 0: { 0: "a" }, kc: 1 },
        stream: ["0", [["a", -1, null, false]], []],
        s: ['<li id="', '" phx-remove="[]">item</li>'],
      },
      1: {
        k: { kc: 0 },
        stream: ["1", [], []],
        s: ['<li id="', '" phx-remove="[]">item</li>'],
      },
      s: [
        '<ul id="left" phx-update="stream">',
        '</ul><ul id="right" phx-update="stream">',
        "</ul>",
      ],
    });

    update({
      0: { k: { kc: 0 }, stream: ["0", [], ["a"]] },
      1: {
        k: { 0: { 0: "a" }, kc: 1 },
        stream: ["1", [["a", -1, null, false]], []],
      },
    });
    finish.forEach((done) => done());

    expect(childIds("#left")).toEqual([]);
    expect(childIds("#right")).toEqual(["a"]);
  });

  // Imagine `<div id="chart" phx-update="ignore"><ul id="list" phx-update="stream">`.
  // Client code populates `#list` with `<li id="client">Chart</li>`.
  // A subsequent server insert into `#list` must leave the ignored subtree alone
  // (matching `main`), while explicit `stream_delete` still removes matching items.
  test("a stream insert leaves an existing phx-update=ignore subtree alone while deletes still apply", () => {
    update({
      0: {
        k: { 0: { 0: "existing" }, kc: 1 },
        stream: ["0", [["existing", -1, null, false]], []],
        s: ['<li id="', '">item</li>'],
      },
      s: [
        '<div id="chart" phx-update="ignore"><ul id="list" phx-update="stream">',
        "</ul></div>",
      ],
    });
    expect(childIds("#list")).toEqual(["existing"]);

    const clientLi = document.createElement("li");
    clientLi.id = "client";
    clientLi.textContent = "Chart";
    find("#list").appendChild(clientLi);

    update({
      0: {
        k: { 0: { 0: "server" }, kc: 1 },
        stream: ["0", [["server", -1, null, false]], []],
      },
    });
    expect(childIds("#list")).toEqual(["existing", "client"]);

    update({
      0: {
        k: { kc: 0 },
        stream: ["0", [], ["existing"]],
      },
    });
    expect(childIds("#list")).toEqual(["client"]);
  });

  // Imagine `<ul id="list" phx-update="stream">` contains `[a, b, c]` and is
  // locked while the server either resets it to `[b, c, a]` or deletes and
  // appends `a` (`[b, c, a]`). After unlocking, `#list` must replay the new order.
  test.each(["reset", "move"])(
    "a locked list replays a %s in the requested order on unlock",
    (op) => {
      update({
        0: {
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
          s: ['<li id="', '">item</li>'],
        },
        s: ['<ul id="list" phx-update="stream">', "</ul>"],
      });

      const [ref] = view.putRef(
        [{ el: find("#list"), lock: true, loading: true }],
        "event",
        "click",
      );

      if (op === "reset") {
        update({
          0: {
            k: { 0: { 0: "b" }, 1: { 0: "c" }, 2: { 0: "a" }, kc: 3 },
            stream: [
              "0",
              [
                ["a", -1, null, false],
                ["c", -1, null, false],
                ["b", -1, null, false],
              ],
              [],
              true,
            ],
          },
        });
      } else {
        update({
          0: {
            k: { 0: { 0: "a" }, kc: 1 },
            stream: ["0", [["a", -1, null, false]], ["a"]],
          },
        });
      }

      expect(childIds("#list")).toEqual(["a", "b", "c"]);
      view.undoRefs(ref, "event");
      expect(childIds("#list")).toEqual(["b", "c", "a"]);
    },
  );

  // B1:
  // Imagine `<ul id="list" phx-update="stream">` contains `[a, b, c, d, e]`,
  // each with `phx-remove="[]"`. Deleting `c` starts a fade transition on `c`
  // while keeping `c` in the DOM until the transition completes.
  // Because `applyStream` only moves newly inserted or explicitly repositioned
  // rows, `a` and `b` stay in front of `c` during the fade (never jumping `c`
  // to index 0), and client-inserted non-stream nodes between rows stay put.
  test("B1: deleting a row with phx-remove keeps the fading row in place", () => {
    const finish: (() => void)[] = [];
    jest
      .spyOn(socket, "transitionRemoves")
      .mockImplementation((_nodes, _view, done) => {
        finish.push(done);
      });

    update({
      0: {
        k: {
          0: { 0: "a" },
          1: { 0: "b" },
          2: { 0: "c" },
          3: { 0: "d" },
          4: { 0: "e" },
          kc: 5,
        },
        stream: [
          "0",
          [
            ["e", -1, null, false],
            ["d", -1, null, false],
            ["c", -1, null, false],
            ["b", -1, null, false],
            ["a", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '" phx-remove="[]">item</li>'],
      },
      s: ['<ul id="list" phx-update="stream">', "</ul>"],
    });

    update({ 0: { k: { kc: 0 }, stream: ["0", [], ["c"]] } });
    // During the fade, `c` must remain at its original index, not jump to 0.
    expect(childIds("#list")).toEqual(["a", "b", "c", "d", "e"]);

    finish.forEach((done) => done());
    expect(childIds("#list")).toEqual(["a", "b", "d", "e"]);
  });

  // B2:
  // Imagine a 20-row stream `[r0..r19]`. Moving the last row to the front via
  // `stream_delete(r19) |> stream_insert(r19, at: 0)` should move only `r19`
  // (1 DOM move), not all 19 rows in between.
  test("B2: moving the last row to the front performs 1 DOM move instead of N-1", () => {
    const k: Record<string, any> = { kc: 20 };
    const ins: any[] = [];
    for (let i = 0; i < 20; i++) {
      k[i] = { 0: `r${i}` };
      ins.push([`r${i}`, -1, null, false]);
    }
    ins.reverse();
    update({
      0: { k, stream: ["0", ins, []], s: ['<li id="', '">item</li>'] },
      s: ['<ul id="list" phx-update="stream">', "</ul>"],
    });

    const listEl = find("#list");
    const insertSpy = jest.spyOn(listEl, "insertBefore");
    update({
      0: {
        k: { 0: { 0: "r19" }, kc: 1 },
        stream: ["0", [["r19", 0, null, false]], ["r19"]],
      },
    });

    expect(insertSpy).toHaveBeenCalledTimes(1);
    expect(childIds("#list")[0]).toBe("r19");
    expect(childIds("#list")[1]).toBe("r0");
    expect(childIds("#list")).toHaveLength(20);
  });

  // Codex #1:
  // Imagine a direct stream child IS a LiveComponent (`<p id="i">`).
  // A component-only diff replaces its root tag with `<article id="i">`.
  // The replacement must inherit `data-phx-stream="0"` so a subsequent
  // `stream_delete` or `reset` still removes it.
  test("component-only root tag replacement preserves stream membership for later delete", () => {
    update({
      0: {
        k: { 0: { 0: 1 }, kc: 1 },
        stream: ["0", [["i", -1, null, false]], []],
        s: ["", ""],
      },
      c: { 1: { 0: "hello", r: 1, s: ['<p id="i">', "</p>"] } },
      s: ['<div id="list" phx-update="stream">', "</div>"],
    });
    expect(childIds("#list")).toEqual(["i"]);

    update({ c: { 1: { s: ['<article id="i">changed</article>'], r: 1 } } });
    expect(find("#i").tagName).toBe("ARTICLE");

    update({ 0: { k: { kc: 0 }, stream: ["0", [], ["i"]] } });
    expect(childIds("#list")).toEqual([]);
  });

  // Codex #4:
  // Imagine an empty outer stream appends row `i` (holding CID 1 with a nested
  // stream containing CID 2) and row `j` with `limit: -1` in a single diff.
  // Row `i` is evicted before reaching the DOM, leaving CID 2's inner stream
  // unconsumed. Both CID 1 AND CID 2 must be reported to `cids_will_destroy`.
  test("evicting a never-shown row with a nested stream reports nested CIDs too", () => {
    update({
      0: {
        k: { kc: 0 },
        stream: ["0", [], []],
        s: ['<li id="', '">', "</li>"],
      },
      s: ['<ul id="outer" phx-update="stream">', "</ul>"],
    });

    update({
      0: {
        k: { 0: { 0: "i", 1: 1 }, 1: { 0: "j", 1: "kept" }, kc: 2 },
        stream: [
          "0",
          [
            ["j", -1, -1, false],
            ["i", -1, null, false],
          ],
          [],
        ],
      },
      c: {
        1: {
          0: {
            k: { 0: { 0: 2 }, kc: 1 },
            stream: ["1-0", [["card", -1, null, false]], []],
            s: ["", ""],
          },
          r: 1,
          s: ['<div id="inner" phx-update="stream">', "</div>"],
        },
        2: { 0: "hi", r: 1, s: ['<p id="card">', "</p>"] },
      },
    });

    expect(childIds("#outer")).toEqual(["j"]);
    expect([...pushed.flat()].sort()).toEqual([1, 2]);
  });

  // Codex #7:
  // Imagine a stream row wraps two sibling nested LiveViews (`#c1`, `#c2`).
  // Deleting the row (directly or after `phx-remove`) must destroy BOTH nested
  // LiveViews instead of leaving orphaned views in the socket registry.
  test.each([false, true])(
    "deleting a stream wrapper destroys all nested child LiveViews (phx-remove=%s)",
    (withRemove) => {
      const finish: (() => void)[] = [];
      jest
        .spyOn(socket, "transitionRemoves")
        .mockImplementation((_nodes, _view, done) => {
          finish.push(done);
        });
      const attr = withRemove ? ' phx-remove="[]"' : "";
      update({
        0: {
          k: { 0: { 0: "row" }, kc: 1 },
          stream: ["0", [["row", -1, null, false]], []],
          s: [
            `<section id="`,
            `"${attr}><div id="c1" data-phx-session="s1" data-phx-parent-id="root" data-phx-root-id="root"></div><div id="c2" data-phx-session="s2" data-phx-parent-id="root" data-phx-root-id="root"></div></section>`,
          ],
        },
        s: ['<div id="list" phx-update="stream">', "</div>"],
      });
      const c1 = socket.getViewByEl(find("#c1"))!;
      const c2 = socket.getViewByEl(find("#c2"))!;
      expect(c1.isDestroyed()).toBe(false);
      expect(c2.isDestroyed()).toBe(false);

      update({ 0: { k: { kc: 0 }, stream: ["0", [], ["row"]] } });
      finish.forEach((done) => done());

      expect(c1.isDestroyed()).toBe(true);
      expect(c2.isDestroyed()).toBe(true);
    },
  );

  // Codex R2 #2:
  // Imagine one shared container `<div id="shared" phx-update="stream">` with
  // two stream comprehensions in template order `"0"` then `"1"`. Initially
  // `"1"` owns `<p id="i">` (alongside sibling `s`). In one diff, `"0"` inserts
  // `i` at `at: 0` while `"1"` deletes `i` (destination precedes source in
  // template order). Processing ref-scoped resets/deletes before inserts in
  // `simulateStream` keeps `i` at index 0 owned by `"0"`, so resetting `"0"`
  // later removes it while resetting `"1"` leaves it alone.
  test("destination-first cross-stream transfer in one shared container preserves and positions the row", () => {
    update({
      0: { k: { kc: 0 }, stream: ["0", [], []], s: ['<p id="', '">dest</p>'] },
      1: {
        k: { 0: { 0: "s" }, 1: { 0: "i" }, kc: 2 },
        stream: [
          "1",
          [
            ["i", -1, null, false],
            ["s", -1, null, false],
          ],
          [],
        ],
        s: ['<p id="', '">src</p>'],
      },
      s: ['<div id="shared" phx-update="stream">', "", "</div>"],
    });
    expect(childIds("#shared")).toEqual(["s", "i"]);

    update({
      0: {
        k: { 0: { 0: "i" }, kc: 1 },
        stream: ["0", [["i", 0, null, false]], []],
      },
      1: { k: { kc: 0 }, stream: ["1", [], ["i"]] },
    });
    expect(childIds("#shared")).toEqual(["i", "s"]);
    expect(find("#i").getAttribute("data-phx-stream")).toBe("0");

    // Resetting stream "1" must only remove "s", leaving "i" (owned by "0").
    update({ 1: { k: { kc: 0 }, stream: ["1", [], [], true] } });
    expect(childIds("#shared")).toEqual(["i"]);

    // Resetting stream "0" must now remove "i".
    update({ 0: { k: { kc: 0 }, stream: ["0", [], [], true] } });
    expect(childIds("#shared")).toEqual([]);
  });

  // Codex R2 #3:
  // Imagine an outer stream appends row `i` (wrapping CID 1 whose template
  // contains `<template data-phx-portal="#target">` wrapping CID 2) and row `j`
  // with `limit: -1` in one diff. Both CID 1 AND portal CID 2 must be reported
  // to `cids_will_destroy`.
  test("evicting a never-shown row with a portal template reports portal CIDs too", () => {
    update({
      0: {
        k: { kc: 0 },
        stream: ["0", [], []],
        s: ['<li id="', '">', "</li>"],
      },
      s: [
        '<div id="target"></div><ul id="outer" phx-update="stream">',
        "</ul>",
      ],
    });

    update({
      0: {
        k: { 0: { 0: "i", 1: 1 }, 1: { 0: "j", 1: "kept" }, kc: 2 },
        stream: [
          "0",
          [
            ["j", -1, -1, false],
            ["i", -1, null, false],
          ],
          [],
        ],
      },
      c: {
        1: {
          0: 2,
          r: 1,
          s: [
            '<div id="wrap"><template id="tmpl" data-phx-portal="#target"><div id="content">',
            "</div></template></div>",
          ],
        },
        2: { 0: "hi", r: 1, s: ['<p id="p2">', "</p>"] },
      },
    });

    expect(childIds("#outer")).toEqual(["j"]);
    expect([...pushed.flat()].sort()).toEqual([1, 2]);
  });

  // Claude R2-2:
  // Imagine a LiveComponent IS a direct stream row (`<p id="i" phx-remove="[]">`).
  // Diff 1 deletes `i` (starting its fade transition). Before the fade ends,
  // Diff 2 re-inserts unchanged CID 1 into the same or another stream.
  // Because `resetComponentRenders` clears change-tracking when the fade starts,
  // Diff 2 renders the full body (never an empty `data-phx-skip` shell) and
  // survives completion of the old fade without reporting CID 1 destroyed.
  test.each(["same", "other"])(
    "R2-2: re-inserting a fading LiveComponent row into %s list renders full content",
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
          '<div id="a" phx-update="stream">',
          '</div><div id="b" phx-update="stream">',
          "</div>",
        ],
      });

      update({ 0: { k: { kc: 0 }, stream: ["0", [], ["i"]] } });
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
      }
      finish.forEach((done) => done());

      const targetId = dest === "same" ? "#a" : "#b";
      expect(childIds(targetId)).toEqual(["i"]);
      expect(find("#i").textContent).toBe("hello");
      expect(find("#i").hasAttribute("data-phx-skip")).toBe(false);
      expect(pushed).toEqual([]);
    },
  );

  // Claude R2-4:
  // Imagine `[a, b, c, d, e]` with `phx-remove="[]"`. Resetting to `[a, c, e]`
  // starts fades on `b` and `d`. Skipping fading siblings when checking
  // whether `a, c, e` are already in place keeps `[a, b, c, d, e]` in place
  // during the fade with zero DOM moves.
  test("R2-4: resetting a stream with phx-remove keeps fading rows in place", () => {
    const finish: (() => void)[] = [];
    jest
      .spyOn(socket, "transitionRemoves")
      .mockImplementation((_nodes, _view, done) => {
        finish.push(done);
      });

    update({
      0: {
        k: {
          0: { 0: "a" },
          1: { 0: "b" },
          2: { 0: "c" },
          3: { 0: "d" },
          4: { 0: "e" },
          kc: 5,
        },
        stream: [
          "0",
          [
            ["e", -1, null, false],
            ["d", -1, null, false],
            ["c", -1, null, false],
            ["b", -1, null, false],
            ["a", -1, null, false],
          ],
          [],
        ],
        s: ['<li id="', '" phx-remove="[]">item</li>'],
      },
      s: ['<ul id="list" phx-update="stream">', "</ul>"],
    });

    const insertSpy = jest.spyOn(find("#list"), "insertBefore");
    update({
      0: {
        k: { 0: { 0: "a" }, 1: { 0: "c" }, 2: { 0: "e" }, kc: 3 },
        stream: [
          "0",
          [
            ["e", -1, null, false],
            ["c", -1, null, false],
            ["a", -1, null, false],
          ],
          [],
          true,
        ],
      },
    });
    expect(insertSpy).not.toHaveBeenCalled();
    expect(childIds("#list")).toEqual(["a", "b", "c", "d", "e"]);

    finish.forEach((done) => done());
    expect(childIds("#list")).toEqual(["a", "c", "e"]);
  });

  // Codex R4 #1:
  // Imagine an empty `<section id="to">` locked by an in-flight event.
  //   1. Diff 1 renders a brand-new `<ul id="comments" phx-update="stream">`
  //      with initial rows `[a, b]` inside `#to`.
  //   2. Diff 2 deletes `a` while `#to` is still locked.
  //   3. When `#to` unlocks, `#comments` must appear with `[b]` (or `[a, b]`
  //      without Diff 2) — not empty — and a streamed LiveComponent inside it
  //      must mount its hook only on unlock without any premature
  //      `cids_will_destroy` report.
  test("Codex R4 #1: new stream container rendered inside a locked ancestor receives initial rows and later deletes", () => {
    update({
      0: "",
      s: ['<section id="to">', "</section>"],
    });
    const [ref] = view.putRef(
      [{ el: find("#to"), lock: true, loading: true }],
      "event",
      "click",
    );

    update({
      0: {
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
          s: ['<li id="', '">item</li>'],
        },
        s: ['<ul id="comments" phx-update="stream">', "</ul>"],
      },
    });
    expect(document.getElementById("comments")).toBeNull();

    // A later delete while still locked must also target the deferred clone.
    update({
      0: {
        0: {
          k: { kc: 0 },
          stream: ["0", [], ["a"]],
        },
      },
    });
    expect(document.getElementById("comments")).toBeNull();

    view.undoRefs(ref, "event");
    expect(childIds("#comments")).toEqual(["b"]);
  });

  test("Codex R4 #1: new stream container with LiveComponent behind a lock does not prematurely destroy or mount it", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          events.push("mount");
        },
        destroyed() {
          events.push("destroy");
        },
      },
    };
    update({
      0: "",
      s: ['<section id="to">', "</section>"],
    });
    const [ref] = view.putRef(
      [{ el: find("#to"), lock: true, loading: true }],
      "event",
      "click",
    );

    update({
      0: {
        0: {
          k: { 0: { 0: 1 }, kc: 1 },
          stream: ["0", [["card", -1, null, false]], []],
          s: ["", ""],
        },
        s: ['<div id="comments" phx-update="stream">', "</div>"],
      },
      c: {
        1: {
          0: "details",
          r: 1,
          s: ['<p id="card" phx-hook="Card">', "</p>"],
        },
      },
    });
    expect(pushed).toEqual([]);
    expect(events).toEqual([]);
    expect(document.getElementById("card")).toBeNull();

    view.undoRefs(ref, "event");
    expect(childIds("#comments")).toEqual(["card"]);
    expect(events).toEqual(["mount"]);
    expect(pushed).toEqual([]);
  });

  // Imagine a brand-new `<template data-phx-portal="#target">` containing a
  // stream with a hooked LiveComponent rendered inside a locked `<section id="to">`.
  // The template must stay deferred until `#to` unlocks, receive its initial
  // stream rows (and any later delete/reset while still locked), and mount its
  // hook once on unlock without reporting the component destroyed.
  test("new portal containing a stream behind a lock preserves rows and mounts once on unlock", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          events.push("mount");
        },
        destroyed() {
          events.push("destroy");
        },
      },
    };
    update({
      0: "",
      s: ['<div id="target"></div><section id="to">', "</section>"],
    });
    const [ref] = view.putRef(
      [{ el: find("#to"), lock: true, loading: true }],
      "event",
      "click",
    );

    update({
      0: {
        0: {
          0: {
            k: { 0: { 0: 1 }, kc: 1 },
            stream: ["0", [["card", -1, null, false]], []],
            s: ["", ""],
          },
          s: ['<div id="comments" phx-update="stream">', "</div>"],
        },
        r: 1,
        s: [
          '<template id="row" data-phx-portal="#target"><div id="wrap">',
          "</div></template>",
        ],
      },
      c: {
        1: {
          0: "details",
          r: 1,
          s: ['<p id="card" phx-hook="Card">', "</p>"],
        },
      },
    });
    expect(document.getElementById("wrap")).toBeNull();
    expect(document.getElementById("card")).toBeNull();
    expect(events).toEqual([]);
    expect(pushed).toEqual([]);

    view.undoRefs(ref, "event");
    expect(childIds("#comments")).toEqual(["card"]);
    expect(events).toEqual(["mount"]);
    expect(pushed).toEqual([]);
  });

  // Imagine a stream row with `phx-remove` dispatching a JS event to `#sink`
  // that is inserted and deleted entirely inside a locked ancestor before unlock.
  // Because the row never mounted on the live page, deleting it must not
  // execute its `phx-remove` command.
  test("deleting a never-visible stream row behind a lock does not run phx-remove", () => {
    const events: string[] = [];
    update({
      0: "",
      s: ['<aside id="sink"></aside><section id="from">', "</section>"],
    });
    find("#sink").addEventListener("gone", () => events.push("gone"));
    const [ref] = view.putRef(
      [{ el: find("#from"), lock: true, loading: true }],
      "event",
      "click",
    );

    const cmd = `phx-remove='[["dispatch",{"event":"gone","to":"#sink"}]]'`;
    update({
      0: {
        0: {
          k: { 0: { 0: "card" }, kc: 1 },
          stream: ["0", [["card", -1, null, false]], []],
          s: [`<p id="`, `" ${cmd}>details</p>`],
        },
        s: ['<div id="comments" phx-update="stream">', "</div>"],
      },
    });
    update({
      0: {
        0: {
          k: { kc: 0 },
          stream: ["0", [], ["card"]],
        },
      },
    });
    expect(events).toEqual([]);

    view.undoRefs(ref, "event");
    expect(events).toEqual([]);
    expect(document.getElementById("card")).toBeNull();
  });

  // Imagine a hooked LiveComponent row first inserted into a locked stream
  // container (never mounted on the live page), then moved in the next diff to
  // an unlocked stream container in either template order. Moving it onto the
  // live page must mount its hook once.
  test.each(["source-first", "dest-first"])(
    "moving a never-mounted component row out of a locked stream mounts its hook (%s)",
    (order) => {
      const events: string[] = [];
      (socket as any).hooks = {
        Card: {
          mounted() {
            events.push("mount");
          },
          destroyed() {
            events.push("destroy");
          },
        },
      };
      const stream = (ids: string[], ref: string, deletes: string[] = []) => ({
        k: { ...ids.map(() => ({ 0: 1 })), kc: ids.length },
        stream: [ref, ids.map((id) => [id, -1, null, false]), deletes],
      });
      const a = order === "source-first" ? 0 : 1;
      const b = 1 - a;
      const list = '<div id="to" phx-update="stream">';
      const section = '<section id="from">';
      update({
        [a]: "",
        [b]: { ...stream([], "1"), s: ["", ""] },
        s:
          a === 0
            ? [section, `</section>${list}`, "</div>"]
            : [list, `</div>${section}`, "</section>"],
      });

      const [ref] = view.putRef(
        [{ el: find("#from"), lock: true, loading: true }],
        "event",
        "click",
      );
      update({
        [a]: {
          0: { ...stream(["card"], "0"), s: ["", ""] },
          s: ['<div id="comments" phx-update="stream">', "</div>"],
        },
        c: {
          1: {
            0: "details",
            r: 1,
            s: ['<p id="card" phx-hook="Card">', "</p>"],
          },
        },
      });
      expect(events).toEqual([]);

      update({
        [a]: { 0: stream([], "0", ["card"]) },
        [b]: stream(["card"], "1"),
      });
      view.undoRefs(ref, "event");

      expect(childIds("#to")).toEqual(["card"]);
      expect(find("#card").textContent).toBe("details");
      expect(view.getHook(find("#card"))).toBeTruthy();
      expect(events).toEqual(["mount"]);
      expect(pushed).toEqual([]);
    },
  );

  // Imagine the following DOM and sequence of events:
  //   1. `<div id="box">` holds `<span id="txt">t0</span>` and an existing
  //      `<template id="tp" data-phx-portal="#target">` whose teleported stream
  //      `<ul id="s" phx-update="stream">` contains `[a, b]`.
  //   2. `#box` is locked, then any diff reaches `#box` (a text update, stream
  //      insert, delete, or item update).
  //   3. `#box` unlocks. Teleported content keeps its rows on the live page,
  //      so unlock replay must not treat the template's empty stream container
  //      as the complete list and wipe the teleported rows.
  test.each(["text", "insert", "delete", "update"] as const)(
    "unlocking a locked element preserves stream rows of an existing portal inside it (%s)",
    (kind) => {
      const streamOp = (rows: [string, string][], deletes: string[] = []) => ({
        k: {
          ...Object.fromEntries(
            rows.map(([id, text], i) => [i, { 0: id, 1: text }]),
          ),
          kc: rows.length,
        },
        stream: ["0", rows.map(([id]) => [id, -1, null, false]), deletes],
      });
      update({
        0: "t0",
        1: {
          ...streamOp([
            ["a", "a0"],
            ["b", "b0"],
          ]),
          s: ['<li id="', '">', "</li>"],
        },
        s: [
          '<div id="target"></div><div id="box"><span id="txt">',
          '</span><template id="tp" data-phx-portal="#target"><div id="wrap"><ul id="s" phx-update="stream">',
          "</ul></div></template></div>",
        ],
      });
      expect(childIds("#s")).toEqual(["a", "b"]);

      const [ref] = view.putRef(
        [{ el: find("#box"), lock: true, loading: true }],
        "event",
        "click",
      );
      if (kind === "text") update({ 0: "t1" });
      if (kind === "insert") update({ 1: streamOp([["c", "c0"]]) });
      if (kind === "delete") update({ 1: streamOp([], ["a"]) });
      if (kind === "update") update({ 1: streamOp([["a", "a1"]]) });

      view.undoRefs(ref, "event");
      expect(childIds("#s")).toEqual(
        kind === "insert"
          ? ["a", "b", "c"]
          : kind === "delete"
            ? ["b"]
            : ["a", "b"],
      );
      if (kind === "update") expect(find("#a").textContent).toBe("a1");
    },
  );

  // Imagine a portal containing a stream created inside a locked `<section id="to">`
  // receiving multiple stream diffs (insert `c`, then delete `a`) before unlock.
  // Updating the disconnected `<template>` must preserve rows already applied to
  // its deferred stream container so `[b, c]` appear on unlock.
  test("new portal behind a lock preserves stream rows across multiple diffs before unlock", () => {
    const streamOp = (ids: string[], deletes: string[] = []) => ({
      k: {
        ...Object.fromEntries(ids.map((id, i) => [i, { 0: id }])),
        kc: ids.length,
      },
      stream: ["0", ids.map((id) => [id, -1, null, false]), deletes],
    });
    update({
      0: "",
      s: ['<div id="target"></div><section id="to">', "</section>"],
    });
    const [ref] = view.putRef(
      [{ el: find("#to"), lock: true, loading: true }],
      "event",
      "click",
    );

    update({
      0: {
        0: { ...streamOp(["a", "b"]), s: ['<li id="', '">item</li>'] },
        s: [
          '<template id="tp" data-phx-portal="#target"><div id="wrap"><ul id="s" phx-update="stream">',
          "</ul></div></template>",
        ],
      },
    });
    update({ 0: { 0: streamOp(["c"]) } });
    update({ 0: { 0: streamOp([], ["a"]) } });
    expect(document.getElementById("wrap")).toBeNull();

    view.undoRefs(ref, "event");
    expect(childIds("#s")).toEqual(["b", "c"]);
  });

  // Imagine a portal containing a streamed LiveComponent created inside a locked
  // `<section id="from">`, then cleared entirely before `#from` unlocks.
  // No hook callbacks may fire (it never mounted), and CID 1 must be reported
  // to `cids_will_destroy` so the server can free it.
  test("removing a newly deferred portal behind a lock reports its streamed LiveComponent", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          events.push("mount");
        },
        destroyed() {
          events.push("destroy");
        },
      },
    };
    update({
      0: "",
      s: ['<div id="target"></div><section id="from">', "</section>"],
    });
    const [ref] = view.putRef(
      [{ el: find("#from"), lock: true, loading: true }],
      "event",
      "click",
    );

    update({
      0: {
        0: {
          0: {
            k: { 0: { 0: 1 }, kc: 1 },
            stream: ["0", [["card", -1, null, false]], []],
            s: ["", ""],
          },
          s: ['<div id="comments" phx-update="stream">', "</div>"],
        },
        s: [
          '<template id="row" data-phx-portal="#target"><div id="wrap">',
          "</div></template>",
        ],
      },
      c: {
        1: { 0: "details", r: 1, s: ['<p id="card" phx-hook="Card">', "</p>"] },
      },
    });
    update({ 0: "" });
    view.undoRefs(ref, "event");

    expect(events).toEqual([]);
    expect(pushed.flat()).toContain(1);
    expect(document.getElementById("wrap")).toBeNull();
  });

  // Imagine a hooked LiveComponent nested inside a stream row (`<div id="outer">`)
  // first inserted into a locked stream, then transferred inside a new row
  // (`<div id="wrap">`) in an unlocked stream. Because the component never mounted
  // while locked, transferring it to the live page must fire `mounted()` once.
  test("moving a never-mounted nested component out of a locked stream mounts its hook", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          events.push("mount");
        },
        destroyed() {
          events.push("destroy");
        },
      },
    };
    update({
      0: {
        k: { kc: 0 },
        stream: ["0", [], []],
        s: ['<div id="', '">', "</div>"],
      },
      1: {
        k: { kc: 0 },
        stream: ["1", [], []],
        s: ['<div id="', '">', "</div>"],
      },
      s: [
        '<div id="from" phx-update="stream">',
        '</div><div id="to" phx-update="stream">',
        "</div>",
      ],
    });
    const [ref] = view.putRef(
      [{ el: find("#from"), lock: true, loading: true }],
      "event",
      "click",
    );
    update({
      0: {
        k: { 0: { 0: "outer", 1: 1 }, kc: 1 },
        stream: ["0", [["outer", -1, null, false]], []],
      },
      c: {
        1: { 0: "details", r: 1, s: ['<p id="card" phx-hook="Card">', "</p>"] },
      },
    });
    expect(events).toEqual([]);

    update({
      0: { k: { kc: 0 }, stream: ["0", [], ["outer"]] },
      1: {
        k: { 0: { 0: "wrap", 1: 1 }, kc: 1 },
        stream: ["1", [["wrap", -1, null, false]], []],
      },
    });
    view.undoRefs(ref, "event");

    expect(childIds("#to")).toEqual(["wrap"]);
    expect(find("#card").textContent).toBe("details");
    expect(view.getHook(find("#card"))).toBeTruthy();
    expect(events).toEqual(["mount"]);
    expect(pushed).toEqual([]);
  });

  // Imagine a `<template data-phx-portal="#target">` containing a joined nested
  // LiveView `#child`. Directly removing the `<template>` must destroy `#child`
  // so re-inserting `#child` in a later diff joins a fresh child LiveView.
  test("direct portal template removal destroys a joined nested LiveView", () => {
    const portal =
      '<template id="tp" data-phx-portal="#target"><div id="wrap"><div id="child" data-phx-session="s1" data-phx-parent-id="root" data-phx-root-id="root"></div></div></template>';
    update({
      0: portal,
      s: ['<div id="target"></div><section id="from">', "</section>"],
    });
    const child: any = socket.getViewByEl(find("#child"));
    stubChannel(child);
    child.onJoin({
      rendered: { 0: "one", s: ["<b>", "</b>"] },
      liveview_version: socket.version(),
    });
    child.isConnected = () => true;

    update({ 0: "" });
    expect(child.isDestroyed()).toBe(true);
    expect(document.getElementById("wrap")).toBeNull();

    update({ 0: portal });
    const nextChild: any = socket.getViewByEl(find("#child"));
    expect(nextChild).not.toBe(child);
    expect(nextChild.el).toBe(find("#child"));
  });

  // Imagine a `<div id="host" phx-remove=...>` wrapping a `<template data-phx-portal="#target">`.
  // When `#host` is removed, its transition completes asynchronously; once `#host`
  // leaves the DOM, the teleported portal content must be swept and its hook destroyed.
  test("finishing a phx-remove transition on a portal host removes teleported content", () => {
    let finishTransition: (() => void) | null = null;
    (socket as any).transitionRemoves = (
      _els: any,
      _v: any,
      cb: () => void,
    ) => {
      finishTransition = cb;
    };
    const events: string[] = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          events.push("mount");
        },
        destroyed() {
          events.push("destroy");
        },
      },
    };
    update({
      0: '<div id="host" phx-remove=\'[["hide",{}]]\'><template id="tp" data-phx-portal="#target"><div id="wrap"><p id="card" phx-hook="Card">hi</p></div></template></div>',
      s: ['<div id="target"></div><section id="from">', "</section>"],
    });
    expect(document.getElementById("wrap")).not.toBeNull();

    update({ 0: "" });
    expect(finishTransition).not.toBeNull();
    finishTransition!();

    expect(document.getElementById("wrap")).toBeNull();
    expect(events).toEqual(["mount", "destroy"]);
  });

  // Imagine a portal containing a hooked LiveComponent created behind a lock
  // on `#from`, followed by a second diff before unlock that updates sibling
  // text inside the same portal template (sending the unchanged component as a
  // `data-phx-skip` placeholder). Unlocking must show the full component with
  // its hook mounted once, not an empty skip shell.
  test("second diff on a deferred portal preserves unchanged data-phx-skip components", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          events.push("mount");
        },
        destroyed() {
          events.push("destroy");
        },
      },
    };
    update({
      0: "",
      s: ['<div id="target"></div><section id="from">', "</section>"],
    });
    const [ref] = view.putRef(
      [{ el: find("#from"), lock: true, loading: true }],
      "event",
      "click",
    );

    update({
      0: {
        0: 1,
        1: "t0",
        s: [
          '<template id="tp" data-phx-portal="#target"><div id="wrap">',
          '<span id="txt">',
          "</span></div></template>",
        ],
      },
      c: {
        1: { 0: "details", r: 1, s: ['<p id="card" phx-hook="Card">', "</p>"] },
      },
    });
    update({ 0: { 1: "t1" } });
    expect(events).toEqual([]);
    expect(pushed).toEqual([]);

    view.undoRefs(ref, "event");
    expect(find("#card").textContent).toBe("details");
    expect(find("#card").hasAttribute("data-phx-skip")).toBe(false);
    expect(find("#txt").textContent).toBe("t1");
    expect(events).toEqual(["mount"]);
    expect(pushed).toEqual([]);
  });

  // Imagine a portal containing a hooked LiveComponent created behind a lock
  // on `#from`, followed by a second diff that empties the wrapper while
  // keeping the `<template>` itself in place. No hook callbacks may fire, and
  // CID 1 must still be reported via `cids_will_destroy`.
  test("removing a LiveComponent inside a surviving deferred portal reports its CID", () => {
    const events: string[] = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          events.push("mount");
        },
        destroyed() {
          events.push("destroy");
        },
      },
    };
    update({
      0: "",
      s: ['<div id="target"></div><section id="from">', "</section>"],
    });
    const [ref] = view.putRef(
      [{ el: find("#from"), lock: true, loading: true }],
      "event",
      "click",
    );

    update({
      0: {
        0: 1,
        s: [
          '<template id="tp" data-phx-portal="#target"><div id="wrap">',
          "</div></template>",
        ],
      },
      c: {
        1: { 0: "details", r: 1, s: ['<p id="card" phx-hook="Card">', "</p>"] },
      },
    });
    update({ 0: { 0: "" } });
    view.undoRefs(ref, "event");

    expect(events).toEqual([]);
    expect(pushed.flat()).toContain(1);
    expect(document.getElementById("card")).toBeNull();
  });

  // Imagine a nested deferred portal (outer `<template>` containing an inner
  // `<template>` with a stream) created behind a lock on `#from`, receiving an
  // append in a second diff before unlock. Both rows must appear on unlock.
  test("nested deferred portal preserves stream rows across multiple diffs before unlock", () => {
    const streamOp = (ids: string[]) => ({
      k: {
        ...Object.fromEntries(ids.map((id, i) => [i, { 0: id }])),
        kc: ids.length,
      },
      stream: ["0", ids.map((id) => [id, -1, null, false]), []],
    });
    update({
      0: "",
      s: [
        '<div id="t1"></div><div id="t2"></div><section id="from">',
        "</section>",
      ],
    });
    const [ref] = view.putRef(
      [{ el: find("#from"), lock: true, loading: true }],
      "event",
      "click",
    );

    update({
      0: {
        0: {
          0: { ...streamOp(["a"]), s: ['<li id="', '">item</li>'] },
          s: [
            '<template id="inner" data-phx-portal="#t2"><div id="w2"><ul id="s" phx-update="stream">',
            "</ul></div></template>",
          ],
        },
        s: [
          '<template id="outer" data-phx-portal="#t1"><div id="w1">',
          "</div></template>",
        ],
      },
    });
    update({ 0: { 0: { 0: streamOp(["b"]) } } });
    view.undoRefs(ref, "event");

    expect(childIds("#s")).toEqual(["a", "b"]);
  });
});
