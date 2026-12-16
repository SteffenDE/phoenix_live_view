import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("applied roots", () => {
  let socket: LiveSocket;
  let root: HTMLElement;
  let view: any;

  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
    root = rootContainer("");
    root.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(root, socket);
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  const name = (text: string, attrs: string) => ({
    0: text,
    s: [`<span ${attrs}>`, "</span>"],
    r: 1,
  });
  const item = (id: string, text: string, updateOnly = false) => ({
    k: { 0: { 0: id, 1: name(text, `id="${id}-name"`) }, kc: 1 },
    stream: ["items", [[id, -1, null, updateOnly]], []],
  });
  const list = (diff: object) => ({
    0: { ...diff, s: ['<li id="', '">', "</li>"] },
    s: ['<ul id="items" phx-update="stream">', "</ul>"],
  });
  test.each<[string, object, (i: number) => object, string]>([
    [
      "an element with an ID gets new statics",
      { 0: "", s: ["", ""] },
      (i) => ({ 0: name(String(i), `id="name" class="v${i % 2}"`) }),
      "2",
    ],
    [
      "a stream item is updated",
      list(item("a", "0")),
      (i) => ({ 0: item("a", String(i)) }),
      "2",
    ],
    [
      "an entry of a comprehension gets new statics",
      {
        0: {
          k: { 0: { 0: name("0", 'id="name"') }, kc: 1 },
          s: ["<p>", "</p>"],
        },
        s: ["<div>", "</div>"],
      },
      (i) => ({ 0: { k: { 0: { 0: name(String(i), 'id="name"') }, kc: 1 } } }),
      "2",
    ],
    [
      "a stream item with update_only is not on the page",
      list(item("a", "0")),
      (i) => ({ 0: item("b", String(i), true) }),
      "0",
    ],
    [
      "content in phx-update=ignore gets new statics",
      {
        0: name("0", 'class="v0"'),
        s: ['<div id="ignored" phx-update="ignore">', "</div>"],
      },
      (i) => ({ 0: name(String(i), `class="v${i % 2}"`) }),
      "0",
    ],
  ])("release emitted roots when %s", (_name, initial, update, expected) => {
    view.update(initial, []);
    view.update(update(1), []);
    view.update(update(2), []);
    expect(root.textContent).toBe(expected);
    expect(view.rendered.emitted).toHaveLength(0);
    expect(view.rendered.streams.size).toBe(0);
  });

  test("reinsert a removed component with an unchanged nested function component", () => {
    view.update(
      {
        0: 1,
        s: ["", ""],
        c: {
          1: {
            0: name("hello", 'id="inside"'),
            s: ['<div id="component">', "</div>"],
            r: 1,
          },
        },
      },
      [],
    );
    const inside = root.querySelector("#inside")!;
    const magicId = inside.getAttribute("data-phx-id");
    expect(magicId).toBeTruthy();
    view.update({ 0: "" }, []);
    expect(root.querySelector("#inside")).toBeNull();
    view.update({ 0: 1 }, []);
    expect(root.querySelector("#inside")?.getAttribute("data-phx-id")).toBe(
      magicId,
    );
    expect(root.querySelector("#inside")?.textContent).toBe("hello");
  });

  describe.each([true, false])("LiveView list first=%s", (first) => {
    const list = (hasCard: boolean) => ({
      s: ['<section id="list">', "</section>"],
      0: hasCard ? 2 : "",
      r: 1,
    });
    const updateList = (hasCard: boolean) =>
      view.update({ [first ? 0 : 1]: list(hasCard) }, []);
    const updateColumn = (hasCard: boolean) =>
      view.update({ c: { 1: { 0: hasCard ? 2 : "" } } }, []);

    beforeEach(() => {
      view.update(
        {
          [first ? 0 : 1]: list(true),
          [first ? 1 : 0]: 1,
          2: "0",
          s: ["", "", "<p>", "</p>"],
          c: {
            1: { 0: "", s: ['<section id="column">', "</section>"], r: 1 },
            2: name("card", 'id="card"'),
          },
        },
        [],
      );
    });

    test("move between a LiveView and a component across intervening updates", () => {
      const card = root.querySelector("#card");
      const push = jest.spyOn(view, "pushWithReply");
      updateColumn(true);
      view.update({ 2: "1" }, []);
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(root.querySelector("#column #card")).toBe(card);
      updateList(false);
      expect(root.querySelector("#column #card")).toBe(card);

      updateList(true);
      updateColumn(true);
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(root.querySelector("#list #card")).toBe(card);
      updateColumn(false);
      view.update({ c: { 2: { 0: "edited" } } }, []);
      expect(root.querySelector("#list #card")?.textContent).toBe("edited");
      expect(push).not.toHaveBeenCalledWith(
        null,
        "cids_will_destroy",
        expect.anything(),
      );
    });

    test("a component can return a card to the unchanged LiveView list", () => {
      const card = root.querySelector("#card");
      updateColumn(true);
      expect(root.querySelector("#column #card")).toBe(card);
      updateColumn(false);
      expect(root.querySelector("#list #card")).toBe(card);
    });
  });

  // The rendered tree doesn't contain stream items that are on the page, so it
  // can't tell if a column in one of them still exists.
  describe("a card moves and a column is in a stream item", () => {
    const toRow = { c: { 1: { 0: 9 } } };
    const toColumn = { c: { 2: { 0: 9 } } };
    const toNested = { c: { 3: { 0: 9 } } };
    const toList = { 0: 9 };
    const tick = { 1: "1" };
    const rows = (deletes: string[], ...rest: boolean[]) => ({
      2: { k: { kc: 0 }, stream: ["rows", [], deletes, ...rest] },
    });
    const limit = {
      2: {
        k: { 0: { 0: "other", 1: "" }, kc: 1 },
        stream: ["rows", [["other", -1, -1, false]], []],
      },
    };

    test.each<[string, string, object[], string]>([
      ["the view updates", "list", [toRow, tick, { 0: "" }], "row"],
      ["the view cancels", "row", [toList, tick, { 0: "" }], "row"],
      [
        "another column removes the card",
        "column",
        [toRow, tick, { c: { 2: { 0: "" } } }],
        "row",
      ],
      [
        "the item cancels",
        "list",
        [toRow, tick, { c: { 1: { 0: "" } } }],
        "list",
      ],
      [
        "the item is deleted",
        "list",
        [toRow, tick, rows(["row-item"])],
        "list",
      ],
      ["the items are reset", "list", [toRow, tick, rows([], true)], "list"],
      ["a limit removes the item", "list", [toRow, limit], "list"],
      [
        "the item is deleted, from another column",
        "column",
        [toRow, rows(["row-item"])],
        "column",
      ],
      // the same, without a stream
      [
        "a component removes the nested column",
        "list",
        [toNested, { c: { 4: { 0: "" } } }],
        "list",
      ],
      [
        "a component removes the nested column, from another column",
        "column",
        [toNested, tick, { c: { 4: { 0: "" } } }],
        "column",
      ],
      [
        "the view removes the new column",
        "row",
        [toColumn, tick, { 3: "" }],
        "row",
      ],
    ])("%s", (_name, from, diffs, to) => {
      const column = (id: string) => ({
        0: from === id ? 9 : "",
        s: [`<div id="${id}">`, "</div>"],
        r: 1,
      });
      view.update(
        {
          0: from === "list" ? 9 : "",
          1: "0",
          2: {
            k: { 0: { 0: "row-item", 1: 1 }, kc: 1 },
            s: ['<li id="', '">', "</li>"],
            stream: ["rows", [["row-item", -1, null, false]], []],
          },
          3: 2,
          4: 4,
          s: [
            '<div id="list">',
            "</div><p>",
            '</p><ul id="rows" phx-update="stream">',
            "</ul>",
            "",
            "",
          ],
          c: {
            1: column("row"),
            2: column("column"),
            3: column("nested"),
            4: { 0: 3, s: ["<main>", "</main>"], r: 1 },
            9: name("card", 'id="card"'),
          },
        },
        [],
      );
      const reported: number[] = [];
      jest
        .spyOn(view, "pushWithReply")
        .mockImplementation((_ref, _event, payload: any) => {
          reported.push(...payload.cids);
          return new Promise(() => {});
        });
      // The messages reuse the diffs above, and the client modifies them.
      const update = (diff: object) =>
        view.update(JSON.parse(JSON.stringify(diff)), []);
      diffs.forEach(update);
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(root.querySelector(`#${to} > #card`)).not.toBeNull();
      expect(reported).not.toContain(9);
      update({ c: { 9: { 0: "edited" } } });
      expect(root.querySelector("#card")!.textContent).toBe("edited");
    });
  });

  // Stream items and typed text only exist in the DOM. A card must keep its
  // element, unless no parent lists it for a moment.
  describe("a card with a stream", () => {
    const deleteRow = {
      4: { k: { kc: 0 }, stream: ["rows", [], ["row-item"]] },
    };
    const move = (cid: number, hasCard = true) => ({
      c: { [cid]: { 0: hasCard ? 9 : "" } },
    });
    let card: Element;
    let calls: string[];
    let reported: number[];

    const update = (diff: object) =>
      view.update(JSON.parse(JSON.stringify(diff)), []);
    const input = (id: string) =>
      root.querySelector<HTMLInputElement>(`#${id}`)!;
    const start = (from: string) => {
      calls = [];
      reported = [];
      const log = (event: string) => () => calls.push(event);
      (socket as any).hooks = {
        Hook: { mounted: log("mounted"), destroyed: log("destroyed") },
      };
      const column = (id: string) => ({
        0: from === id ? 9 : "",
        s: [`<div id="${id}">`, "</div>"],
        r: 1,
      });
      const items = (id: string, entries: object[], ids: string[]) => ({
        k: { ...entries, kc: entries.length },
        s: ['<li id="', '">', "</li>"],
        stream: [id, ids.map((id) => [id, -1, null, false]).reverse(), []],
      });
      update({
        0: from === "list" ? 9 : "",
        1: 5,
        2: 2,
        3: 4,
        4: items("rows", [{ 0: "row-item", 1: 1 }], ["row-item"]),
        s: [
          '<input id="draft"><div id="list">',
          "</div>",
          "",
          "",
          '<ul id="rows" phx-update="stream">',
          "</ul>",
        ],
        c: {
          1: column("row"),
          2: column("column"),
          3: column("nested"),
          4: { 0: 3, s: ["<main>", "</main>"], r: 1 },
          5: column("origin"),
          9: {
            0: items(
              "9-0",
              [
                { 0: "a", 1: "a" },
                { 0: "b", 1: 10 },
              ],
              ["a", "b"],
            ),
            s: [
              '<div id="card" phx-hook="Hook"><input id="text"><ul id="comments" phx-update="stream">',
              "</ul></div>",
            ],
            r: 1,
          },
          10: name("b", ""),
        },
      });
      card = root.querySelector("#card")!;
      calls.length = 0;
      input("text").value = "typed";
      jest
        .spyOn(view, "pushWithReply")
        .mockImplementation((_ref, _event, payload: any) => {
          reported.push(...payload.cids);
          return new Promise(() => {});
        });
    };
    const expectKept = (parent: string) => {
      expect(root.querySelector(`#${parent} > #card`)).toBe(card);
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(root.querySelector("#comments")!.textContent).toBe("ab");
      expect(input("text").value).toBe("typed");
      expect(calls).toEqual([]);
      expect(reported).not.toContain(9);
      expect(reported).not.toContain(10);
      expect(view.parked.children).toHaveLength(0);
    };

    describe.each(["origin", "list"])("returns to the %s", (from) => {
      test.each<[string, number, object]>([
        ["new column removes it", 2, move(2, false)],
        ["view removes the new column", 2, { 2: "" }],
        ["stream item with the new column is deleted", 1, deleteRow],
        ["component removes the new column", 3, { c: { 4: { 0: "" } } }],
      ])("if the %s", (_name, to, remove) => {
        start(from);
        update(move(to));
        update(remove);
        expectKept(from);
      });
    });

    test("several cards return to different parents at once", () => {
      const columns = ["a", "b", "new"];
      update({
        0: 1,
        1: 2,
        2: 3,
        s: ["", "", "", ""],
        c: {
          ...Object.fromEntries(
            columns.map((id, i) => [
              i + 1,
              {
                0: {
                  k: i < 2 ? { 0: { 0: i + 11 }, kc: 1 } : { kc: 0 },
                  s: ["", ""],
                },
                s: [`<div id="${id}">`, "</div>"],
                r: 1,
              },
            ]),
          ),
          11: name("11", 'id="card-11"'),
          12: name("12", 'id="card-12"'),
        },
      });
      const cards = ["#card-11", "#card-12"].map((id) =>
        root.querySelector(id),
      );
      update({ c: { 3: { 0: { k: { 0: { 0: 11 }, 1: { 0: 12 }, kc: 2 } } } } });
      expect(root.querySelector("#new")!.children).toHaveLength(2);
      update({ 2: "" });
      expect(root.querySelector("#a > #card-11")).toBe(cards[0]);
      expect(root.querySelector("#b > #card-12")).toBe(cards[1]);
    });

    // A full patch removes both cards from the new column. It does not reach the
    // column in the stream item, which gets one of them back.
    test.each([
      [9, 11],
      [11, 9],
    ])("cards %i and %i return to the view and to a stream item", (...cids) => {
      start("row");
      update({
        0: { 0: 11, s: ["", ""] },
        c: { 11: name("other", 'id="other"') },
      });
      const other = root.querySelector("#other");
      const both = {
        0: { 0: cids[0], 1: cids[1], s: ["", "", ""] },
      };
      update({ c: { 2: both } });
      expect(root.querySelector("#column")!.children).toHaveLength(2);
      update(move(2, false));
      expectKept("row");
      expect(root.querySelector("#list > #other")).toBe(other);
    });

    test("returns to a stream item with the reply that releases a lock", () => {
      start("row");
      update(move(2));
      const ref = view.ref;
      const el = root.querySelector("#column")!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      update(move(2));
      view.undoRefs(ref, "event", null, () => update(move(2, false)));
      expectKept("row");
    });

    test("only patches the component that gets the card back", () => {
      start("origin");
      update(move(3));
      input("draft").value = "unsent";
      update({ c: { 4: { 0: "" } } });
      expectKept("origin");
      expect(input("draft").value).toBe("unsent");
    });

    test.each([
      ["column", 2],
      ["row", 1],
    ])("moves to a locked %s, and the old one removes it", (to, cid) => {
      start("origin");
      const ref = view.ref;
      const el = root.querySelector(`#${to}`)!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      update(move(cid));
      update(move(5, false));
      expect(root.querySelector("#card")).toBeNull();
      view.undoRefs(ref, "event");
      expectKept(to);
    });

    test("is destroyed if the locked column disappears as well", () => {
      start("origin");
      const el = root.querySelector("#column")!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      update(move(2));
      update(move(5, false));
      expect(reported).not.toContain(9);
      update({ 2: "" });
      expect(reported).toEqual(expect.arrayContaining([2, 9, 10]));
      expect(calls).toEqual(["destroyed"]);
      expect(view.parked.children).toHaveLength(0);
    });
  });

  // A column moves between two boards, together with the card that it took from
  // the list. The list still has the card.
  describe("a column with a card moves to a locked board", () => {
    const board = (cid: number, hasColumn: boolean) => ({
      c: { [cid]: { 0: hasColumn ? 5 : "" } },
    });
    const takeCard = (cid: number) => ({ c: { [cid]: { 0: 9 } } });
    let card: Element;
    let child: Element;
    let teleported: Element;
    let destroyedViews: string[];
    let reported: number[];
    let ack: () => void;

    const update = (diff: object) =>
      view.update(JSON.parse(JSON.stringify(diff)), []);

    beforeEach(() => {
      const target = document.createElement("div");
      target.id = "target";
      document.body.appendChild(target);
      const parent = (tag: string, id: string, cid: number | "" = "") => ({
        0: cid,
        s: [`<${tag} id="${id}">`, `</${tag}>`],
        r: 1,
      });
      jest.spyOn(view, "joinNewChildren").mockImplementation(() => {});
      update({
        0: 9,
        1: 1,
        2: 2,
        3: 6,
        s: ['<div id="list">', "</div>", "", "", ""],
        c: {
          1: parent("div", "a", 5),
          2: parent("div", "b"),
          5: parent("section", "column"),
          6: parent("section", "other"),
          9: {
            0: {
              k: { 0: { 0: "comment" }, kc: 1 },
              s: ['<li id="', '"></li>'],
              stream: ["9-0", [["comment", -1, null, false]], []],
            },
            s: [
              '<div id="card"><ul id="comments" phx-update="stream">',
              '</ul><div id="child" data-phx-session="s" data-phx-static="" data-phx-parent-id="root"></div><template id="portal" data-phx-portal="#target"><p id="teleported"></p></template></div>',
            ],
            r: 1,
          },
        },
      });
      card = root.querySelector("#card")!;
      child = root.querySelector("#child")!;
      teleported = document.querySelector("#target > #teleported")!;
      destroyedViews = [];
      jest
        .spyOn(socket, "destroyViewByEl")
        .mockImplementation((el: any) => destroyedViews.push(el.id));
      reported = [];
      jest
        .spyOn(view, "pushWithReply")
        .mockImplementation((_ref, _event, payload: any) => {
          reported.push(...payload.cids);
          return new Promise(() => {});
        });
      update(takeCard(5));
      const ref = view.ref;
      const el = root.querySelector("#b")!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      ack = () => view.undoRefs(ref, "event");
    });

    const expectCard = (parent: string) => {
      expect(root.querySelector(`#${parent} > #card`)).toBe(card);
      expect(root.querySelector("#card #comment")).not.toBeNull();
      expect(root.querySelector("#child")).toBe(child);
      expect(document.querySelector("#target > #teleported")).toBe(teleported);
      expect(destroyedViews).toEqual([]);
      expect(reported).not.toContain(9);
      expect(view.parked.children).toHaveLength(0);
    };

    test("and stays there", () => {
      update(board(2, true));
      update(board(1, false));
      ack();
      expectCard("column");
    });

    test("and the board removes it before the ack", () => {
      update(board(2, true));
      update(board(1, false));
      update(board(2, false));
      ack();
      expectCard("list");
      expect(root.querySelector("#column")).toBeNull();
      expect(reported).toEqual([5]);
    });

    test("and another column takes the card and gives it back", () => {
      update(board(2, true));
      update(board(1, false));
      update(takeCard(6));
      update({ 0: "" });
      update({ c: { 6: { 0: "" } } });
      ack();
      expectCard("column");
    });

    test("and everything is removed before the ack", () => {
      update(board(2, true));
      update(board(1, false));
      update({ 0: "" });
      expect(destroyedViews).toEqual([]);
      update(board(2, false));
      ack();
      expect(root.querySelector("#card")).toBeNull();
      expect(document.querySelector("#teleported")).toBeNull();
      expect(destroyedViews).toContain("child");
      expect(reported).toEqual(expect.arrayContaining([5, 9]));
      expect(view.parked.children).toHaveLength(0);
    });
  });

  test("destroy a nested LiveView if its element moves into a lock and is removed", () => {
    const item =
      '<div id="item"><div id="child" data-phx-session="s" data-phx-static="" data-phx-parent-id="root"></div></div>';
    jest.spyOn(view, "joinNewChildren").mockImplementation(() => {});
    view.update(
      { 0: item, 1: "", s: ["<main>", '</main><div id="lock">', "</div>"] },
      [],
    );
    const destroy = jest
      .spyOn(socket, "destroyViewByEl")
      .mockImplementation(() => {});
    const ref = view.ref;
    const child = root.querySelector("#child");
    const el = root.querySelector("#lock")!;
    view.putRef([{ el, lock: true, loading: true }], "event", "click");
    view.update({ 0: "", 1: item }, []);
    expect(destroy).not.toHaveBeenCalled();
    view.update({ 1: "" }, []);
    view.undoRefs(ref, "event");
    expect(destroy).toHaveBeenCalledWith(child);
  });

  // The parent still lists the component, but the old element must not be kept.
  describe.each(["nothing", "a lock", "a move"])(
    "a component gets a new root while %s is pending",
    (pending) => {
      test.each([
        ["view", {}],
        ["component", { 2: "1" }],
        ["view", { 2: "1" }],
        ["component", {}],
      ])("in a %s, with the diff %j", (parent, diff) => {
        const calls: string[] = [];
        const log = (event: string) =>
          function (this: any) {
            calls.push(`${event} ${this.el.id}`);
          };
        (socket as any).hooks = {
          Hook: { mounted: log("mounted"), destroyed: log("destroyed") },
        };
        const inView = parent === "view";
        const isMoving = pending === "a move";
        const column = (id: string, hasCard: boolean) => ({
          0: hasCard ? 9 : "",
          s: [`<div id="${id}">`, "</div>"],
          r: 1,
        });
        view.update(
          {
            0: inView && !isMoving ? 9 : "",
            1: 1,
            2: "0",
            3: "0",
            4: 2,
            s: ["", "", "<p>", '</p><button id="lock">', "</button>", ""],
            c: {
              1: column("column", !inView && !isMoving),
              2: column("other", isMoving),
              9: {
                0: "old",
                s: ['<div id="', '" phx-hook="Hook"></div>'],
                r: 1,
              },
            },
          },
          [],
        );
        const ref = view.ref;
        if (pending === "a lock") {
          const el = root.querySelector("#lock")!;
          view.putRef([{ el, lock: true, loading: true }], "event", "click");
          view.update({ 3: "1" }, []);
        }
        if (isMoving) {
          view.update(inView ? { 0: 9 } : { c: { 1: { 0: 9 } } }, []);
        }
        view.update({ ...diff, c: { 9: { 0: "new" } } }, []);
        if (pending === "a lock") view.undoRefs(ref, "event");
        if (isMoving) view.update({ c: { 2: { 0: "" } } }, []);
        expect(root.querySelector("#old")).toBeNull();
        expect(root.querySelectorAll("#new")).toHaveLength(1);
        expect(calls.sort()).toEqual([
          "destroyed old",
          "mounted new",
          "mounted old",
        ]);
        expect(view.parked.children).toHaveLength(0);
      });
    },
  );

  test("a component in a stream item returns a card and updates its own content", () => {
    const column = (text: string, hasCard: boolean) => ({
      0: text,
      1: hasCard ? 2 : "",
    });
    view.update(
      {
        0: 2,
        1: {
          k: { 0: { 0: "row", 1: 1 }, kc: 1 },
          s: ['<li id="', '">', "</li>"],
          stream: ["0", [["row", -1, null, false]], []],
        },
        s: [
          '<div id="list">',
          '</div><ul id="rows" phx-update="stream">',
          "</ul>",
        ],
        c: {
          1: {
            ...column("0 cards", false),
            s: ['<div id="column"><p>', "</p>", "</div>"],
            r: 1,
          },
          2: name("card", 'id="card"'),
        },
      },
      [],
    );
    const card = root.querySelector("#card");
    view.update({ c: { 1: column("1 card", true) } }, []);
    expect(root.querySelector("#column #card")).toBe(card);
    view.update({ c: { 1: column("0 cards", false) } }, []);
    expect(root.querySelector("#list #card")).toBe(card);
    expect(root.querySelector("#column")!.textContent).toBe("0 cards");
  });

  // The server can omit an unchanged component from the diff while its
  // element is still inside the old parent.
  describe.each([
    ["first", "a", "b"],
    ["last", "b", "a"],
  ])("move a component to the %s parent component", (_name, to, from) => {
    const cids = { a: 1, b: 2 };
    const card = () => ({ 0: 3, s: ["", ""] });
    const parent = (id: string) => ({
      0: id === from ? card() : "",
      s: [`<div id="${id}">`, "</div>"],
      r: 1,
    });
    const add = () => view.update({ c: { [cids[to]]: { 0: card() } } }, []);
    const remove = () => view.update({ c: { [cids[from]]: { 0: "" } } }, []);
    const text = (id: string) => root.querySelector(`#${id}`)!.textContent;

    beforeEach(() => {
      view.update(
        {
          0: 1,
          1: 2,
          s: ['<main><input id="draft" value="">', "", "</main>"],
          c: {
            1: parent("a"),
            2: parent("b"),
            3: {
              0: "text",
              1: name(" function", 'class="name"'),
              2: 4,
              s: ['<div id="card">', "", "", "</div>"],
              r: 1,
            },
            4: name(" nested", 'id="nested"'),
          },
        },
        [],
      );
    });

    test.each(["old", "new", "changed"])(
      "reuse the node from a locked parent (%s first)",
      (order) => {
        const el = root.querySelector(`#${from}`)!;
        const original = root.querySelector("#card");
        const ref = view.ref;
        view.putRef([{ el, lock: true, loading: true }], "event", "click");
        if (order === "new") add();
        remove();
        if (order === "old") add();
        if (order === "changed") {
          view.update(
            { c: { [cids[to]]: { 0: card() }, 3: { 0: "changed" } } },
            [],
          );
        }
        expect(root.querySelectorAll("#card")).toHaveLength(1);
        expect(root.querySelector(`#${to} #card`)).toBe(original);
        // Force a view patch while the old parent is still frozen.
        view.update({ 0: 1 }, []);
        view.undoRefs(ref, "event");
        expect(text(from)).toBe("");
        expect(text(to)).toBe(
          (order === "changed" ? "changed" : "text") + " function nested",
        );
        view.update({ c: { 3: { 0: "new" } } }, []);
        expect(text(to)).toBe("new function nested");
      },
    );

    test("a new child needs no search for a previous parent", () => {
      const queries = jest.spyOn(document, "querySelectorAll");
      try {
        view.update(
          {
            c: {
              [cids[to]]: { 0: 5 },
              5: name("new", 'id="new"'),
            },
          },
          [],
        );
        expect(text(to)).toBe("new");
        expect(queries).not.toHaveBeenCalledWith(
          `[data-phx-view="${view.id}"][data-phx-component]`,
        );
      } finally {
        queries.mockRestore();
      }
    });

    test("the old parent rerenders after the lock moves to the destination", () => {
      const lock = (id: string) => {
        const ref = view.ref;
        const el = root.querySelector(`#${id}`)!;
        view.putRef([{ el, lock: true, loading: true }], "event", "click");
        return () => view.undoRefs(ref, "event");
      };
      const original = root.querySelector("#card");
      const push = jest.spyOn(view, "pushWithReply");
      const unlockFrom = lock(from);
      add();
      unlockFrom();
      const unlockTo = lock(to);
      view.update({ c: { [cids[from]]: { 0: card() } } }, []);
      remove();
      unlockTo();
      expect(push).not.toHaveBeenCalledWith(
        null,
        "cids_will_destroy",
        expect.anything(),
      );
      expect(root.querySelector(`#${to} #card`)).toBe(original);
      expect(text(from)).toBe("");
      expect(text(to)).toBe("text function nested");
    });

    test("the destination cancels a move before the source removes the card", () => {
      const original = root.querySelector("#card");
      const push = jest.spyOn(view, "pushWithReply");
      add();
      view.update({ c: { 3: { 0: "edited" } } }, []);
      view.update({ c: { [cids[to]]: { 0: "" } } }, []);
      expect(root.querySelector(`#${from} #card`)).toBe(original);
      expect(text(from)).toBe("edited function nested");
      expect(text(to)).toBe("");
      add();
      remove();
      expect(root.querySelector(`#${to} #card`)).toBe(original);
      expect(push).not.toHaveBeenCalledWith(
        null,
        "cids_will_destroy",
        expect.anything(),
      );
    });

    test("patch the destination first when both parents change together", () => {
      const original = root.querySelector("#card");
      const push = jest.spyOn(view, "pushWithReply");
      view.update(
        { c: { [cids[from]]: { 0: "" }, [cids[to]]: { 0: card() } } },
        [],
      );
      expect(root.querySelector(`#${to} #card`)).toBe(original);
      expect(push).not.toHaveBeenCalledWith(
        null,
        "cids_will_destroy",
        expect.anything(),
      );
    });

    test("a view patch adds the card to the destination and edits it", () => {
      const original = root.querySelector("#card");
      view.update(
        { 0: 1, c: { [cids[to]]: { 0: card() }, 3: { 0: "edited" } } },
        [],
      );
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(root.querySelector(`#${to} #card`)).toBe(original);
      expect(text(to)).toBe("edited function nested");
    });

    test("if the new parent updates first", () => {
      add();
      remove();
      expect(text(to)).toBe("text function nested");
      expect(text(from)).toBe("");
      expect(root.querySelector("[data-phx-skip]")).toBeNull();
      view.update({ c: { 3: { 0: "new" } } }, []);
      expect(text(to)).toBe("new function nested");
    });

    test.each([false, true])(
      "the old parent rerenders before removing the card (card locked=%s)",
      (locked) => {
        const push = jest.spyOn(view, "pushWithReply");
        const original = root.querySelector("#card")!;
        const ref = view.ref;
        if (locked) {
          view.putRef(
            [{ el: original, lock: true, loading: true }],
            "event",
            "click",
          );
        }
        add();
        // The server still references the same card from both parents.
        expect(root.querySelectorAll("#card")).toHaveLength(1);
        expect(root.querySelector(`#${to} #card`)).toBe(original);
        view.update({ c: { [cids[from]]: { 0: card() } } }, []);
        expect(root.querySelectorAll("#card")).toHaveLength(1);
        expect(root.querySelector(`#${to} #card`)).toBe(original);
        remove();
        if (locked) view.undoRefs(ref, "event");
        expect(push).not.toHaveBeenCalledWith(
          null,
          "cids_will_destroy",
          expect.anything(),
        );
        expect(text(from)).toBe("");
        expect(root.querySelector(`#${to} #card`)).toBe(original);
        view.update({ c: { 3: { 0: "new" } } }, []);
        expect(text(to)).toBe("new function nested");
      },
    );

    test("keep edits when the card moves out of a locked parent", () => {
      const ref = view.ref;
      const el = root.querySelector(`#${from}`)!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      add();
      const draft = root.querySelector<HTMLInputElement>("#draft")!;
      draft.value = "unsent";
      view.update({ c: { 3: { 0: "edited" }, 4: { 0: " child" } } }, []);
      remove();
      view.undoRefs(ref, "event");
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(text(from)).toBe("");
      expect(text(to)).toBe("edited function child");
      expect(draft.value).toBe("unsent");
    });

    test("if the old parent updates first", () => {
      remove();
      add();
      expect(text(to)).toBe("text function nested");
      expect(text(from)).toBe("");
    });

    test("if an ack shows it in the new parent first", () => {
      const original = root.querySelector("#card");
      const ref = view.ref;
      const el = root.querySelector(`#${to}`)!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      add();
      view.update({ c: { [cids[from]]: { 0: card() } } }, []);
      expect(root.querySelector(`#${from} #card`)).toBe(original);
      expect(text(to)).toBe("");
      view.undoRefs(ref, "event");
      expect(root.querySelector(`#${to} #card`)).toBe(original);
      remove();
      expect(text(to)).toBe("text function nested");
      expect(text(from)).toBe("");
      expect(root.querySelector("[data-phx-skip]")).toBeNull();
    });
  });

  test("keep the hook mounted when a component moves between parents", () => {
    const calls: string[] = [];
    const log = (event: string) =>
      function (this: any) {
        calls.push(`${event} ${this.el.textContent}`);
      };
    (socket as any).hooks = {
      Hook: {
        mounted: log("mounted"),
        updated: log("updated"),
        destroyed: log("destroyed"),
      },
    };
    const parent = (id: string, card: any) => ({
      0: card,
      s: [`<div id="${id}">`, "</div>"],
      r: 1,
    });
    const card = () => ({ 0: 3, s: ["", ""] });
    view.update(
      {
        0: 1,
        1: 2,
        s: ["", "", ""],
        c: {
          1: parent("a", ""),
          2: parent("b", card()),
          3: name("text", 'id="card" phx-hook="Hook"'),
        },
      },
      [],
    );
    expect(calls).toEqual(["mounted text"]);
    view.update({ c: { 1: { 0: card() } } }, []);
    expect(calls).toEqual(["mounted text"]);
    view.update({ c: { 2: { 0: "" } } }, []);
    expect(calls).toEqual(["mounted text"]);
    view.update({ c: { 3: { 0: "new" } } }, []);
    expect(calls).toEqual(["mounted text", "updated new"]);
    view.update({ c: { 1: { 0: "" } } }, []);
    expect(calls).toEqual(["mounted text", "updated new", "destroyed new"]);
  });
});
