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
