import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("components hidden from ordinary DOM queries", () => {
  let socket: LiveSocket;
  let view: any;
  let calls: { event: string; cids: number[]; resolve: (value: any) => void }[];
  const by = (id: string) => document.getElementById(id);
  const update = (diff: object) => view.update(diff, []);
  const flush = async () => {
    for (const call of calls) {
      call.resolve({ type: "ok", resp: { cids: call.cids } });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const destroyed = calls
      .filter((c) => c.event === "cids_destroyed")
      .flatMap((c) => c.cids);
    calls = [];
    return destroyed;
  };
  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
    const el = rootContainer("");
    el.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(el, socket);
    calls = [];
    view.pushWithReply = (_ref: any, event: string, { cids }: any) =>
      new Promise((resolve) => calls.push({ event, cids, resolve }));
  });
  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });
  test.each(["move", "delete", "unrelated"])(
    "a component initially in a plain template on join (%s)",
    async (mode) => {
      view.onJoin({
        rendered: {
          0: 1,
          1: "",
          2: "a",
          s: [
            '<template id="slot">',
            '</template><aside id="visible">',
            '</aside><b id="tick">',
            "</b>",
          ],
          c: {
            1: { 0: "card", r: 1, s: ['<article id="card">', "</article>"] },
          },
        },
        liveview_version: socket.version(),
      });
      const read = () =>
        (by("slot") as HTMLTemplateElement).content.firstElementChild
          ?.textContent;
      expect(read()).toBe("card");
      expect(await flush()).toEqual([]);
      if (mode === "unrelated") {
        update({ 2: "b" });
        expect(read()).toBe("card");
        return;
      }
      if (mode === "delete") {
        update({ 0: "" });
        expect(await flush()).toEqual([1]);
        return;
      }
      update({ 0: "", 1: 1 });
      expect(by("visible")?.textContent).toBe("card");
      expect(await flush()).toEqual([]);
    },
  );
  test.each(["inline", "nested-template"])(
    "a child removed by send_update on a hidden parent (%s)",
    async (mode) => {
      const slot =
        mode === "inline"
          ? ['<article id="parent">', "</article>"]
          : [
              '<article id="parent"><template id="nested">',
              "</template></article>",
            ];
      update({
        0: 1,
        s: ['<template id="slot">', "</template>"],
        c: {
          1: { 0: 2, r: 1, s: slot },
          2: { 0: "item", r: 1, s: ['<div id="kid">', "</div>"] },
        },
      });
      expect(await flush()).toEqual([]);
      update({ c: { 1: { 0: "" } } });
      expect(await flush()).toEqual([2]);
    },
  );
  test("a template tag in a foreign namespace cannot break cleanup elsewhere", async () => {
    update({
      0: 1,
      s: ['<svg><template id="tpl"></template></svg><aside>', "</aside>"],
      c: { 1: { 0: "visible", r: 1, s: ['<p id="card">', "</p>"] } },
    });
    update({ 0: "" });
    expect(await flush()).toEqual([1]);
  });
  test.each(["inline", "in-template"])(
    "a hidden, rejoined CID is released without another c diff (%s)",
    async (mode) => {
      update({ 0: "", s: ['<div id="ig" phx-update="ignore">', "</div>"] });
      const s =
        mode === "inline"
          ? ['<div id="ig" phx-update="ignore">', "</div>"]
          : [
              '<div id="ig" phx-update="ignore"><template>',
              "</template></div>",
            ];
      view.onJoin({
        rendered: {
          0: 1,
          s,
          c: { 1: { 0: "body", r: 1, s: ['<div id="kid">', "</div>"] } },
        },
        liveview_version: socket.version(),
      });
      expect(by("kid")).toBeNull();
      update({ 0: "" });
      expect(await flush()).toEqual([1]);
    },
  );
  test("stream inside hidden component", async () => {
    update({
      0: 1,
      s: ['<template id="tpl">', "</template>"],
      c: {
        1: {
          0: {
            k: { 0: { 0: "rows-1", 1: 2 }, kc: 1 },
            stream: ["0", [["rows-1", -1, null, false]], []],
            s: ['<article id="', '">', "</article>"],
          },
          r: 1,
          s: ['<section id="rows" phx-update="stream">', "</section>"],
        },
        2: { 0: "kid", r: 1, s: ['<b id="kid">', "</b>"] },
      },
    });
    expect(
      (by("tpl") as HTMLTemplateElement).content.querySelector("#kid")
        ?.textContent,
    ).toBe("kid");
    expect(await flush()).toEqual([]);
    update({ 0: "" });
    expect((await flush()).sort()).toEqual([1, 2]);
  });
  test("an unrelated diff leaves unchanged function components in templates alone", async () => {
    update({
      0: { 0: "content", s: ['<div id="function">', "</div>"], r: 1 },
      1: "before",
      s: ['<template id="tpl">', "</template><aside>", "</aside>"],
    });
    const read = () =>
      (by("tpl") as HTMLTemplateElement).content.firstElementChild?.textContent;
    expect(read()).toBe("content");
    update({ 1: "after" });
    expect(read()).toBe("content");
  });
});
