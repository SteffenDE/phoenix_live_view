import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("moving components", () => {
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

    test("move between a LiveView and a component across intervening updates", async () => {
      const push = jest
        .spyOn(view, "pushWithReply")
        .mockResolvedValue({ type: "ok", resp: {} });
      updateList(false);
      view.update({ 2: "1" }, []);
      updateColumn(true);
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(root.querySelector("#column #card")!.textContent).toBe("card");

      updateColumn(false);
      view.update({ c: { 2: { 0: "edited" } } }, []);
      updateList(true);
      await Promise.resolve();
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(root.querySelector("#list #card")!.textContent).toBe("edited");
      expect(push).not.toHaveBeenCalledWith(
        null,
        "cids_destroyed",
        expect.anything(),
      );
    });

    test("a card can move to a column and back in two full renders", () => {
      const card = root.querySelector("#card");
      const move = (inList: boolean) =>
        view.update(
          {
            [first ? 0 : 1]: list(inList),
            [first ? 1 : 0]: 1,
            c: { 1: { 0: inList ? "" : 2 } },
          },
          [],
        );
      move(false);
      expect(root.querySelector("#column #card")).toBe(card);
      move(true);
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

    const leaveList = { 0: "" };
    const leaveRow = { c: { 1: { 0: "" } } };
    const leaveColumn = { c: { 2: { 0: "" } } };
    test.each<[string, string, object[], string]>([
      ["the view updates", "list", [leaveList, tick, toRow], "row"],
      [
        "the card returns to the row",
        "row",
        [leaveRow, toList, tick, leaveList, toRow],
        "row",
      ],
      [
        "another column removes the card",
        "column",
        [leaveColumn, tick, toRow],
        "row",
      ],
      [
        "the row gives the card back",
        "list",
        [leaveList, toRow, tick, leaveRow, toList],
        "list",
      ],
      [
        "the item is deleted",
        "row",
        [rows(["row-item"]), tick, toList],
        "list",
      ],
      ["the items are reset", "row", [rows([], true), toList], "list"],
      ["a limit removes the item", "row", [limit, toList], "list"],
      [
        "the item is deleted before a column takes the card",
        "row",
        [rows(["row-item"]), toColumn],
        "column",
      ],
      [
        "a component removes the nested column",
        "list",
        [leaveList, toNested, { c: { 4: { 0: "" } } }, toList],
        "list",
      ],
      [
        "a component removes the nested column before another column takes the card",
        "nested",
        [{ c: { 4: { 0: "" } } }, tick, toColumn],
        "column",
      ],
      [
        "the view removes the source column",
        "column",
        [{ 3: "" }, tick, toRow],
        "row",
      ],
    ])("%s", async (_name, from, diffs, to) => {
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
      const push = jest
        .spyOn(view, "pushWithReply")
        .mockResolvedValue({ type: "ok", resp: { cids: [] } });
      // The messages reuse the diffs above, and the client modifies them.
      const update = (diff: object) =>
        view.update(JSON.parse(JSON.stringify(diff)), []);
      diffs.forEach(update);
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      await Promise.resolve();
      expect(root.querySelector(`#${to} > #card`)!.textContent).toBe("card");
      expect(push).not.toHaveBeenCalledWith(null, "cids_destroyed", {
        cids: expect.arrayContaining([9]),
      });
      update({ c: { 9: { 0: "edited" } } });
      expect(root.querySelector("#card")!.textContent).toBe("edited");
    });
  });

  // Stream items and typed text only exist in the DOM. They survive any
  // single-diff move (including into or out of locked containers).
  describe("a card with a stream", () => {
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
        .mockImplementation(async (_ref, event, payload: any) => {
          if (event === "cids_destroyed") reported.push(...payload.cids);
          return { type: "ok", resp: { cids: payload.cids } };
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
      expect(view.clone).toBeNull();
    };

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
      update({
        c: {
          1: { 0: { k: { kc: 0 } } },
          2: { 0: { k: { kc: 0 } } },
          3: { 0: { k: { 0: { 0: 11 }, 1: { 0: 12 }, kc: 2 } } },
        },
      });
      expect(root.querySelector("#new")!.children).toHaveLength(2);
      update({
        0: 1,
        1: 2,
        2: "",
        c: {
          1: { 0: { k: { 0: { 0: 11 }, kc: 1 } } },
          2: { 0: { k: { 0: { 0: 12 }, kc: 1 } } },
        },
      });
      expect(root.querySelector("#a > #card-11")).toBe(cards[0]);
      expect(root.querySelector("#b > #card-12")).toBe(cards[1]);
    });

    test("returns to a stream item with the reply that releases a lock", () => {
      start("row");
      update({ c: { 1: { 0: "" }, 2: { 0: 9 } } });
      const ref = view.ref;
      const el = root.querySelector("#column")!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      update(move(2));
      view.undoRefs(ref, "event", null, () =>
        update({ c: { 1: { 0: 9 }, 2: { 0: "" } } }),
      );
      expectKept("row");
    });

    // The patches for 2 and 5 run on opposite sides of the patch for 4.
    // Removing 4's nested column must leave its card available to either.
    describe.each([
      ["origin", 5],
      ["column", 2],
    ] as const)("move out of a discarded column into %s", (parent, cid) => {
      test.each([false, true])(
        "keeps the card with the source locked=%s",
        async (locked) => {
          start("nested");
          input("draft").value = "unsent";
          const ref = view.ref;
          if (locked) {
            const el = root.querySelector("#nested")!;
            view.putRef([{ el, lock: true, loading: true }], "event", "click");
          }
          update({ c: { 4: { 0: "" }, [cid]: { 0: 9 } } });
          if (locked) view.undoRefs(ref, "event");
          await Promise.resolve();
          expectKept(parent);
          expect(input("draft").value).toBe("unsent");
        },
      );
    });

    test.each([
      ["column", 2],
      ["row", 1],
    ])("moves to a locked %s", (to, cid) => {
      start("origin");
      const ref = view.ref;
      const el = root.querySelector(`#${to}`)!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      update({ c: { 5: { 0: "" }, [cid]: { 0: 9 } } });
      expect(root.querySelector("#card")).toBeNull();
      view.undoRefs(ref, "event");
      expectKept(to);
    });

    test("is destroyed when the locked column disappears", async () => {
      start("origin");
      const el = root.querySelector("#column")!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      update({ c: { 5: { 0: "" }, 2: { 0: 9 } } });
      expect(reported).not.toContain(9);
      update({ 2: "" });
      expect(calls).toEqual(["destroyed"]);
      await Promise.resolve();
      expect(reported).toEqual(expect.arrayContaining([2, 9, 10]));
      expect(view.clone).toBeNull();
    });
  });

  describe("a column with a card moves to a locked board", () => {
    const moveColumn = { c: { 1: { 0: "" }, 2: { 0: 5 } } };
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
        .mockImplementation(async (_ref, event, payload: any) => {
          if (event === "cids_will_destroy") reported.push(...payload.cids);
          return { type: "ok", resp: { cids: payload.cids } };
        });
      update({ 0: "", 1: 1, c: { 1: { 0: 5 }, 5: { 0: 9 } } });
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
      expect(view.clone).toBeNull();
    };

    test("and stays there", () => {
      update(moveColumn);
      ack();
      expectCard("column");
    });

    test("and the board removes it before the ack", async () => {
      update(moveColumn);
      update({ 0: 9, 2: 2, c: { 2: { 0: "" } } });
      ack();
      await Promise.resolve();
      expectCard("list");
      expect(root.querySelector("#column")).toBeNull();
      expect(reported).toEqual([5]);
    });

    test("and another column takes the card and gives it back", () => {
      update(moveColumn);
      update({ c: { 5: { 0: "" }, 6: { 0: 9 } } });
      expect(root.querySelector("#other > #card")).toBe(card);
      update({ c: { 5: { 0: 9 }, 6: { 0: "" } } });
      ack();
      expectCard("column");
    });

    test("and everything is removed before the ack", () => {
      update(moveColumn);
      expect(destroyedViews).toEqual([]);
      update({ c: { 2: { 0: "" } } });
      ack();
      expect(root.querySelector("#card")).toBeNull();
      expect(document.querySelector("#teleported")).toBeNull();
      expect(destroyedViews).toContain("child");
      expect(reported).toEqual(expect.arrayContaining([5, 9]));
      expect(view.clone).toBeNull();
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
  describe.each(["nothing", "a lock"])(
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
        const column = (id: string, hasCard: boolean) => ({
          0: hasCard ? 9 : "",
          s: [`<div id="${id}">`, "</div>"],
          r: 1,
        });
        view.update(
          {
            0: inView ? 9 : "",
            1: 1,
            2: "0",
            3: "0",
            4: 2,
            s: ["", "", "<p>", '</p><button id="lock">', "</button>", ""],
            c: {
              1: column("column", !inView),
              2: column("other", false),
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
        // The server sends the parent if the LiveView changes as well.
        const c = { 9: { 0: "new" }, ...(inView ? {} : { 1: { 0: 9 } }) };
        view.update({ ...diff, c }, []);
        if (pending === "a lock") view.undoRefs(ref, "event");
        expect(root.querySelector("#old")).toBeNull();
        expect(root.querySelectorAll("#new")).toHaveLength(1);
        expect(calls.sort()).toEqual([
          "destroyed old",
          "mounted new",
          "mounted old",
        ]);
        expect(view.clone).toBeNull();
      });
    },
  );

  test("a component in a stream item receives a card and updates its own content", () => {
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
    view.update({ 0: "" }, []);
    view.update({ c: { 1: column("1 card", true) } }, []);
    expect(root.querySelector("#column #card")!.textContent).toBe("card");
    view.update({ c: { 1: column("0 cards", false) } }, []);
    view.update({ 0: 2 }, []);
    expect(root.querySelector("#list #card")!.textContent).toBe("card");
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
    const move = () =>
      view.update(
        { c: { [cids[from]]: { 0: "" }, [cids[to]]: { 0: card() } } },
        [],
      );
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

    test.each(["split", "atomic", "changed"])(
      "reuse the node from a locked parent (%s)",
      (order) => {
        const el = root.querySelector(`#${from}`)!;
        const original = root.querySelector("#card");
        const ref = view.ref;
        view.putRef([{ el, lock: true, loading: true }], "event", "click");
        if (order === "atomic") move();
        else remove();
        if (order === "split") add();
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
      move();
      unlockFrom();
      const unlockTo = lock(to);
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

    test("an edited card can move back to the source", () => {
      const original = root.querySelector("#card");
      const push = jest.spyOn(view, "pushWithReply");
      move();
      view.update({ c: { 3: { 0: "edited" } } }, []);
      view.update(
        { c: { [cids[to]]: { 0: "" }, [cids[from]]: { 0: card() } } },
        [],
      );
      expect(root.querySelector(`#${from} #card`)).toBe(original);
      expect(text(from)).toBe("edited function nested");
      expect(text(to)).toBe("");
      move();
      expect(root.querySelector(`#${to} #card`)).toBe(original);
      expect(push).not.toHaveBeenCalledWith(
        null,
        "cids_will_destroy",
        expect.anything(),
      );
    });

    test("reuse the node when both parents change together", () => {
      const original = root.querySelector("#card");
      const push = jest.spyOn(view, "pushWithReply");
      move();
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
        {
          0: 1,
          1: 2,
          c: {
            [cids[from]]: { 0: "" },
            [cids[to]]: { 0: card() },
            3: { 0: "edited" },
          },
        },
        [],
      );
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(root.querySelector(`#${to} #card`)).toBe(original);
      expect(text(to)).toBe("edited function nested");
    });

    test("a common parent moves the card in a single render", () => {
      view.update(
        {
          0: 1,
          1: 2,
          c: { [cids[from]]: { 0: "" }, [cids[to]]: { 0: card() } },
        },
        [],
      );
      expect(text(to)).toBe("text function nested");
      expect(text(from)).toBe("");
      expect(root.querySelector("[data-phx-skip]")).toBeNull();
      view.update({ c: { 3: { 0: "new" } } }, []);
      expect(text(to)).toBe("new function nested");
    });

    test.each([false, true])(
      "the old parent rerenders after moving the card (card locked=%s)",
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
        move();
        expect(root.querySelectorAll("#card")).toHaveLength(1);
        expect(root.querySelector(`#${to} #card`)).toBe(original);
        remove();
        expect(root.querySelectorAll("#card")).toHaveLength(1);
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

    test("keep server edits and focused input when the card moves out of a locked parent", () => {
      const ref = view.ref;
      const el = root.querySelector(`#${from}`)!;
      view.putRef([{ el, lock: true, loading: true }], "event", "click");
      move();
      const draft = root.querySelector<HTMLInputElement>("#draft")!;
      draft.focus();
      draft.value = "unsent";
      view.update({ c: { 3: { 0: "edited" }, 4: { 0: " child" } } }, []);
      view.undoRefs(ref, "event");
      expect(root.querySelectorAll("#card")).toHaveLength(1);
      expect(text(from)).toBe("");
      expect(text(to)).toBe("edited function child");
      expect(document.activeElement).toBe(draft);
      expect(draft.value).toBe("unsent");
    });

    test("if the old parent updates first", () => {
      remove();
      add();
      expect(text(to)).toBe("text function nested");
      expect(text(from)).toBe("");
    });
  });

  test("keep the hook mounted when a component moves between parents in one diff", async () => {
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
    view.update({ c: { 2: { 0: "" }, 1: { 0: card() } } }, []);
    expect(calls).toEqual(["mounted text"]);
    view.update({ c: { 3: { 0: "new" } } }, []);
    expect(calls).toEqual(["mounted text", "updated new"]);
    const push = jest
      .spyOn(view, "pushWithReply")
      .mockResolvedValue({ type: "ok", resp: { cids: [3] } });
    view.update({ c: { 1: { 0: "" } } }, []);
    expect(calls).toEqual(["mounted text", "updated new", "destroyed new"]);
    expect(push).toHaveBeenCalledWith(null, "cids_will_destroy", { cids: [3] });
    await Promise.resolve();
    expect(calls).toEqual(["mounted text", "updated new", "destroyed new"]);
  });

  // morphdom reuses the column inside the added wrapper and patches it in a nested
  // call. The outer call still has the card on its list of elements to remove.
  describe.each(["unlocked", "unrelated lock"])(
    "a card moves into a column that changes its wrapper (%s)",
    (mode) => {
      test.each([
        ["without an ID", "<i>", "</i>"],
        ["with an ID", '<section id="wrapper">', "</section>"],
      ])("to a new wrapper %s", async (_label, open, close) => {
        const calls: string[] = [];
        (socket as any).hooks = {
          Hook: {
            mounted() {
              calls.push("mounted");
            },
            destroyed() {
              calls.push("destroyed");
            },
          },
        };
        const push = jest
          .spyOn(view, "pushWithReply")
          .mockImplementation((_ref, _event, { cids }: any) =>
            Promise.resolve({ type: "ok", resp: { cids } }),
          );
        view.update(
          {
            0: 1,
            1: { 0: 2, s: ["<i>", "</i>"] },
            2: "",
            3: "before",
            s: [
              '<button id="button"></button><div id="list">',
              '</div><div id="old">',
              '</div><div id="new">',
              "</div><p>",
              "</p>",
            ],
            c: {
              1: name("card", 'id="card" phx-hook="Hook"'),
              2: { 0: "", s: ['<div id="column">', "</div>"], r: 1 },
            },
          },
          [],
        );
        const card = root.querySelector("#card");
        const ref =
          mode === "unrelated lock"
            ? view.putRef(
                [
                  {
                    el: root.querySelector("#button"),
                    lock: true,
                    loading: true,
                  },
                ],
                "event",
                "click",
              )[0]
            : null;

        view.update(
          { 0: "", 1: "", 2: { 0: 2, s: [open, close] }, c: { 2: { 0: 1 } } },
          [],
        );
        expect(root.querySelector("#new #column > #card")).toBe(card);
        if (ref !== null) view.undoRefs(ref, "event");
        await new Promise((resolve) => setTimeout(resolve));

        // This render fails if the client pruned the card's CID.
        view.update({ 3: "after" }, []);
        expect(root.querySelector("p")!.textContent).toBe("after");
        expect(root.querySelector("#new #column > #card")).toBe(card);
        expect(calls).toEqual(["mounted"]);
        expect(push).not.toHaveBeenCalled();
      });
    },
  );

  describe("a card with a stream enters a new parent", () => {
    let calls: string[];
    const rows = () =>
      Array.from(root.querySelectorAll("#rows > li"), ({ id }) => id);
    const stream = (ids: string[], at: number, limit: number | null) => ({
      k: { ...ids.map((id) => ({ 0: id })), kc: ids.length },
      stream: ["rows", ids.map((id) => [id, at, limit, false]).reverse(), []],
    });
    const card = () => ({
      0: { ...stream(["x", "y"], -1, null), s: ['<li id="', '"></li>'] },
      s: [
        '<section id="card" phx-hook="Hook"><ul id="rows" phx-update="stream">',
        "</ul></section>",
      ],
      r: 1,
    });
    // adds a row at the top and keeps two rows
    const insert = () => ({ 0: stream(["z"], 0, 2) });

    beforeEach(() => {
      calls = [];
      const log = (event: string) =>
        function (this: any) {
          calls.push(`${event} ${this.el.isConnected ? "on" : "off"} the page`);
        };
      (socket as any).hooks = {
        Hook: { beforeUpdate: log("beforeUpdate"), updated: log("updated") },
      };
    });

    // The card is updated on the page, so the limit removes the last row.
    const expectUpdated = () => {
      expect(rows()).toEqual(["z", "x"]);
      expect(calls).toEqual([
        "beforeUpdate on the page",
        "updated on the page",
      ]);
    };

    test("from a removed element to a new one", () => {
      const wrapped = () => ({ 0: 1, s: ["<article>", "</article>"] });
      view.update(
        {
          0: wrapped(),
          1: "",
          s: ['<div id="a">', '</div><div id="b">', "</div>"],
          c: { 1: card() },
        },
        [],
      );
      const el = root.querySelector("#card");
      view.update({ 0: "", 1: wrapped(), c: { 1: insert() } }, []);
      expect(root.querySelector("#b > article > #card")).toBe(el);
      expectUpdated();
    });

    test.each([
      { insert: ["u", "v"], expected: ["v", "u", "x", "y"] },
      { insert: ["y"], expected: ["x", "y"] },
    ])(
      "applies the card's stream operations once on a move between streams ($insert)",
      ({ insert, expected }) => {
        const column = (ref: string, id?: string, deletes: string[] = []) => ({
          k: id ? { 0: { 0: id, 1: 1 }, kc: 1 } : { kc: 0 },
          stream: [ref, id ? [[id, -1, null, false]] : [], deletes],
        });
        const li = ['<li id="', '">', "</li>"];
        view.update(
          {
            0: { ...column("a", "a-1"), s: li },
            1: { ...column("b"), s: li },
            s: [
              '<ul id="a" phx-update="stream">',
              '</ul><ul id="b" phx-update="stream">',
              "</ul>",
            ],
            c: { 1: card() },
          },
          [],
        );
        const el = root.querySelector("#card");
        view.update(
          {
            0: column("a", undefined, ["a-1"]),
            1: column("b", "b-1"),
            c: { 1: { 0: stream(insert, 0, null) } },
          },
          [],
        );
        expect(root.querySelector("#b > #b-1 > #card")).toBe(el);
        expect(rows()).toEqual(expected);
      },
    );

    test("a card waiting for a locked destination is connected before its hook runs", () => {
      view.update(
        {
          0: 1,
          1: "",
          s: ['<div id="a">', '</div><div id="b">', "</div>"],
          c: { 1: card() },
        },
        [],
      );
      const el = root.querySelector("#card")!;
      const [ref] = view.putRef(
        [{ el: root.querySelector("#b"), lock: true, loading: true }],
        "move",
        "click",
      );
      view.update({ 0: "", 1: 1, c: { 1: insert() } }, []);
      expect(el.isConnected).toBe(false);
      expect(calls).toEqual([]);
      view.undoRefs(ref, "move");
      expect(root.querySelector("#b > #card")).toBe(el);
      expectUpdated();
    });

    test("from one parent component to another", () => {
      const parent = (id: string, card: number | string) => ({
        0: card,
        s: [`<div id="${id}">`, "</div>"],
        r: 1,
      });
      view.update(
        {
          0: 2,
          1: 3,
          s: ["", "", ""],
          c: { 1: card(), 2: parent("a", 1), 3: parent("b", "") },
        },
        [],
      );
      const el = root.querySelector("#card");
      view.update({ c: { 1: insert(), 2: { 0: "" }, 3: { 0: 1 } } }, []);
      expect(root.querySelector("#b > #card")).toBe(el);
      expectUpdated();
    });
  });
});
