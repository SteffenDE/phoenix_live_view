import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("component patches inside nested locks", () => {
  let socket: LiveSocket;
  let root: HTMLElement;
  let view: any;

  const find = (selector: string) => root.querySelector(selector)!;
  const component = (label: string) => ({
    c: { 1: { 0: label, s: ['<div id="component">', "</div>"], r: 1 } },
  });
  const lock = (el: Element, ref: number) => {
    el.setAttribute("data-phx-ref-src", root.id);
    el.setAttribute("data-phx-ref-lock", String(ref));
    el.setAttribute("data-phx-ref-loading", String(ref));
  };

  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
    root = rootContainer("");
    root.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(root, socket);
    view.update(
      {
        0: 1,
        s: ['<div id="outer"><div id="inner">', "</div></div>"],
        ...component("old"),
      },
      [],
    );
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  // Imagine the following DOM and sequence of events:
  //   `<div id="outer"><div id="inner"><div id="component" data-phx-component="1">old</div></div></div>`
  //   1. Both `#outer` and `#inner` are locked (ref 0).
  //   2. A full diff removes `#component` from `#inner`. Because `#outer` is
  //      locked, `#component` stays visible on screen ("old") while `#outer`'s
  //      held pending `toEl` omits it.
  //   3. Before ref 0 unlocks, a targeted component-only diff arrives for CID 1
  //      ("new"). Even though `#component` is still on the frozen live DOM, we
  //      must NOT apply "new" to it (and must call `resetRender(1)` in case it
  //      comes back later).
  //   4. Ref 0 unlocks -> `#outer`'s pending `toEl` removes `#component`.
  test("ignores a component diff if the server already removed the component", () => {
    lock(find("#outer"), 0);
    lock(find("#inner"), 0);
    view.update({ 0: "" }, []);
    view.update(component("new"), []);
    expect(find("#component").textContent).toBe("old");
    view.undoRefs(0, "hold");
    expect(find("#component")).toBeNull();
  });

  // Imagine the following DOM and sequence of events:
  //   `<div id="outer"><div id="inner"><div id="component" data-phx-component="1">old</div></div></div>`
  //   1. `#outer` is locked by `outerRef`, `#inner` by `innerRef` (and
  //      optionally `#component` itself by `innerRef`).
  //   2. Two consecutive component-only diffs update CID 1: `"old" -> "first" -> "new"`.
  //      While any ancestor lock is held, the live `#component` stays `"old"`.
  //   3. Ref 0 unlocks first. If `outerRef !== innerRef`, the remaining lock
  //      still holds `#component` at `"old"`.
  //   4. Ref 1 unlocks -> the same `#component` DOM node is morphed in place to
  //      `"new"` and no stray `data-phx-ref-lock` remains.
  for (const lockComponent of [false, true]) {
    test.each([
      [0, 0],
      [0, 1],
      [1, 0],
    ])(
      `defers component patches (component locked=${lockComponent}, refs=%i/%i)`,
      (outerRef, innerRef) => {
        const el = find("#component");
        lock(find("#outer"), outerRef);
        lock(find("#inner"), innerRef);
        if (lockComponent) lock(el, innerRef);
        view.update(component("first"), []);
        view.update({ c: { 1: { 0: "new" } } }, []);
        expect(el.textContent).toBe("old");
        view.undoRefs(0, "hold");
        if (outerRef !== innerRef) expect(el.textContent).toBe("old");
        view.undoRefs(1, "hold");
        expect(find("#component")).toBe(el);
        expect(el.textContent).toBe("new");
        expect(find("[data-phx-ref-lock]")).toBeNull();
      },
    );
  }
});
