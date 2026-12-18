import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

// A locked element holds back the updates for its own content. LiveComponents
// and streams in it are not held back.
describe("updates for a locked element", () => {
  let socket: LiveSocket;
  let view: any;
  let pushes: { event: string; cids: number[] }[];

  // form: text, function component, LiveComponent, stream. Then a text outside.
  const STATICS = [
    '<form id="form"><p>',
    "</p>",
    "",
    '<ul id="list" phx-update="stream">',
    '</ul></form><section id="outside">',
    "</section>",
  ];
  const badge = (text: string) => ({ 0: text, s: ["<em>", "</em>"], r: 1 });
  const component = (id: string, text: string) => ({
    0: text,
    s: [`<div id="${id}">`, "</div>"],
    r: 1,
  });
  const items = (...ids: string[]) => ({
    k: { ...ids.map((id) => ({ 0: id })), kc: ids.length },
    stream: ["list", ids.map((id) => [id, -1, null, false]), []],
    s: ['<li id="', '"></li>'],
  });
  const update = (diff: object) => view.update(diff, []);
  const lock = (id: string): number => {
    const { ref } = view;
    const el = document.getElementById(id)!;
    view.putRef([{ el, lock: true, loading: true }], "event", "click");
    return ref;
  };
  const form = () => document.getElementById("form")!.innerHTML;
  const text = (selector: string) =>
    document.querySelector(selector)!.textContent;

  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
    const root = rootContainer("");
    root.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(root, socket);
    pushes = [];
    jest
      .spyOn(view, "pushWithReply")
      .mockImplementation((_refGenerator: any, event: any, payload: any) => {
        pushes.push({ event, cids: payload.cids });
        return new Promise(() => {});
      });
    update({
      0: "0",
      1: badge("0"),
      2: 1,
      3: items("a"),
      4: "0",
      c: { 1: component("item", "0") },
      s: STATICS,
    });
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  test("apply when the element is unlocked", () => {
    const before = form();
    const ref = lock("form");
    update({ 0: "1", 4: "1" });
    update({ 0: "2", 4: "2" });
    expect(form()).toBe(before);
    expect(text("#outside")).toBe("2");
    view.undoRefs(ref, "event");
    expect(text("form > p")).toBe("2");
  });

  test("include a function component that a later update skips", () => {
    const ref = lock("form");
    update({ 1: { 0: "1" } });
    // the server did not change the function component, so the HTML leaves it out
    update({ 0: "2" });
    expect(text("em")).toBe("0");
    view.undoRefs(ref, "event");
    expect(text("em")).toBe("1");
    expect(text("form > p")).toBe("2");
  });

  test("do not wait for a LiveComponent", () => {
    lock("form");
    update({ c: { 1: { 0: "1" } } });
    expect(text("#item")).toBe("1");
    update({ 0: "2", c: { 1: { 0: "2" } } });
    expect(text("#item")).toBe("2");
    expect(text("form > p")).toBe("0");
  });

  test("do not wait for a stream", () => {
    const ref = lock("form");
    update({ 0: "1", 3: items("b") });
    expect(text("form > p")).toBe("0");
    const ids = () =>
      Array.from(document.querySelectorAll("li"), (li) => li.id);
    expect(ids()).toEqual(["a", "b"]);
    view.undoRefs(ref, "event");
    expect(ids()).toEqual(["a", "b"]);
    expect(text("form > p")).toBe("1");
  });

  test("remove a LiveComponent right away", () => {
    const ref = lock("form");
    update({ 0: "1", 2: "" });
    expect(document.getElementById("item")).toBeNull();
    expect(pushes).toEqual([{ event: "cids_will_destroy", cids: [1] }]);
    expect(text("form > p")).toBe("0");
    view.undoRefs(ref, "event");
    expect(text("form > p")).toBe("1");
    expect(pushes).toHaveLength(1);
  });

  test("move a LiveComponent out right away", () => {
    lock("form");
    update({
      0: "1",
      2: "",
      4: { 0: 1, s: ["<span>", "</span>"] },
    });
    expect(text("#outside #item")).toBe("0");
    expect(pushes).toEqual([]);
    expect(text("form > p")).toBe("0");
  });

  test("apply when the server adds a LiveComponent", () => {
    lock("form");
    update({ 0: "1" });
    expect(text("form > p")).toBe("0");
    update({
      0: "2",
      2: { 0: 1, 1: 2, s: ["", "", ""] },
      c: { 2: component("other", "new") },
    });
    expect(text("#other")).toBe("new");
    expect(text("form > p")).toBe("2");
    // the element is still locked
    update({ 0: "3" });
    expect(text("form > p")).toBe("2");
  });

  test("wait for a locked element around the unlocked one", () => {
    update({ 1: { 0: "", s: ['<em id="inner">', "</em>"], r: 1 } });
    const inner = lock("inner");
    update({ 1: { 0: "1" } });
    const outer = lock("form");
    update({ 0: "2" });
    view.undoRefs(inner, "event");
    expect(text("#inner")).toBe("");
    view.undoRefs(outer, "event");
    expect(text("#inner")).toBe("1");
    expect(text("form > p")).toBe("2");
    expect(document.querySelector("[data-phx-ref-src]")).toBeNull();
  });
});
