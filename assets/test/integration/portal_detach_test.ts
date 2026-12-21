import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("portal and stream lifetimes while detached", () => {
  let socket: LiveSocket, view: any;
  let reports: number[][], events: string[];
  const by = (id: string) => document.getElementById(id)!;
  const update = (diff: object) => view.update(diff, []);
  const hold = (id: string) =>
    view.putRef(
      [{ el: by(id), lock: true, loading: true }],
      "event",
      "click",
    )[0];
  const ack = (ref: number) => view.undoRefs(ref, "event");
  const portal = (content: number) => ({
    0: content,
    s: [
      '<template id="row" data-phx-portal="#target"><div id="wrap">',
      "</div></template>",
    ],
  });
  const rows = (items: string[], ref = "0", deletes: string[] = []) => ({
    k: { ...items.map((id) => ({ 0: id })), kc: items.length },
    stream: [ref, items.map((id) => [id, -1, null, false]).reverse(), deletes],
  });
  const row = (ref: string) => ({
    k: { 0: { 0: portal(1) }, kc: 1 },
    stream: [ref, [["row", -1, null, false]], []],
  });
  const card = () => ({
    0: "details",
    r: 1,
    s: ['<p id="card" phx-hook="Card">', "</p>"],
  });

  beforeEach(() => {
    reports = [];
    events = [];
    socket = new LiveSocket("/live", Socket, {
      hooks: {
        Card: {
          mounted() {
            events.push("mount");
          },
          destroyed() {
            events.push("destroy");
          },
        },
      },
    });
    const el = rootContainer("");
    el.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(el, socket);
    view.pushWithReply = (_ref: any, event: string, payload: any) => {
      if (event === "cids_will_destroy") reports.push(payload.cids);
      return new Promise(() => {});
    };
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  // Imagine the following DOM and sequence of events:
  //   1. `#list` (plain or stream) is locked by an in-flight event.
  //   2. A diff inserts `<template id="row" data-phx-portal="#target">` carrying
  //      LiveComponent 1 into `#list`. Because `#list` is locked, the portal
  //      never reaches the live page and only exists inside `ViewClone`.
  //   3. Before `#list` unlocks, a second diff removes `#row` (via delete,
  //      stream reset, or plain replacement).
  //   4. `patchClone` must scan inside discarded portal `<template>` contents
  //      so component 1 is reported in `cids_will_destroy` instead of leaking
  //      on the server.
  test.each(["delete", "reset", "plain"])(
    "report a never-visible portal component removed by a later diff (%s)",
    (op) => {
      const plain = op === "plain";
      const open = plain
        ? '<div id="list">'
        : '<div id="list" phx-update="stream">';
      update({
        0: plain ? "" : { ...rows([]), s: ["", ""] },
        s: ['<div id="target"></div>' + open, "</div>"],
      });
      const ref = hold("list");
      update({ 0: plain ? portal(1) : row("0"), c: { 1: card() } });
      expect(by("card")).toBeNull();
      const clear =
        op === "reset"
          ? { k: { kc: 0 }, stream: ["0", [], [], true] }
          : rows([], "0", ["row"]);
      update({ 0: plain ? "" : clear });
      ack(ref);
      expect(events).toEqual([]);
      expect(reports.flat()).toEqual([1]);
    },
  );

  // Imagine the following DOM and sequence of events:
  //   1. Stream `#from` holds a streamed portal `<template id="row" data-phx-portal="#target">`
  //      whose teleported content `#wrap` contains a hooked LiveComponent `#card`
  //      (or nested LiveView).
  //   2. Destination stream `#to` is locked.
  //   3. A single diff deletes `#row` from `#from` and inserts it into `#to`.
  //      `ViewClone.park` parks `#row` itself (the `<template>` is the parked root).
  //   4. `removeUnusedPortals` must recognize a parked root that IS a portal
  //      `<template>` (not only descendants of parked roots), otherwise it tears
  //      down `#wrap`, destroying hooks and nested LiveViews inside the portal.
  test("keep a hook when its portal template is the row waiting for a locked destination", () => {
    update({
      0: { ...row("0"), s: ["", ""] },
      1: { ...rows([], "1"), s: ["", ""] },
      s: [
        '<div id="target"></div><div id="from" phx-update="stream">',
        '</div><div id="to" phx-update="stream">',
        "</div>",
      ],
      c: { 1: card() },
    });
    const old = by("card");
    expect(events).toEqual(["mount"]);
    const ref = hold("to");
    update({ 0: rows([], "0", ["row"]), 1: row("1") });
    ack(ref);
    expect(by("card")).toBe(old);
    expect(by("row").parentElement).toBe(by("to"));
    expect(events).toEqual(["mount"]);
    expect(reports).toEqual([]);
  });

  // Imagine the following DOM and sequence of events (no lock involved):
  //   1. LiveComponent 1 (`<article id="host">`) is removed from `#from` and
  //      waits in `pendingRemoval` while `cids_will_destroy` is in flight.
  //   2. Before destruction is confirmed, a component-only diff updates
  //      component 1 to render a brand-new child component 2 containing a
  //      stream `#comments` (`["a", "b"]`) — either replacing component 1's
  //      root tag (`<article>` -> `<main>`) or placing component 2 inside a
  //      portal `<template>`.
  //   3. A later diff returns component 1 inside `#to`.
  //   4. `patchWaiting` must re-scope detached stream lookups to the morphed
  //      replacement root and search `DOM.portalRoots(targetContainer)` so
  //      `#comments` receives `["a", "b"]` when component 1 returns.
  test.each(["new root", "portal", "same root"])(
    "deliver new stream rows sent while the parent is waiting for its destruction reply (%s)",
    (kind) => {
      const parent = (content: object | number | string, tag = "article") => ({
        0: content,
        r: 1,
        s: ["<" + tag + ' id="host">', "</" + tag + ">"],
      });
      update({
        0: 1,
        1: "",
        s: [
          '<div id="target"></div><section id="from">',
          '</section><section id="to">',
          "</section>",
        ],
        c: { 1: parent("") },
      });
      update({ 0: "" });
      expect(reports.flat()).toContain(1);
      // The edit introduces a brand new component and its initial stream.
      // None of the expected rows needs to survive from before the gap.
      const host = parent(
        kind === "portal" ? portal(2) : 2,
        kind === "new root" ? "main" : "article",
      );
      update({
        c: {
          1: host,
          2: {
            0: { ...rows(["a", "b"], "2-0"), s: ['<li id="', '">item</li>'] },
            r: 1,
            s: [
              '<div id="card"><ul id="comments" phx-update="stream">',
              "</ul></div>",
            ],
          },
        },
      });
      update({ 1: 1 });
      expect(by("host").parentElement).toBe(by("to"));
      expect(Array.from(by("comments").children, (el) => el.id)).toEqual([
        "a",
        "b",
      ]);
    },
  );
});
