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

  test("component-only diffs skip unrelated branches and retry earlier locked components", () => {
    update({
      0: 1,
      1: 2,
      s: ["<main><aside></aside><section>", "</section>", "</main>"],
      c: {
        1: component("first"),
        2: { 0: "second", s: ['<div id="other">', "</div>"], r: 1 },
      },
    });
    const ref = lock(find("#component"));
    update({ c: { 1: { 0: "waiting" } } });
    // This marker makes a patch to the unrelated branch observable.
    find("aside").textContent = "untouched";
    update({ c: { 2: { 0: "ready" } } });
    expect(find("#component").textContent).toBe("first");
    expect(find("#other").textContent).toBe("ready");
    expect(find("aside").textContent).toBe("untouched");
    view.undoRefs(ref, "event");
    expect(find("#component").textContent).toBe("waiting");
    expect(find("aside").textContent).toBe("untouched");
  });

  test("a view diff widens the patch until the copy is discarded", () => {
    update({
      0: "old",
      1: 1,
      s: ["<button>", "</button>", ""],
      c: { 1: component("first") },
    });
    const ref = lock(find("button"));
    update({ c: { 1: { 0: "second" } } });
    update({ 0: "new" });
    update({ c: { 1: { 0: "third" } } });
    expect(find("button").textContent).toBe("old");
    view.undoRefs(ref, "event");
    expect(find("button").textContent).toBe("new");
    expect(find("#component").textContent).toBe("third");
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
