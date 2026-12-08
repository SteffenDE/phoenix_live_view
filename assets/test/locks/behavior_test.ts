import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import DOMPatch from "phoenix_live_view/dom_patch";
import { rootContainer, simulateJoinedView } from "../test_helpers";

// Laws that the random sessions in locks_test.ts don't cover, see LAWS.md.
describe("locked elements", () => {
  let socket: LiveSocket;
  let root: HTMLElement;
  let view: any;
  let calls: string[];

  const find = <T extends Element = HTMLElement>(selector: string): T =>
    document.querySelector<T>(selector)!;
  const lock = (selector: string): number => {
    const ref = view.ref;
    view.putRef(
      [{ el: find(selector), lock: true, loading: true }],
      "event",
      "click",
    );
    return ref;
  };
  const ack = (ref: number) => view.undoRefs(ref, "event");
  const patch = (html: string) =>
    view.performPatch(
      new DOMPatch(view, view.el, `<div>${html}</div>`, new Set(), null),
      false,
    );
  const start = (html: string) => {
    calls = [];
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
    patch(html);
  };

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  test("don't need an id", () => {
    start("<p>0</p><button>0</button>");
    const button = find("button");
    const ref = lock("button");
    patch("<p>1</p><button>1</button><i>new</i>");
    patch("<p>2</p><button>2</button><i>new</i>");
    expect(root.textContent).toBe("20new");
    ack(ref);
    expect(root.textContent).toBe("22new");
    expect(find("button")).toBe(button);
  });

  test.failing("freeze a focused input, also with phx-patch-focused", () => {
    start('<input id="input" value="0">');
    const input = find<HTMLInputElement>("#input");
    input.focus();
    input.value = "typed";
    const first = lock("#input");
    patch('<input id="input" value="1" class="new">');
    expect(input.className).toBe("phx-click-loading");
    ack(first);
    expect(input.className).toBe("new");
    expect(input.value).toBe("typed");

    const second = lock("#input");
    patch('<input id="input" value="2" phx-patch-focused>');
    expect(input.value).toBe("typed");
    ack(second);
    expect(input.value).toBe("2");
    expect(document.activeElement).toBe(input);
  });

  test("keep text that is typed while an unrelated part is updated", () => {
    start('<form id="form"><input id="input"></form><p id="text">0</p>');
    const ref = lock("#form");
    patch('<form id="form"><input id="input"></form><p id="text">1</p>');
    ack(ref);
    const other = lock("#text");
    find<HTMLInputElement>("#input").value = "typed";
    patch(
      '<form id="form" data-phx-skip data-phx-id="x"></form><p id="text">2</p>',
    );
    ack(other);
    expect(find<HTMLInputElement>("#input").value).toBe("typed");
    expect(find("#text").textContent).toBe("2");
  });

  test("run hooks once, when the change is visible", () => {
    const hook = (id: string, text: string) =>
      `<b id="${id}" phx-hook="Hook">${text}</b>`;
    start(`<div id="lock">${hook("a", "0")}${hook("b", "0")}</div>`);
    expect(calls.splice(0)).toEqual(["mounted a", "mounted b"]);
    const ref = lock("#lock");
    patch(`<div id="lock">${hook("a", "1")}</div>`);
    patch(`<div id="lock">${hook("a", "2")}${hook("c", "2")}</div>`);
    expect(calls).toEqual([]);
    ack(ref);
    expect(calls.sort()).toEqual(
      ["beforeUpdate a", "updated a", "destroyed b", "mounted c"].sort(),
    );
  });

  test("keep the element and its hook while hidden", () => {
    const hook = (text: string) => `<b id="b" phx-hook="Hook">${text}</b>`;
    start(`<div id="a"></div>${hook("0")}`);
    calls = [];
    const el = find("#b");
    const first = lock("#a");
    const second = lock("#b");
    patch(`<div id="a">${hook("1")}</div>`);
    expect(find("#b")).toBeNull();
    ack(first);
    expect(find("#a > #b")).toBe(el);
    expect(el.textContent).toBe("0");
    expect(calls).toEqual([]);
    ack(second);
    expect(find("#a > #b")).toBe(el);
    expect(el.textContent).toBe("1");
    expect(calls).toEqual(["beforeUpdate b", "updated b"]);
  });

  test("destroy the hook if the server removes a hidden element", () => {
    const hook = '<b id="b" phx-hook="Hook"></b>';
    start(`<div id="a"></div>${hook}`);
    calls = [];
    const ref = lock("#a");
    lock("#b");
    patch(`<div id="a">${hook}</div>`);
    expect(calls).toEqual([]);
    patch('<div id="a"></div>');
    expect(calls).toEqual(["destroyed b"]);
    ack(ref);
    expect(find("#b")).toBeNull();
  });

  test("keep content with phx-update=ignore", () => {
    const html = (text: string) =>
      `<div id="lock"><p>${text}</p><div id="ignored" phx-update="ignore" data-text="${text}">server</div></div>`;
    start(html("0"));
    const ref = lock("#lock");
    patch(html("1"));
    find("#ignored").innerHTML = "<i>client</i>";
    patch(html("2"));
    ack(ref);
    expect(find("#lock > p").textContent).toBe("2");
    expect(find("#ignored").innerHTML).toBe("<i>client</i>");
    expect(find("#ignored").dataset.text).toBe("2");
  });

  test.each([
    ["append", "abc"],
    ["prepend", "cab"],
  ])("freeze containers with phx-update=%s", (update, expected) => {
    const html = (...items: string[][]) =>
      `<div id="list" phx-update="${update}">${items
        .map(([id, text]) => `<p id="${id}">${text}</p>`)
        .join("")}</div>`;
    start(html(["a", "a"], ["b", "b"]));
    const ref = lock("#list");
    // the server sends an existing item after a new one
    patch(html(["c", "c"], ["a", "a"]));
    expect(find("#list").textContent).toBe("ab");
    ack(ref);
    expect(find("#list").textContent).toBe(expected);

    // the same without a lock
    patch("");
    patch(html(["a", "a"], ["b", "b"]));
    patch(html(["c", "c"], ["a", "a"]));
    expect(find("#list").textContent).toBe(expected);
  });

  test("keep elements if client code changed their id", () => {
    const html = (text: string) =>
      `<p id="lock">${text}</p><b data-phx-id="m1">${text}</b>`;
    start(html("0"));
    const el = find("b");
    view.liveSocket.js().setAttribute(el, "id", "client");
    const ref = lock("#lock");
    patch(html("1"));
    expect(find("b")).toBe(el);
    expect(el.textContent).toBe("1");
    ack(ref);
    expect(find("b")).toBe(el);
  });

  // portals are updated immediately, see "Limits" in LAWS.md
  test.failing("freeze portals inside of them", () => {
    const html = (text: string) =>
      `<div id="lock"><template id="portal" data-phx-portal="#target"><p id="content">${text}</p></template></div><i>${text}</i>`;
    const target = document.createElement("div");
    target.id = "target";
    socket = new LiveSocket("/live", Socket);
    root = rootContainer("");
    root.setAttribute("data-phx-session", "session");
    document.body.append(target);
    view = simulateJoinedView(root, socket);
    patch(html("0"));
    const content = find("#target > #content");
    expect(content.textContent).toBe("0");

    const outer = lock("#lock");
    patch(html("1"));
    expect(content.textContent).toBe("0");
    expect(find("i").textContent).toBe("1");
    ack(outer);
    expect(content.textContent).toBe("1");

    const inner = lock("#content");
    patch(html("2"));
    expect(content.textContent).toBe("1");
    ack(inner);
    expect(content.textContent).toBe("2");
    expect(find("#target > #content")).toBe(content);
  });

  test("don't freeze nested LiveViews", () => {
    const child =
      '<div id="child" data-phx-session="child" data-phx-parent-id="root" data-phx-root-id="root"></div>';
    start(`<div id="lock">${child}<p>0</p></div>`);
    const parentView = view;
    const childView: any = simulateJoinedView(find("#child"), socket);
    const ref = lock("#lock");
    view = childView;
    patch("<b>child 1</b>");
    expect(find("#child").innerHTML).toBe("<b>child 1</b>");
    view = parentView;
    patch(`<div id="lock">${child}<p>1</p></div>`);
    view = childView;
    patch("<b>child 2</b>");
    view = parentView;
    ack(ref);
    expect(find("#lock").textContent).toBe("child 21");
  });

  test("don't create a copy of the page if nothing is locked", () => {
    start("<p>0</p>");
    const clone = jest.spyOn(Node.prototype, "cloneNode");
    patch("<p>1</p>");
    expect(clone).not.toHaveBeenCalled();
    clone.mockRestore();
  });
});
