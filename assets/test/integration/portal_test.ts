import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import DOMPatch from "phoenix_live_view/dom_patch";
import { PHX_PORTAL, PHX_SKIP } from "phoenix_live_view/constants";
import { simulateJoinedView } from "../test_helpers";

// Helper functions
function createViewWithPortal(rootId = "root") {
  document.body.innerHTML = `
    <div data-phx-session="abc123"
         data-phx-root-id="${rootId}"
         data-phx-static="456"
         id="${rootId}">
      <div id="content"></div>
      <div id="portal-target"></div>
      <div id="portal-target-2"></div>
    </div>
  `;

  const rootEl = document.getElementById(rootId);
  const liveSocket = new LiveSocket("/live", Socket);
  const view = simulateJoinedView(rootEl, liveSocket);

  return { liveSocket, view };
}

function createHtmlWithPortal(id, targetId, content) {
  const portalHtml = `
    <template id="${id}" ${PHX_PORTAL}="#${targetId}">
      <div id="portal-content-${id}">
        ${content}
      </div>
    </template>
  `;
  return portalHtml;
}

function performPatch(view, container, htmlString) {
  const tempDiv = document.createElement("div");
  tempDiv.innerHTML = htmlString;

  const domPatch = new DOMPatch(view, container, tempDiv, new Set(), null);
  domPatch.perform(false);
}

describe("Portal handling", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  test("basic portal teleporting", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");
    const portalTarget = document.getElementById("portal-target")!;

    // Create HTML with portal template
    const html = `<div>${createHtmlWithPortal("portal1", "portal-target", "Hello from portal")}</div>`;

    // Perform the patch
    performPatch(view, content, html);

    // Verify portal content was teleported to target
    expect(portalTarget.innerHTML).toContain("Hello from portal");
    expect(
      portalTarget.querySelector("#portal-content-portal1"),
    ).not.toBeNull();

    // Verify portal element ID was tracked
    expect(view.portalElementIds.has("portal-content-portal1")).toBe(true);
  });

  test("preserves the namespace of the teleported root", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");
    const portalTarget = document.getElementById("portal-target")!;
    const html = `
      <div>
        <template id="svg-portal" ${PHX_PORTAL}="#portal-target">
          <svg id="portal-content-svg-portal" viewBox="0 0 10 10">
            <circle cx="5" cy="5" r="5" />
          </svg>
        </template>
      </div>
    `;

    performPatch(view, content, html);

    const svg = portalTarget.querySelector("#portal-content-svg-portal")!;
    expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(svg.firstElementChild!.namespaceURI).toBe(
      "http://www.w3.org/2000/svg",
    );
  });

  test("updating portal content", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");
    const portalTarget = document.getElementById("portal-target")!;

    // First patch to create portal
    const html1 = `<div>${createHtmlWithPortal("portal1", "portal-target", "Initial content")}</div>`;
    performPatch(view, content, html1);

    // Second patch to update portal content
    const html2 = `<div>${createHtmlWithPortal("portal1", "portal-target", "Updated content")}</div>`;
    performPatch(view, content, html2);

    // Verify content was updated
    expect(portalTarget.innerHTML).toContain("Updated content");
    expect(portalTarget.innerHTML).not.toContain("Initial content");
  });

  test("removing portal template removes teleported content", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");
    const portalTarget = document.getElementById("portal-target")!;

    // First patch to create portal
    const html1 = `<div>${createHtmlWithPortal("portal1", "portal-target", "Portal content")}</div>`;
    performPatch(view, content, html1);

    // Verify portal was created
    expect(
      portalTarget.querySelector("#portal-content-portal1"),
    ).not.toBeNull();

    // Second patch to remove portal template
    const html2 = "<div></div>";
    performPatch(view, content, html2);

    // Verify teleported content was removed
    expect(portalTarget.querySelector("#portal-content-portal1")).toBeNull();
    expect(view.portalElementIds.size).toBe(0);
  });

  test("removing parent of portal template removes teleported content", () => {
    const { view } = createViewWithPortal();
    const portal = createHtmlWithPortal("portal1", "portal-target", "Content");
    const update = (html: string) =>
      view.update({ 0: html, s: ['<div id="portal-target"></div>', ""] }, []);

    update(`<div id="parent-container">${portal}</div>`);
    expect(document.querySelector("#portal-content-portal1")).not.toBeNull();

    update("");
    expect(document.querySelector("#portal-content-portal1")).toBeNull();
    expect(view.portalElementIds.size).toBe(0);
  });

  test("teleporting to non-existent target throws error", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");

    // Create template with invalid target
    const html = `<div>${createHtmlWithPortal("portal1", "non-existent-target", "Content")}</div>`;

    // Expect error when teleporting
    expect(() => {
      performPatch(view, content, html);
    }).toThrow("portal target with selector #non-existent-target not found");
  });

  test("portal template without id throws error", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");

    // Create template with content that has no ID
    const html = `
      <div>
        <template id="invalid-portal" ${PHX_PORTAL}="#portal-target">
          <div>Content without ID</div>
        </template>
      </div>
    `;

    // Expect error when teleporting
    expect(() => {
      performPatch(view, content, html);
    }).toThrow("phx-portal template must have a single root element with ID");
  });

  test("cleans up teleported elements when view is destroyed", () => {
    const { view, liveSocket } = createViewWithPortal();
    const content = document.getElementById("content");
    const portalTarget = document.getElementById("portal-target")!;

    // Create portal
    const html = `<div>${createHtmlWithPortal("portal1", "portal-target", "Content")}</div>`;
    performPatch(view, content, html);

    // Verify content was teleported
    expect(
      portalTarget.querySelector("#portal-content-portal1"),
    ).not.toBeNull();

    // Destroy the view
    liveSocket.destroyViewByEl(view.el);

    // Verify teleported content was removed
    expect(portalTarget.querySelector("#portal-content-portal1")).toBeNull();
  });

  test("handles multiple portals to the same target", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");
    const portalTarget = document.getElementById("portal-target")!;

    // Create HTML with two portal templates
    const html = `
      <div>
        ${createHtmlWithPortal("portal1", "portal-target", "First portal")}
        ${createHtmlWithPortal("portal2", "portal-target", "Second portal")}
      </div>
    `;

    // Perform the patch
    performPatch(view, content, html);

    // Verify both portals were teleported
    expect(
      portalTarget.querySelector("#portal-content-portal1"),
    ).not.toBeNull();
    expect(
      portalTarget.querySelector("#portal-content-portal2"),
    ).not.toBeNull();
    expect(portalTarget.innerHTML).toContain("First portal");
    expect(portalTarget.innerHTML).toContain("Second portal");
  });

  test("teleported elements are removed if source is removed", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");
    const portalTarget = document.getElementById("portal-target")!;

    // First patch to create portals
    const html1 = `
      <div>
        ${createHtmlWithPortal("portal1", "portal-target", "First portal")}
        ${createHtmlWithPortal("portal2", "portal-target", "Second portal")}
      </div>
    `;
    performPatch(view, content, html1);

    // Verify both portals were teleported
    expect(portalTarget.querySelectorAll("div").length).toBe(2);

    // Second patch to remove one portal template
    const html2 = `<div>${createHtmlWithPortal("portal1", "portal-target", "First portal")}</div>`;
    performPatch(view, content, html2);

    // Verify only one portal remains
    expect(portalTarget.querySelectorAll("div").length).toBe(1);
    expect(
      portalTarget.querySelector("#portal-content-portal1"),
    ).not.toBeNull();
    expect(portalTarget.querySelector("#portal-content-portal2")).toBeNull();
    expect(view.portalElementIds.size).toBe(1);
    expect(view.portalElementIds.has("portal-content-portal1")).toBe(true);
    expect(view.portalElementIds.has("portal-content-portal2")).toBe(false);
  });

  test("teleported elements with PHX_SKIP are ignored", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");
    const portalTarget = document.getElementById("portal-target")!;

    // Create template with skipped content
    const html = `
      <div>
        <template id="skipped-portal" ${PHX_PORTAL}="#portal-target">
          <div id="portal-content-skipped">Hello World!</div>
        </template>
      </div>
    `;

    // Perform the patch
    performPatch(view, content, html);

    // Verify the portal was not teleported because of PHX_SKIP
    expect(
      portalTarget.querySelector("#portal-content-skipped")!.innerHTML,
    ).toBe("Hello World!");

    const html2 = `
      <div>
        <template id="skipped-portal" ${PHX_PORTAL}="#portal-target">
          <div id="portal-content-skipped" ${PHX_SKIP}></div>
        </template>
      </div>
    `;

    performPatch(view, content, html2);
    // PHX_SKIP nodes are skipped
    expect(
      portalTarget.querySelector("#portal-content-skipped")!.innerHTML,
    ).toBe("Hello World!");
  });

  test("changing target of a portal moves content to new target", () => {
    const { view } = createViewWithPortal();
    const content = document.getElementById("content");
    const portalTarget1 = document.getElementById("portal-target")!;
    const portalTarget2 = document.getElementById("portal-target-2")!;

    // First patch to create portal with target1
    const html1 = `<div>${createHtmlWithPortal("portal1", "portal-target", "Portal content")}</div>`;
    performPatch(view, content, html1);

    // Verify content was teleported to first target
    expect(
      portalTarget1.querySelector("#portal-content-portal1"),
    ).not.toBeNull();
    expect(portalTarget2.querySelector("#portal-content-portal1")).toBeNull();

    // Second patch to change target
    const html2 = `<div>${createHtmlWithPortal("portal1", "portal-target-2", "Portal content")}</div>`;
    performPatch(view, content, html2);

    // Verify content was moved to second target
    expect(portalTarget1.querySelector("#portal-content-portal1")).toBeNull();
    expect(
      portalTarget2.querySelector("#portal-content-portal1"),
    ).not.toBeNull();
  });

  describe("portal target replacement and temporary loss", () => {
    let view: any;
    let calls: string[];
    const update = (diff: object) => view.update(diff, []);
    const target = () => ({ s: ['<div id="portal-target"></div>'] });
    const portal = (
      child: object | number | string,
      id = "source",
      selector = "#portal-target",
    ) => ({
      0: child,
      r: 1,
      s: [
        `<template id="${id}" data-phx-portal="${selector}"><div id="wrapper-${id}">`,
        "</div></template>",
      ],
    });
    const component = (text = "Hello") => ({
      0: text,
      s: ['<p id="card" phx-hook="Hook">', "</p>"],
      r: 1,
    });

    beforeEach(() => {
      calls = [];
      document.body.innerHTML = `
        <div data-phx-session="abc123"
             data-phx-root-id="root"
             data-phx-static="456"
             id="root">
          <div id="content"></div>
        </div>
      `;
      const rootEl = document.getElementById("root")!;
      const liveSocket = new LiveSocket("/live", Socket, {
        hooks: {
          Hook: {
            mounted(this: any) {
              calls.push(`mounted ${this.el.id}`);
            },
            destroyed(this: any) {
              calls.push(`destroyed ${this.el.id}`);
            },
          },
        },
      });
      view = simulateJoinedView(rootEl, liveSocket);
    });

    test.each([
      ["unlocked", false],
      ["unrelated lock", true],
    ])(
      "preserves portal wrapper, hook, and CID when an unkeyed class target is replaced (%s)",
      async (_label, withLock) => {
        const pushes: Array<{ event: string; cids: number[] }> = [];
        view.pushWithReply = (_ref: any, event: string, { cids }: any) => {
          pushes.push({ event, cids });
          return Promise.resolve({ type: "ok", resp: { cids } });
        };

        const section = (id: string) => ({
          s: [`<section id="${id}"><div class="slot"></div></section>`],
        });
        update({
          0: section("first"),
          1: portal(1, "tp", ".slot"),
          2: "tick1",
          s: ['<button id="x"></button>', "", "<b>", "</b>"],
          c: { 1: component("hello") },
        });
        const card = document.querySelector("#first .slot #card")!;
        expect(card.textContent).toBe("hello");

        const ref = withLock
          ? view.putRef(
              [
                {
                  el: document.getElementById("x")!,
                  lock: true,
                  loading: true,
                },
              ],
              "event",
              "click",
            )[0]
          : null;

        update({ 0: section("second") });
        if (ref !== null) view.undoRefs(ref, "event");
        await new Promise((r) => setTimeout(r, 0));

        expect(document.querySelector("#second .slot #card")).toBe(card);
        expect(card.textContent).toBe("hello");
        expect(pushes).toEqual([]);
        expect(calls).toEqual(["mounted card"]);

        // Subsequent unrelated render must succeed without missing component.
        update({ 2: "tick2" });
        expect(document.querySelector("b")?.textContent).toBe("tick2");
        expect(document.querySelector("#second .slot #card")).toBe(card);
      },
    );

    test("preserves LiveComponent and applies updates while target is temporarily absent", () => {
      const push = jest.spyOn(view, "pushWithReply");
      update({
        0: target(),
        1: portal(1),
        2: "before",
        s: ["", "", "<p>", "</p>"],
        c: { 1: component("Hello") },
      });
      const el = document.getElementById("card")!;

      // Target disappears, source stays alive.
      update({ 0: "" });
      expect(document.getElementById("card")).toBeNull();
      expect(push).not.toHaveBeenCalled();

      // Both full-diff and component-only updates reach the detached portal.
      update({ 2: "after", c: { 1: { 0: "Updated" } } });
      expect(document.querySelector("p")?.textContent).toBe("after");
      update({ c: { 1: { 0: "Updated twice" } } });

      // Target returns: same wrapper/hook re-attaches with latest content.
      update({ 0: target() });
      expect(document.querySelector("#portal-target #card")).toBe(el);
      expect(el.textContent).toBe("Updated twice");
      expect(calls).toEqual(["mounted card"]);
      expect(push).not.toHaveBeenCalled();

      // Removing source destroys the component and cleans up portalElementIds.
      update({ 1: "" });
      expect(push).toHaveBeenCalledWith(null, "cids_will_destroy", {
        cids: [1],
      });
      expect(view.portalElementIds.size).toBe(0);
    });

    test("moves portal to new target once phx-remove of old target completes", () => {
      const page = (id: string) => ({
        s: [`<div id="${id}" phx-remove="[]"><div class="slot"></div></div>`],
      });
      update({
        0: page("one"),
        1: portal(
          { 0: "Hello", s: ['<b id="hooked" phx-hook="Hook">', "</b>"], r: 1 },
          "source",
          ".slot",
        ),
        s: ["", "", ""],
      });
      const el = document.querySelector("#one #hooked")!;
      update({ 0: page("two") });
      expect(document.getElementById("one")).toBeNull();
      expect(document.querySelector("#two #hooked")).toBe(el);
      expect(calls).toEqual(["mounted hooked"]);
    });

    test.each([true, false])(
      "keeps portal hooks when a component root containing the target is replaced (source inside: %p)",
      (sourceInside) => {
        const src = portal(
          { 0: "Hello", s: ['<b id="hooked" phx-hook="Hook">', "</b>"], r: 1 },
          "source",
          ".slot",
        );
        update({
          0: 1,
          1: sourceInside ? "" : src,
          s: ["", "", ""],
          c: {
            1: {
              0: "one",
              1: sourceInside ? src : "",
              s: ['<div id="', '"><div class="slot"></div>', "</div>"],
              r: 1,
            },
          },
        });
        const el = document.querySelector("#one .slot #hooked")!;
        update({ c: { 1: { 0: "two" } } });
        expect(document.querySelector("#two .slot #hooked")).toBe(el);
        expect(calls).toEqual(["mounted hooked"]);
      },
    );

    test("retires stale portalElementIds when wrapper vanishes from DOM", () => {
      update({
        0: target(),
        1: portal(component()),
        s: ["", "", ""],
        c: { 1: component() },
      });
      expect(view.portalElementIds.has("wrapper-source")).toBe(true);
      view.pushPortalElementId("ghost-portal");
      view.removeUnusedPortals(false);
      expect(view.portalElementIds.has("ghost-portal")).toBe(false);
      expect(view.portalElementIds.has("wrapper-source")).toBe(true);
    });

    test.each([false, true])(
      "teleports into a target inserted by a stream in the same diff (locked=%p)",
      (withLock) => {
        update({
          0: { k: { kc: 0 }, stream: ["0", [], []], s: ["", ""] },
          1: "",
          s: [
            '<button id="x"></button><div id="rows" phx-update="stream">',
            "</div><div>",
            "</div>",
          ],
        });
        const ref = withLock
          ? view.putRef(
              [
                {
                  el: document.getElementById("x")!,
                  lock: true,
                  loading: true,
                },
              ],
              "event",
              "click",
            )[0]
          : null;
        update({
          0: {
            k: { 0: { 0: "target" }, kc: 1 },
            stream: ["0", [["target", -1, null, false]], []],
            s: ['<div id="', '"></div>'],
          },
          1: '<template id="tpl" data-phx-portal="#target"><div id="wrap">hello</div></template>',
        });
        if (ref !== null) view.undoRefs(ref, "event");
        expect(document.querySelector("#target #wrap")?.textContent).toBe(
          "hello",
        );
      },
    );

    test("component-only update under a lock preserves an earlier portal retarget", () => {
      update({
        0: "#target-a",
        s: [
          '<button id="x"></button><div id="target-a"></div><div id="target-b"></div><template id="tp" data-phx-portal="',
          '"><div id="wrap">',
          "</div></template>",
        ],
        1: 1,
        c: { 1: component("one") },
      });
      expect(document.querySelector("#target-a #wrap #card")?.textContent).toBe(
        "one",
      );

      update({ 0: "#target-b" });
      expect(document.querySelector("#target-b #wrap #card")?.textContent).toBe(
        "one",
      );
      expect(document.querySelector("#target-a #wrap")).toBeNull();

      const [ref] = view.putRef(
        [{ el: document.getElementById("x")!, lock: true, loading: true }],
        "event",
        "click",
      );
      update({ c: { 1: { 0: "two" } } });
      view.undoRefs(ref, "event");

      expect(document.querySelector("#target-b #wrap #card")?.textContent).toBe(
        "two",
      );
      expect(document.querySelector("#target-a #wrap")).toBeNull();
    });

    test("defers teleporting when a portal target is waiting behind an active lock", () => {
      update({
        0: "",
        1: "",
        s: [
          '<section id="locked">',
          '</section><section id="free">',
          "</section>",
        ],
      });
      const [ref] = view.putRef(
        [{ el: document.getElementById("locked")!, lock: true, loading: true }],
        "event",
        "click",
      );
      expect(() =>
        update({
          0: '<div id="deferred-target"></div>',
          1: '<template id="tp" data-phx-portal="#deferred-target"><div id="wrap">ready</div></template>',
        }),
      ).not.toThrow();
      expect(document.getElementById("deferred-target")).toBeNull();

      view.undoRefs(ref, "event");
      expect(
        document.querySelector("#deferred-target #wrap")?.textContent,
      ).toBe("ready");
    });

    test("applies stream ops, moves components out, and joins child views across detached portal lifetime", async () => {
      const pushes: Array<{ event: string; cids: number[] }> = [];
      view.pushWithReply = (_ref: any, event: string, { cids }: any) => {
        pushes.push({ event, cids });
        return Promise.resolve({ type: "ok", resp: { cids } });
      };

      const streamOp = (
        ids: string[],
        deletes: string[] = [],
        cids: Record<string, number> = {},
      ) => ({
        k: {
          ...ids.map((id) =>
            cids[id] ? { 0: id, 1: cids[id] } : { 0: id, 1: id },
          ),
          kc: ids.length,
        },
        stream: [
          "0",
          ids.map((id) => [id, -1, null, false]).reverse(),
          deletes,
        ],
        s: ['<li id="', '">', "</li>"],
      });

      update({
        0: target(),
        1: {
          0: streamOp(["a"]),
          1: 1,
          2: "",
          s: [
            '<template id="tp" data-phx-portal="#portal-target"><div id="wrap"><ul id="ps" phx-update="stream">',
            "</ul><div>",
            "</div><div>",
            "</div></div></template>",
          ],
        },
        2: "",
        s: ["", "", '<aside id="out">', "</aside>"],
        c: { 1: component("moving") },
      });
      const movingCard = document.getElementById("card")!;

      // Detach portal by removing its target.
      update({ 0: "" });
      // Update stream (delete a, insert b with CID 2) and add child LiveView while detached.
      update({
        1: {
          0: streamOp(["b"], ["a"], { b: 2 }),
          2: '<div id="child-lv" data-phx-session="sess" data-phx-static="" data-phx-parent-id="root"></div>',
        },
        c: { 2: { 0: "row2", s: ['<span id="r2">', "</span>"], r: 1 } },
      });
      await new Promise((r) => setTimeout(r, 0));
      expect(pushes).toEqual([]);

      // Move unchanged CID 1 out of the detached portal onto the page.
      update({ 1: { 1: "" }, 2: 1 });
      expect(document.querySelector("#out #card")).toBe(movingCard);
      expect(movingCard.hasAttribute("data-phx-skip")).toBe(false);
      expect(movingCard.textContent).toBe("moving");

      // Restore target: stream has only b (CID 2 alive) and child LV joins.
      update({ 0: target() });
      expect(
        Array.from(document.querySelectorAll("#ps > li"), (el) => el.id),
      ).toEqual(["b"]);
      expect(document.querySelector("#ps #r2")?.textContent).toBe("row2");
      expect(view.getChildById("child-lv")).toBeDefined();
      expect(pushes).toEqual([]);
      expect(calls).toEqual(["mounted card"]);
    });

    test("fires beforeUpdate (with children) and updated on a hooked portal root while locked", () => {
      const hookLog: string[] = [];
      (view.liveSocket as any).hooks = {
        PortalRootHook: {
          mounted() {
            hookLog.push("mounted");
          },
          beforeUpdate(this: any, toEl: Element) {
            hookLog.push(`beforeUpdate:${toEl.innerHTML}`);
          },
          updated(this: any) {
            hookLog.push(`updated:${this.el.innerHTML}`);
          },
        },
      };

      update({
        0: "",
        s: [
          '<button id="x"></button><div id="portal-target"></div><template id="tp" data-phx-portal="#portal-target"><div id="p-root" phx-hook="PortalRootHook">',
          "</div></template>",
        ],
      });
      expect(hookLog).toEqual(["mounted"]);

      const [ref] = view.putRef(
        [{ el: document.getElementById("x")!, lock: true, loading: true }],
        "event",
        "click",
      );
      update({ 0: "<span>Hello</span>" });
      view.undoRefs(ref, "event");

      expect(hookLog).toEqual([
        "mounted",
        "beforeUpdate:<span>Hello</span>",
        "updated:<span>Hello</span>",
      ]);
    });

    test.each([false, true])(
      "applies a stream reset when a portal replaces the stream container tag (locked=%p)",
      (withLock) => {
        const list = (tag: string, id: string, reset = false) => ({
          0: {
            k: { 0: { 0: id }, kc: 1 },
            stream: reset
              ? ["0", [[id, -1, null, false]], [], true]
              : ["0", [[id, -1, null, false]], []],
            s: ['<li id="', '">row</li>'],
          },
          s: [`<${tag} id="rows" phx-update="stream">`, `</${tag}>`],
        });
        update({
          0: list("ul", "x"),
          s: [
            '<button id="btn"></button><template id="tp" data-phx-portal="body"><div id="wrap">',
            "</div></template>",
          ],
        });
        expect(document.querySelector("ul#rows #x")).not.toBeNull();

        const ref = withLock
          ? view.putRef(
              [
                {
                  el: document.getElementById("btn")!,
                  lock: true,
                  loading: true,
                },
              ],
              "event",
              "click",
            )[0]
          : null;
        update({ 0: list("ol", "y", true) });
        if (ref !== null) view.undoRefs(ref, "event");

        expect(document.querySelector("ul#rows")).toBeNull();
        expect(document.querySelector("ol#rows #y")).not.toBeNull();
        document.getElementById("wrap")?.remove();
      },
    );

    test("rescues portal wrapper and hook when its stream row target is deleted and reinserted", () => {
      const streamRow = (present: boolean, del = false) => ({
        k: present ? { 0: { 0: "row-target" }, kc: 1 } : { kc: 0 },
        stream: [
          "0",
          present ? [["row-target", -1, null, false]] : [],
          del ? ["row-target"] : [],
        ],
        s: ['<div id="', '"></div>'],
      });
      update({
        0: streamRow(true),
        1: portal(
          {
            0: "hi",
            s: ['<span id="p-hook" phx-hook="Hook">', "</span>"],
            r: 1,
          },
          "tp",
          "#row-target",
        ),
        s: ['<section id="rows" phx-update="stream">', "</section>", ""],
      });
      const hookSpan = document.getElementById("p-hook")!;
      expect(calls).toEqual(["mounted p-hook"]);

      // Delete the stream row target while the portal source stays alive.
      update({ 0: streamRow(false, true) });
      expect(document.getElementById("row-target")).toBeNull();
      expect(calls).toEqual(["mounted p-hook"]);

      // Reinsert the target row: portal reattaches with live hook still active.
      update({ 0: streamRow(true) });
      expect(document.querySelector("#row-target #p-hook")).toBe(hookSpan);
      expect(view.getHook(hookSpan)).toBeDefined();
      expect(calls).toEqual(["mounted p-hook"]);
    });

    test("does not skip an unchanged outer LiveComponent wrapping a portal with a changed inner LiveComponent", () => {
      update({
        0: "v1",
        1: 1,
        s: ["<header>", '</header><div id="portal-target"></div>', ""],
        c: {
          1: {
            0: portal(2),
            r: 1,
            s: ['<section id="outer">', "</section>"],
          },
          2: { 0: "inner1", r: 1, s: ['<p id="inner">', "</p>"] },
        },
      });
      expect(document.querySelector("#portal-target #inner")?.textContent).toBe(
        "inner1",
      );

      update({ 0: "v2", c: { 2: { 0: "inner2" } } });
      expect(document.querySelector("#portal-target #inner")?.textContent).toBe(
        "inner2",
      );
    });

    test("invalidates stale portalRootsCache when an ancestor of a portal template is discarded", () => {
      update({
        0: '<div id="modal-wrap"><template id="tp" data-phx-portal="#portal-target"><div id="wrap"><div id="ed" phx-hook="Hook">v1</div></div></template></div>',
        1: "",
        s: [
          '<button id="x"></button><div id="portal-target"></div><section id="src">',
          '</section><section id="dst">',
          "</section>",
        ],
      });
      const ed = document.getElementById("ed")!;
      expect(calls).toEqual(["mounted ed"]);

      const [ref] = view.putRef(
        [{ el: document.getElementById("x")!, lock: true, loading: true }],
        "event",
        "click",
      );
      // Warm portalRootsCache with a no-op lookup before discarding #modal-wrap.
      update({
        0: '<div id="modal-wrap"><template id="tp" data-phx-portal="#portal-target"><div id="wrap"><div id="ed" phx-hook="Hook">v1b</div></div></template></div>',
      });
      view.clone.byId("missing-id");
      // Close portal by removing #modal-wrap and move #ed into #dst.
      update({ 0: "", 1: '<div id="ed" phx-hook="Hook">v2</div>' });
      view.undoRefs(ref, "event");

      expect(document.querySelector("#dst #ed")).toBe(ed);
      expect(ed.textContent).toBe("v2");
      expect(calls).toEqual(["mounted ed"]);
    });

    test("tag-changing a connected portal wrapper under a lock replaces in place and destroys old hook once", () => {
      update({
        0: '<template id="tp" data-phx-portal="#portal-target"><div id="p-root" phx-hook="Hook">v1</div></template>',
        s: [
          '<button id="x"></button><div id="portal-target"><span id="after"></span></div>',
          "",
        ],
      });
      const [ref] = view.putRef(
        [{ el: document.getElementById("x")!, lock: true, loading: true }],
        "event",
        "click",
      );
      update({
        0: '<template id="tp" data-phx-portal="#portal-target"><section id="p-root" phx-hook="Hook">v2</section></template>',
      });
      view.undoRefs(ref, "event");

      expect(document.querySelector("section#p-root")?.textContent).toBe("v2");
      expect(calls).toEqual([
        "mounted p-root",
        "mounted p-root",
        "destroyed p-root",
      ]);
    });

    test("closing a nested portal inside an outer portal under a lock removes it and destroys its CID", () => {
      const pushes: Array<[string, any]> = [];
      (view as any).channel.push = (event: string, payload: any) => {
        pushes.push([event, payload]);
        return { receive: () => ({ receive: () => ({ receive: () => {} }) }) };
      };

      update({
        0: "open",
        1: {
          0: 1,
          s: [
            '<template id="tpl-inner" data-phx-portal="#inner-slot"><div id="p-inner">',
            "</div></template>",
          ],
        },
        c: { 1: { 0: "v1", r: 1, s: ['<div id="comp-1">', "</div>"] } },
        s: [
          '<button id="btn"></button><div id="portal-target"></div><template id="tpl-outer" data-phx-portal="#portal-target"><div id="p-outer"><span>',
          '</span><div id="inner-slot"></div></div></template>',
          "",
        ],
      });
      expect(
        document.querySelector("#inner-slot #p-inner #comp-1"),
      ).not.toBeNull();

      const [ref] = view.putRef(
        [{ el: document.getElementById("btn")!, lock: true, loading: true }],
        "act",
        "click",
      );
      update({ 0: "closed", 1: "" });

      expect(document.getElementById("p-inner")).toBeNull();
      expect(
        pushes.some(
          ([ev, p]) => ev === "cids_will_destroy" && p.cids.includes(1),
        ),
      ).toBe(true);
      view.undoRefs(ref, "act");
      expect(document.getElementById("p-inner")).toBeNull();
    });

    test("mounts a sibling portal whose target is rendered by a later portal on unlock", () => {
      update({
        0: "",
        s: [
          '<button id="btn"></button><div id="portal-target"></div><div>',
          "</div>",
        ],
      });
      const [ref] = view.putRef(
        [{ el: document.getElementById("btn")!, lock: true, loading: true }],
        "open",
        "click",
      );
      update({ 0: "loading" });

      view.undoRefs(ref, "open", null, () => {
        update({
          0: '<template id="tpl-inner" data-phx-portal="#inner-slot"><div id="p-inner">Tooltip</div></template><template id="tpl-outer" data-phx-portal="#portal-target"><div id="p-outer"><div id="inner-slot"></div></div></template>',
        });
      });

      expect(document.querySelector("#inner-slot #p-inner")?.textContent).toBe(
        "Tooltip",
      );
    });

    test("clears locks on a detached portal wrapper across reconnect/rejoin", () => {
      const rendered = (hasTarget: boolean, label: string) => ({
        0: hasTarget ? '<div id="portal-target"></div>' : "",
        1: label,
        s: [
          "",
          '<template id="tp" data-phx-portal="#portal-target"><div id="wrap"><button id="p-btn">',
          "</button></div></template>",
        ],
      });
      update(rendered(true, "a"));
      const btn = document.getElementById("p-btn")!;
      view.putRef([{ el: btn, lock: true, loading: true }], "go", "click");

      // Detach portal while its button is locked, then simulate disconnect/rejoin.
      update({ 0: "" });
      expect(btn.isConnected).toBe(false);

      view.onClose("error");
      view.onJoin({
        rendered: rendered(true, "b"),
        liveview_version: view.liveSocket.version(),
      });
      expect(document.getElementById("p-btn")?.textContent).toBe("b");
      expect(
        document.getElementById("p-btn")?.hasAttribute("data-phx-ref-lock"),
      ).toBe(false);
      expect(view.clone).toBeNull();

      update({ 1: "c" });
      expect(document.getElementById("p-btn")?.textContent).toBe("c");
    });

    test("moves unchanged LiveComponent into portal and retargets unchanged function component portal (PHX_SKIP)", () => {
      update({
        0: 1,
        1: "",
        2: "#portal-target",
        3: { 0: "Float", r: 1, s: ['<div id="floating">', "</div>"] },
        s: [
          '<div id="portal-target"></div><div id="portal-target-2"></div><div id="inline">',
          "</div>",
          '<template id="pf" data-phx-portal="',
          '">',
          "</template>",
        ],
        c: {
          1: {
            0: "Modal Body",
            r: 1,
            s: ['<div id="modal-comp" phx-hook="Hook">', "</div>"],
          },
        },
      });
      const modalComp = document.getElementById("modal-comp")!;
      const floating = document.getElementById("floating")!;
      expect(calls).toEqual(["mounted modal-comp"]);

      // Move unchanged CID 1 into a new portal and retarget unchanged function component portal.
      update({
        0: "",
        1: {
          0: 1,
          s: [
            '<template id="pm" data-phx-portal="#portal-target">',
            "</template>",
          ],
        },
        2: "#portal-target-2",
      });

      expect(document.querySelector("#portal-target #modal-comp")).toBe(
        modalComp,
      );
      expect(modalComp.textContent).toBe("Modal Body");
      expect(document.querySelector("#portal-target-2 #floating")).toBe(
        floating,
      );
      expect(calls).toEqual(["mounted modal-comp"]);
    });

    test.each([false, true])(
      "changing portal content root ID retires the old wrapper, hook, and CID (locked=%p)",
      (withLock) => {
        const pushes: Array<[string, any]> = [];
        (view as any).channel.push = (event: string, payload: any) => {
          pushes.push([event, payload]);
          return {
            receive: () => ({ receive: () => ({ receive: () => {} }) }),
          };
        };

        update({
          0: '<div id="portal-target"></div>',
          1: 1,
          s: [
            '<button id="btn"></button>',
            '<template id="active-modal" data-phx-portal="#portal-target">',
            "</template>",
          ],
          c: {
            1: {
              0: "Item 1",
              r: 1,
              s: ['<div id="modal-1" phx-hook="Hook">', "</div>"],
            },
          },
        });
        expect(document.getElementById("modal-1")?.textContent).toBe("Item 1");

        const ref = withLock
          ? view.putRef(
              [
                {
                  el: document.getElementById("btn")!,
                  lock: true,
                  loading: true,
                },
              ],
              "click",
              "click",
            )[0]
          : null;

        update({
          0: '<section id="portal-target"></section>',
          1: 2,
          c: {
            2: {
              0: "Item 2",
              r: 1,
              s: ['<div id="modal-2" phx-hook="Hook">', "</div>"],
            },
          },
        });
        if (ref !== null) view.undoRefs(ref, "click");

        expect(document.getElementById("modal-2")?.textContent).toBe("Item 2");
        expect(document.getElementById("modal-1")).toBeNull();
        expect(calls).toContain("destroyed modal-1");
        expect(
          pushes.some(
            ([ev, p]) => ev === "cids_will_destroy" && p.cids.includes(1),
          ),
        ).toBe(true);
      },
    );

    test("defers hook/InfiniteScroll mount on detached portals until reattach and skips removed children on reattach", () => {
      const hookStates: boolean[] = [];
      (view.liveSocket as any).hooks = {
        ...((view.liveSocket as any).hooks || {}),
        CheckConn: {
          mounted(this: any) {
            hookStates.push(this.el.isConnected);
          },
        },
      };
      update({
        0: '<div id="portal-target"></div>',
        1: '<div id="kid" data-phx-parent-id="root" data-phx-session="c" data-phx-static=""></div>',
        s: [
          "",
          '<template id="tp" data-phx-portal="#portal-target"><div id="wrap">',
          "</div></template>",
        ],
      });
      const child = view.getChildById("kid");
      expect(child).toBeDefined();
      (child as any).channel.push = () => ({
        receive: () => ({ receive: () => ({ receive: () => {} }) }),
      });
      (child as any).channel.leave = () => ({
        receive: (_k: string, cb: () => void) => (
          cb(),
          { receive: () => ({ receive: () => {} }) }
        ),
      });

      // Detach portal by removing target; add phx-viewport-top & hook while detached.
      update({ 0: "" });
      child.onJoin({
        rendered: { s: ['<span id="kid-body">Hi</span>'] },
        liveview_version: view.liveSocket.version(),
      });
      expect(() =>
        update({
          1: '<div id="kid" data-phx-parent-id="root" data-phx-session="c" data-phx-static=""></div><div id="sc" phx-viewport-top="top"></div><div id="hk" phx-hook="CheckConn"></div>',
        }),
      ).not.toThrow();
      expect(hookStates).toEqual([]);

      // Reattach target in the same diff that removes #kid: #kid must not flush, #hk mounts connected.
      update({
        0: '<div id="portal-target"></div>',
        1: '<div id="sc" phx-viewport-top="top"></div><div id="hk" phx-hook="CheckConn"></div>',
      });
      expect(hookStates).toEqual([true]);
      expect(child.isDestroyed()).toBe(true);
      expect(document.getElementById("kid-body")).toBeNull();
    });

    test("keeps locked portal alive when replaced behind a lock and preserves stream items when moving component out of portal", () => {
      update({
        0: '<template id="pl" data-phx-portal="#portal-target"><div id="old-box" phx-hook="Hook">old</div></template>',
        1: 10,
        2: 20,
        c: {
          1: {
            0: {
              k: {
                0: { 0: "s1", 1: "A" },
                1: { 0: "s2", 1: "B" },
                kc: 2,
              },
              stream: [
                "0",
                [
                  ["s2", -1, null, false],
                  ["s1", -1, null, false],
                ],
                [],
              ],
              s: ['<li id="', '">', "</li>"],
            },
            r: 1,
            s: ['<div id="c1"><ul id="cs" phx-update="stream">', "</ul></div>"],
          },
          10: {
            0: {
              0: 1,
              s: [
                '<template id="pc" data-phx-portal="#portal-target">',
                "</template>",
              ],
            },
            r: 1,
            s: ['<div id="c10">', "</div>"],
          },
          20: { 0: "", r: 1, s: ['<div id="c20">', "</div>"] },
        },
        s: [
          '<div id="portal-target"></div><div id="locked">',
          "</div>",
          "",
          "",
        ],
      });
      const [ref] = view.putRef(
        [{ el: document.getElementById("locked")!, lock: true, loading: true }],
        "hold",
        "click",
      );

      // Remove and re-add #pl with a new root ID behind #locked.
      update({ 0: "" });
      update({
        0: '<template id="pl" data-phx-portal="#portal-target"><div id="new-box">new</div></template>',
      });
      expect(document.querySelector("#portal-target #old-box")).not.toBeNull();

      // Move CID 1 out of CID 10's portal into CID 20 in a component-only diff.
      update({ c: { 10: { 0: "" }, 20: { 0: 1 } } });
      view.undoRefs(ref, "hold");

      expect(document.querySelector("#portal-target #new-box")).not.toBeNull();
      expect(document.querySelector("#portal-target #old-box")).toBeNull();
      expect(
        Array.from(document.querySelectorAll("#c20 #cs li"), (el) => el.id),
      ).toEqual(["s1", "s2"]);
    });

    test("moving a LiveComponent out of a closing portal into a stream row after portal re-render preserves live node and hook", () => {
      update({
        0: "v1",
        1: {
          0: 1,
          s: [
            '<template id="p-close" data-phx-portal="#portal-target"><div id="wrap">',
            "</div></template>",
          ],
        },
        2: { k: { kc: 0 }, stream: ["0", [], []], s: ["", ""] },
        c: {
          1: {
            0: "Card Body",
            r: 1,
            s: ['<div id="card" phx-hook="Hook"><b>', "</b><input></div>"],
          },
        },
        s: [
          '<div id="portal-target"></div><span>',
          "</span>",
          '<div id="rows" phx-update="stream">',
          "</div>",
        ],
      });
      const card = document.getElementById("card")!;
      (card.querySelector("input") as HTMLInputElement).value = "typed";
      expect(calls).toEqual(["mounted card"]);

      // Re-render the portal first so the inert <template> content holds a data-phx-skip shell.
      update({ 0: "v2" });

      // Close portal and move unchanged CID 1 into the stream in one diff.
      update({
        1: "",
        2: {
          k: { 0: { 0: 1 }, kc: 1 },
          stream: ["0", [["card", -1, null, false]], []],
        },
      });

      const inStream = document.querySelector("#rows #card")!;
      expect(inStream).toBe(card);
      expect(inStream.hasAttribute("data-phx-skip")).toBe(false);
      expect((inStream.querySelector("input") as HTMLInputElement).value).toBe(
        "typed",
      );
      expect(calls).toEqual(["mounted card"]);
    });
  });
});
