import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import {
  rootContainer,
  simulateJoinedView,
  stubChannel,
} from "../test_helpers";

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
  //      `cids_will_destroy` is in flight.
  //   2. Before destruction is confirmed, a component-only diff updates
  //      component 1 to render a brand-new child component 2 containing a
  //      stream `#comments` (`["a", "b"]`) — either replacing component 1's
  //      root tag (`<article>` -> `<main>`) or placing component 2 inside a
  //      portal `<template>`.
  //   3. A later diff returns component 1 inside `#to`.
  //   4. Because `Rendered` retains component 2's stream op until component 1
  //      is rendered in full on return, `#comments` receives `["a", "b"]`.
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

  // Codex R4 #4:
  // Imagine a portal `<template id="row" data-phx-portal="#target">` inside
  // `#from` wrapping a hooked LiveComponent `#card` (with a stream or child
  // LiveView), and an empty locked `#to`.
  //   1. One diff `{0: "", 1: 1}` removes the portal (directly or via an
  //      enclosing parent) and moves unchanged CID 1 into locked `#to`.
  //   2. Before tearing down the removed portal wrapper `#wrap`, `ViewClone.park`
  //      must extract `#card` so its hook (and nested LiveView) stays mounted
  //      through the move and unlock.
  test.each(["direct", "parent"])(
    "Codex R4 #4: moving a hooked component out of a portal into a locked destination keeps its hook (%s removal)",
    (kind) => {
      const wrapped =
        kind === "parent"
          ? { 0: portal(1), s: ['<div id="holder">', "</div>"] }
          : portal(1);
      update({
        0: wrapped,
        1: "",
        s: [
          '<div id="target"></div><section id="from">',
          '</section><section id="to">',
          "</section>",
        ],
        c: {
          1: {
            0: { ...rows(["old"], "1-0"), s: ['<li id="', '">item</li>'] },
            r: 1,
            s: [
              '<article id="card" phx-hook="Card"><ul id="comments" phx-update="stream">',
              "</ul></article>",
            ],
          },
        },
      });
      const old = by("card");
      expect(events).toEqual(["mount"]);

      const ref = hold("to");
      update({ 0: "", 1: 1 });
      expect(events).toEqual(["mount"]);
      expect(view.getHook(old)).toBeTruthy();

      ack(ref);
      expect(by("card")).toBe(old);
      expect(by("to").contains(old)).toBe(true);
      expect(Array.from(by("comments").children, (el) => el.id)).toEqual([
        "old",
      ]);
      expect(events).toEqual(["mount"]);
      expect(view.getHook(old)).toBeTruthy();
      expect(reports).toEqual([]);
    },
  );

  test("Codex R4 #4: moving a nested LiveView out of a portal into a locked destination keeps both hook and child view", () => {
    const nested =
      '<div id="child" data-phx-session="child" data-phx-parent-id="root" data-phx-root-id="root"></div>';
    update({
      0: portal(1),
      1: "",
      s: [
        '<div id="target"></div><section id="from">',
        '</section><section id="to">',
        "</section>",
      ],
      c: {
        1: {
          s: [`<article id="card" phx-hook="Card">${nested}</article>`],
          r: 1,
        },
      },
    });
    const old = by("card");
    const child: any = socket.getViewByEl(by("child"));
    stubChannel(child);
    child.onJoin({
      rendered: { 0: "ok", s: ["<b>", "</b>"] },
      liveview_version: socket.version(),
    });
    child.isConnected = () => true;

    const ref = hold("to");
    update({ 0: "", 1: 1 });
    expect(child.isDestroyed()).toBe(false);
    expect(view.getHook(old)).toBeTruthy();
    expect(events).toEqual(["mount"]);

    ack(ref);
    expect(by("card")).toBe(old);
    expect(child.isDestroyed()).toBe(false);
    expect(socket.getViewByEl(by("child"))).toBe(child);
    expect(view.getHook(old)).toBeTruthy();
    expect(events).toEqual(["mount"]);
  });

  // Codex R4 #5:
  // Imagine a portal inside locked `#from` rendering `#card` into `#target`.
  //   1. Diff 1 removes the portal from `#from`; `#card` stays visible in
  //      `#target` because `#from` is locked.
  //   2. User locks `#card` itself, then Diff 2 inserts CID 1 directly in `#to`
  //      with updated text `"NEW"`.
  //   3. Because the removed portal template's DocumentFragment is no longer in
  //      `clone.roots()`, `ViewClone.adopt` must adopt the still-visible `#card`
  //      rather than creating a duplicate `#card` that bypasses `#card`'s lock.
  test("Codex R4 #5: locked portal source adopts visible card without duplicate IDs or lock bypass", () => {
    update({
      0: portal(1),
      1: "",
      s: [
        '<div id="target"></div><section id="from">',
        '</section><section id="to">',
        "</section>",
      ],
      c: { 1: card() },
    });
    const old = by("card");
    const outer = hold("from");
    update({ 0: "" });
    expect(by("card")).toBe(old);

    const inner = hold("card");
    update({ 1: 1, c: { 1: { 0: "NEW" } } });
    expect(document.querySelectorAll("#card")).toHaveLength(1);
    expect(by("card")).toBe(old);
    expect(by("to").contains(old)).toBe(true);
    expect(by("card").textContent).toBe("details");
    expect(events).toEqual(["mount"]);

    ack(outer);
    expect(by("card")).toBe(old);
    expect(by("card").textContent).toBe("details");

    ack(inner);
    expect(by("card")).toBe(old);
    expect(by("card").textContent).toBe("NEW");
    expect(events).toEqual(["mount"]);
    expect(reports).toEqual([]);
  });

  // Imagine a host component (CID 2) containing a `<.portal>` wrapping a hooked
  // LiveComponent `#card` (CID 1, with a nested LiveView or stream) moved into
  // locked `#to`, so the host is parked while the teleported `#wrap` stays on
  // the page. When the server deletes the host (either in the reply releasing
  // `#to` or in a diff while `#to` is still locked), `patchFromClone` must
  // re-sweep unused portals after destroying obsolete parked elements so
  // `#wrap` is removed, its hook/child LiveView destroyed, and both CIDs reported.
  test.each(["reply", "while-locked"])(
    "removing a parked host with a portal cleans up its teleported content and child LiveView (%s)",
    (timing) => {
      const nested =
        '<div id="child" data-phx-session="child" data-phx-parent-id="root" data-phx-root-id="root"></div>';
      update({
        0: 2,
        1: "",
        s: [
          '<div id="target"></div><section id="from">',
          '</section><section id="to">',
          "</section>",
        ],
        c: {
          1: {
            s: [`<article id="card" phx-hook="Card">${nested}</article>`],
            r: 1,
          },
          2: {
            0: portal(1),
            s: ['<article id="host">', "</article>"],
            r: 1,
          },
        },
      });
      const child: any = socket.getViewByEl(by("child"));
      stubChannel(child);
      child.onJoin({
        rendered: { 0: "ok", s: ["<b>", "</b>"] },
        liveview_version: socket.version(),
      });
      child.isConnected = () => true;

      const ref = hold("to");
      update({ 0: "", 1: 2 });
      expect(by("card")).not.toBeNull();
      expect(child.isDestroyed()).toBe(false);

      if (timing === "reply") {
        view.undoRefs(ref, "event", null, () => update({ 1: "" }));
      } else {
        update({ 1: "" });
        expect(by("wrap")).toBeNull();
        expect(by("card")).toBeNull();
        expect(child.isDestroyed()).toBe(true);
        expect(events).toEqual(["mount", "destroy"]);
        ack(ref);
      }

      expect(by("target").innerHTML).toBe("");
      expect(by("card")).toBeNull();
      expect(child.isDestroyed()).toBe(true);
      expect(events).toEqual(["mount", "destroy"]);
      expect(reports.flat().sort()).toEqual([1, 2]);
      expect(view.clone).toBeNull();
    },
  );

  // Imagine a portal `<template id="row" data-phx-portal="#target">` wrapping
  // `#card` (with a stream or nested LiveView) inside `<div id="wrap">`.
  // In ONE diff while `#to` is locked, the portal's container tag changes from
  // `<div>` to `<section>` (still `id="wrap"`) AND `#card` moves out of the
  // portal into locked `#to`. `ClonePatch.patchPortal` must park surviving
  // descendants of the replaced wrapper before discarding it so `#card`'s hook
  // and child LiveView survive through unlock.
  test.each(["stream", "nested-lv"])(
    "replacing a portal wrapper tag during a single-diff move into a locked destination keeps surviving %s",
    (variant) => {
      const nested =
        '<div id="child" data-phx-session="child" data-phx-parent-id="root" data-phx-root-id="root"></div>';
      const cardComp =
        variant === "nested-lv"
          ? {
              s: [`<article id="card" phx-hook="Card">${nested}</article>`],
              r: 1,
            }
          : {
              0: { ...rows(["old"], "1-0"), s: ['<li id="', '">item</li>'] },
              r: 1,
              s: [
                '<article id="card" phx-hook="Card"><ul id="comments" phx-update="stream">',
                "</ul></article>",
              ],
            };
      update({
        0: portal(1),
        1: "",
        s: [
          '<div id="target"></div><section id="from">',
          '</section><section id="to">',
          "</section>",
        ],
        c: { 1: cardComp },
      });
      const old = by("card");
      const child: any =
        variant === "nested-lv" ? socket.getViewByEl(by("child")) : null;
      if (child) {
        stubChannel(child);
        child.onJoin({
          rendered: { 0: "ok", s: ["<b>", "</b>"] },
          liveview_version: socket.version(),
        });
        child.isConnected = () => true;
      }

      const ref = hold("to");
      const replacedPortal = {
        0: "",
        s: [
          '<template id="row" data-phx-portal="#target"><section id="wrap">',
          "</section></template>",
        ],
      };
      update({ 0: replacedPortal, 1: 1 });
      expect(events).toEqual(["mount"]);
      if (child) expect(child.isDestroyed()).toBe(false);

      ack(ref);
      expect(by("card")).toBe(old);
      expect(by("to").contains(old)).toBe(true);
      expect(by("wrap").tagName).toBe("SECTION");
      expect(view.getHook(old)).toBeTruthy();
      expect(events).toEqual(["mount"]);
      if (child) {
        expect(child.isDestroyed()).toBe(false);
        expect(socket.getViewByEl(by("child"))).toBe(child);
      } else {
        expect(Array.from(by("comments").children, (el) => el.id)).toEqual([
          "old",
        ]);
      }
      expect(reports).toEqual([]);
    },
  );
});
