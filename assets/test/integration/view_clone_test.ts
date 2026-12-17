import { Socket } from "phoenix";
import JS from "phoenix_live_view/js";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

// While something is locked, updates are applied to a copy of the view first, see
// ViewClone. The page is then patched from the copy.
describe("patching the page from a copy", () => {
  let socket: LiveSocket;
  let root: HTMLElement;
  let view: any;

  const find = (selector: string): any => document.querySelector(selector);
  const update = (diff: object) =>
    view.update(JSON.parse(JSON.stringify(diff)), []);
  const lock = (el: Element): number => {
    const { ref } = view;
    view.putRef([{ el, lock: true, loading: true }], "event", "click");
    return ref;
  };
  const component = (text: string) => ({
    0: text,
    s: ['<div id="component">', "</div>"],
    r: 1,
  });

  beforeEach(() => {
    document.body.innerHTML = '<div id="target"></div>';
    socket = new LiveSocket("/live", Socket);
    root = rootContainer("");
    root.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(root, socket);
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  test("a lock creates the copy lazily and releases it after the last update", () => {
    update({ 0: "0", s: ["<button>", "</button>"] });
    const first = lock(find("button"));
    expect(view.clone).toBeNull();
    view.undoRefs(first, "event");

    const second = lock(find("button"));
    update({ 0: "1" });
    expect(view.clone).not.toBeNull();
    expect(find("button").textContent).toBe("0");
    view.undoRefs(second, "event");
    expect(find("button").textContent).toBe("1");
    expect(view.clone).toBeNull();
  });

  test("replaying the copy respects focus, ignored attributes and ignored content", () => {
    update({
      0: 1,
      s: [
        '<input id="input"><details></details><div id="chart" phx-update="ignore"></div>',
        "<button></button>",
      ],
      c: { 1: component("0") },
    });
    const ref = lock(find("button"));
    update({ c: { 1: { 0: "1" } } });
    find("input").focus();
    find("input").value = "typed";
    JS.ignoreAttrs(find("details"), ["open"]);
    find("details").setAttribute("open", "");
    find("#chart").innerHTML = "<canvas></canvas>";
    update({ c: { 1: { 0: "2" } } });
    view.undoRefs(ref, "event");
    expect(find("#component").textContent).toBe("2");
    expect(find("input").value).toBe("typed");
    expect(find("details").hasAttribute("open")).toBe(true);
    expect(find("canvas")).not.toBeNull();
  });

  test("an acknowledgement leaves hook content inside an ignored element alone", () => {
    update({ 0: "", s: ["<button>Save</button><main>", "</main>"] });
    const ref = lock(find("button"));
    update({
      0: '<div id="chart" phx-update="ignore"><span>Loading</span></div>',
    });
    // A hook replaces the placeholder with a new element of the same type.
    find("#chart").innerHTML = "<span>Chart</span>";
    view.undoRefs(ref, "event");
    expect(find("#chart").textContent).toBe("Chart");
  });

  test("unlock a button in an unkeyed wrapper while a preceding flash fades out", () => {
    update({
      0: '<div id="flash" phx-remove="[]">Flash</div>',
      1: "Save",
      s: ["<main>", '<div><button id="save">', "</button></div></main>"],
    });
    const removals: Array<() => void> = [];
    socket.transitionRemoves = (_els, _view, done) => removals.push(done);
    const ref = lock(find("#save"));
    update({ 0: "", 1: "Saved" });
    expect(find("#save").textContent).toBe("Save");
    view.undoRefs(ref, "event");
    expect(find("#flash")).not.toBeNull();
    expect(find("#save").textContent).toBe("Saved");
    removals.forEach((done) => done());
    expect(find("#flash")).toBeNull();
    expect(find("#save").textContent).toBe("Saved");
  });

  test("a submitted form can be used again after the reply", () => {
    update({
      0: "0",
      s: [
        '<form id="form"><input name="a"><button phx-disable-with="Saving">Save</button></form><p>',
        "</p>",
      ],
    });
    const { ref } = view;
    view.disableForm(find("form"), "save");
    expect(find("button").textContent).toBe("Saving");
    update({ 0: "1" });
    expect(find("p").textContent).toBe("1");
    expect(find("input").readOnly).toBe(true);
    expect(find("button").disabled).toBe(true);
    expect(find("button").textContent).toBe("Saving");
    view.undoRefs(ref, "save");
    expect(find("input").outerHTML).toBe('<input name="a">');
    expect(find("button").outerHTML).toBe(
      '<button phx-disable-with="Saving">Save</button>',
    );
  });

  test("a streamed portal finishes updating when its content unlocks", () => {
    const row = (text: string) => ({
      k: { 0: { 0: text }, kc: 1 },
      stream: ["0", [["row", -1, null, false]], []],
    });
    update({
      s: ['<ul id="items" phx-update="stream">', "</ul>"],
      0: {
        ...row("before"),
        s: [
          '<li id="row"><input type="checkbox"><template id="portal" data-phx-portal="#target"><div id="content"><button>',
          "</button></div></template></li>",
        ],
      },
    });
    const ref = lock(find("#target button"));
    update({ 0: row("after") });
    expect(find("#target button").textContent).toBe("before");
    find("input").click();
    view.undoRefs(ref, "event");
    expect(find("#target button").textContent).toBe("after");
    expect(find("input").checked).toBe(true);
  });

  describe("content that the server did not send again", () => {
    const start = (open: string, close: string) =>
      update({
        0: "0",
        1: 1,
        s: [`<button>`, `</button>${open}`, close],
        c: { 1: component("0") },
      });

    // Function components without changes are skipped, so their HTML is never sent again.
    test.each([
      ["inside", "<form>", "", "</form>"],
      ["outside", "<form>", "</form>", ""],
    ])("keeps its client state %s a locked element", (_, open, mid, close) => {
      update({
        0: "0",
        1: { s: ["<div><input><details></details></div>"], r: 1 },
        s: [`${open}<b>`, `</b>${mid}`, close],
      });
      const ref = lock(find("form"));
      update({ 0: "1" });
      find("input").value = "typed";
      find("details").open = true;
      update({ 0: "2" });
      view.undoRefs(ref, "event");
      expect(find("b").textContent).toBe("2");
      expect(find("input").value).toBe("typed");
      expect(find("details").open).toBe(true);
    });

    test("stays as it is around a component that changes", () => {
      const updated = jest.fn();
      socket.destroyAllViews();
      socket = new LiveSocket("/live", Socket, {
        hooks: { Hook: { updated } },
      });
      view = simulateJoinedView(root, socket);
      start('<details id="details" open phx-hook="Hook">', "</details>");
      find("details").open = false;
      const ref = lock(find("button"));
      update({ c: { 1: { 0: "1" } } });
      expect(find("#component").textContent).toBe("1");
      view.undoRefs(ref, "event");
      expect(find("details").open).toBe(false);
      expect(updated).not.toHaveBeenCalled();
    });

    test.each([false, true])(
      "stays as it is in a component that moves into a new element, locked=%s",
      (isLocked) => {
        const updated = jest.fn();
        socket.destroyAllViews();
        socket = new LiveSocket("/live", Socket, {
          hooks: { Hook: { updated } },
        });
        view = simulateJoinedView(root, socket);
        const wrapped = { 0: 1, s: ["<section>", "</section>"] };
        update({
          0: "0",
          1: 1,
          2: "",
          s: ["<button>", "</button><p>", "</p><div>", "</div>"],
          c: {
            1: {
              0: "0",
              s: ['<div id="component" phx-hook="Hook"><input>', "</div>"],
              r: 1,
            },
          },
        });
        const component = find("#component");
        const ref = isLocked ? lock(find("button")) : null;
        update({ 1: "", 2: wrapped });
        find("input").value = "typed";
        component.setAttribute("data-client", "");
        update({ 1: wrapped, 2: "" });
        if (ref !== null) view.undoRefs(ref, "event");
        expect(find("#component")).toBe(component);
        expect(find("input").value).toBe("typed");
        expect(component.hasAttribute("data-client")).toBe(true);
        expect(updated).not.toHaveBeenCalled();
      },
    );

    test("does not hide a component that changes in an ignored element", () => {
      start('<div id="ignored" phx-update="ignore">', "</div>");
      const ref = lock(find("button"));
      update({ c: { 1: { 0: "1" } } });
      expect(find("#component").textContent).toBe("1");
      view.undoRefs(ref, "event");
      expect(find("#component").textContent).toBe("1");
    });
  });

  describe("applying changes to the linked elements", () => {
    const withComponent = (open: string, close: string) =>
      update({
        0: "0",
        1: 1,
        s: [`<button>`, `</button>${open}`, close],
        c: { 1: component("0") },
      });
    const rows = (ids: string[], deleted: string[] = []) => ({
      k: { ...ids.map((id) => ({ 0: id })), kc: ids.length },
      stream: ["s", ids.map((id) => [id, -1, null, false]), deleted],
    });

    test("an element that client code added next to a component stays", () => {
      withComponent('<div id="around">', "</div>");
      const ref = lock(find("button"));
      update({ c: { 1: { 0: "1" } } });
      const added = document.createElement("i");
      find("#around").append(added);
      update({ c: { 1: { 0: "2" } } });
      view.undoRefs(ref, "event");
      expect(find("#component").textContent).toBe("2");
      expect(find("#around").contains(added)).toBe(true);
    });

    test("a stream item in an ignored element is deleted", () => {
      update({
        0: "0",
        1: { ...rows(["a", "b"]), s: ['<li id="', '"></li>'] },
        s: [
          "<button>",
          '</button><div id="ignored" phx-update="ignore"><ul id="list" phx-update="stream">',
          "</ul></div>",
        ],
      });
      const ref = lock(find("button"));
      update({ 0: "1", 1: rows([], ["a"]) });
      const ids = () => Array.from(find("#list").children, (el: any) => el.id);
      expect(ids()).toEqual(["b"]);
      view.undoRefs(ref, "event");
      expect(ids()).toEqual(["b"]);
    });

    test("a locked component in an ignored element is updated with a reply that changes the element", () => {
      update({
        0: "0",
        1: 1,
        s: [
          '<div id="ignored" phx-update="ignore" data-count="',
          '">',
          "</div>",
        ],
        c: { 1: component("0") },
      });
      const ref = lock(find("#component"));
      update({ c: { 1: { 0: "1" } } });
      expect(find("#component").textContent).toBe("0");
      view.undoRefs(ref, "event", null, () => update({ 0: "1" }));
      expect(find("#ignored").getAttribute("data-count")).toBe("1");
      expect(find("#component").textContent).toBe("1");
    });

    test("client code can reorder stream items and add elements to the stream", () => {
      update({
        0: { ...rows(["a", "b"]), s: ['<li id="', '"></li>'] },
        1: "0",
        s: [
          '<button></button><ul id="list" phx-update="stream">',
          "</ul><p>",
          "</p>",
        ],
      });
      const ref = lock(find("button"));
      update({ 1: "1" });
      find("#list").prepend(find("#b"));
      find("#list").append(document.createElement("hr"));
      update({ 0: rows(["c"]) });
      const children = () =>
        Array.from(find("#list").children, (el: any) => el.id || el.localName);
      expect(children()).toEqual(["b", "a", "c", "hr"]);
      view.undoRefs(ref, "event");
      expect(children()).toEqual(["b", "a", "c", "hr"]);
    });

    test("a callback can change the children of the new element", () => {
      socket.destroyAllViews();
      socket = new LiveSocket("/live", Socket, {
        dom: {
          // Alpine.clone does this to keep its state
          onBeforeElUpdated(from: Element, to: Element) {
            if (from.id !== "around") return;
            to.querySelector("p")!.setAttribute("data-client", "");
            to.querySelector("i")!.remove();
            to.prepend(document.createElement("hr"));
          },
        },
      });
      view = simulateJoinedView(root, socket);
      update({
        0: "0",
        s: ['<button></button><div id="around"><p>', "</p><i></i></div>"],
      });
      const ref = lock(find("button"));
      update({ 0: "1" });
      view.undoRefs(ref, "event");
      expect(find("#around").innerHTML).toBe('<hr><p data-client="">1</p>');
    });

    test("a hook sees the new children before the update", () => {
      const seen: string[] = [];
      socket.destroyAllViews();
      socket = new LiveSocket("/live", Socket, {
        hooks: {
          Hook: {
            beforeUpdate(this: any, to: Element) {
              seen.push(`${this.el.textContent} to ${to.textContent}`);
            },
            updated(this: any) {
              seen.push(this.el.textContent);
            },
          },
        },
      });
      view = simulateJoinedView(root, socket);
      update({
        0: "0",
        s: [
          '<button></button><div id="around" phx-hook="Hook"><p>',
          "</p></div>",
        ],
      });
      const ref = lock(find("button"));
      update({ 0: "1" });
      view.undoRefs(ref, "event");
      expect(seen).toEqual(["0 to 1", "1"]);
    });

    test("a colon in an HTML attribute does not imply a namespace", () => {
      update({
        0: "first",
        s: ['<button></button><span x-bind:class="', '"></span>'],
      });
      const ref = lock(find("button"));
      update({ 0: "second" });
      view.undoRefs(ref, "event");
      expect(find("span").getAttribute("x-bind:class")).toBe("second");
    });

    test("a child becomes the parent of its old parent", () => {
      update({
        0: '<div id="a"><div id="b">old</div></div>',
        s: ["<button></button>", ""],
      });
      const a = find("#a");
      const b = find("#b");
      const ref = lock(find("button"));
      update({ 0: '<div id="b"><div id="a">new</div></div>' });
      view.undoRefs(ref, "event");
      expect(find("#b")).toBe(b);
      expect(find("#b > #a")).toBe(a);
      expect(a.textContent).toBe("new");
    });

    test("options inside a select wait for their own locks", () => {
      update({
        0: "a",
        1: "b",
        2: "c",
        s: [
          '<select><optgroup label="group"><option id="a">',
          '</option></optgroup><option id="b">',
          '</option><option id="c">',
          "</option></select>",
        ],
      });
      const first = lock(find("#a"));
      const second = lock(find("#b"));
      update({ 0: "A", 1: "B", 2: "C" });
      expect(find("select").textContent).toBe("abC");
      view.undoRefs(first, "event");
      expect(find("select").textContent).toBe("AbC");
      update({ 1: "new" });
      expect(find("select").textContent).toBe("AbC");
      view.undoRefs(second, "event");
      expect(find("select").textContent).toBe("AnewC");
    });

    const portal = (tag: string, content: string) =>
      `<template id="pt" data-phx-portal="#target"><${tag} id="wrapper">${content}</${tag}></template>`;

    test("a portal with a select wrapper keeps its options", () => {
      update({
        0: portal("select", "<option>old</option>"),
        s: ["<button></button>", ""],
      });
      const ref = lock(find("button"));
      update({ 0: portal("select", "<option>new</option>") });
      view.undoRefs(ref, "event");
      expect(find("#target select").value).toBe("new");
    });

    test("a portal can change its wrapper tag without duplicating its content", () => {
      update({
        0: portal("div", '<b id="child">old</b>'),
        s: ["<button></button>", ""],
      });
      const child = find("#child");
      const ref = lock(find("button"));
      update({ 0: portal("section", '<b id="child">new</b>') });
      view.undoRefs(ref, "event");
      expect(document.querySelectorAll("#wrapper")).toHaveLength(1);
      expect(find("#target > section > #child")).toBe(child);
      expect(child.textContent).toBe("new");
    });

    test("a new portal wrapper keeps rows omitted from the update", () => {
      update({
        0: "div",
        1: { ...rows(["a"]), s: ['<li id="', '"></li>'] },
        2: "div",
        s: [
          '<button></button><template id="pt" data-phx-portal="#target"><',
          ' id="wrapper"><ul id="items" phx-update="stream">',
          "</ul></",
          "></template>",
        ],
      });
      const row = find("#a");
      const ref = lock(find("button"));
      update({ 0: "section", 1: rows(["b"]), 2: "section" });
      view.undoRefs(ref, "event");
      expect(find("#target section #a")).toBe(row);
      expect(find("#target section #b")).not.toBeNull();
    });

    test("form fields and namespaced attributes follow the server", () => {
      const fields = (value: string, checked: string) => ({
        0: `<option value="a">a</option><option value="b"${value === "b" ? " selected" : ""}>b</option>`,
        1: value,
        2: checked,
        3: value,
      });
      update({
        ...fields("a", ""),
        s: [
          "<button></button><select>",
          "</select><textarea>",
          '</textarea><input type="checkbox"',
          '><svg><use xlink:href="#',
          '"></use></svg>',
        ],
      });
      const ref = lock(find("button"));
      update(fields("b", " checked"));
      view.undoRefs(ref, "event");
      expect(find("select").value).toBe("b");
      expect(find("textarea").value).toBe("b");
      expect(find("input").checked).toBe(true);
      const xlink = "http://www.w3.org/1999/xlink";
      expect(find("use").getAttributeNS(xlink, "href")).toBe("#b");
    });
  });

  // The portal contains <p><b> and a component. It is on its own, or in #around.
  describe.each([false, true])(
    "a portal, inside of an element=%s",
    (inside) => {
      const portal = {
        0: "0",
        1: 1,
        s: [
          '<template id="portal" data-phx-portal="#target"><div id="content"><p><b>',
          "</b></p>",
          "</div></template>",
        ],
      };
      const state = () =>
        ["p", "#component", "em"].map((el) => find(el).textContent).join(" ");

      beforeEach(() => {
        const around = inside
          ? ['<div id="around"><i></i>', "</div><em>"]
          : ['<div id="around"></div>', "<em>"];
        update({
          0: portal,
          1: "0",
          s: [...around, "</em>"],
          c: { 1: component("0") },
        });
      });

      test.each([
        ["#content p", "0 0 1", "0 1 0"],
        ["#content p b", "0 0 1", "0 1 0"],
        ["#content", "0 0 1", "0 0 0"],
        ["#component", "1 0 1", "0 0 0"],
        ["#around", inside ? "0 0 1" : "1 0 1", inside ? "0 0 0" : "0 1 0"],
      ])(
        "updates wait for a lock on %s",
        (selector, afterView, afterComponent) => {
          const first = lock(find(selector));
          update({ 0: { 0: "1" }, 1: "1" });
          expect(state()).toBe(afterView);
          view.undoRefs(first, "event");
          expect(state()).toBe("1 0 1");

          update({ 0: { 0: "0" }, 1: "0" });
          const second = lock(find(selector));
          update({ c: { 1: { 0: "1" } } });
          expect(state()).toBe(afterComponent);
          view.undoRefs(second, "event");
          expect(state()).toBe("0 1 0");
          expect(document.querySelectorAll("#content")).toHaveLength(1);
        },
      );
    },
  );
});
