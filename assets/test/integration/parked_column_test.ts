import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("moving from a column inside a locked board", () => {
  let socket: LiveSocket,
    view: any,
    root: HTMLElement,
    pushes: any[],
    hooks: string[];
  const byId = (id: string) => root.querySelector("#" + id)!;
  const change = (c: object) => view.update({ c }, []);
  const lock = (id: string) =>
    view.putRef(
      [{ el: byId(id), lock: true, loading: true }],
      "hold",
      "hook",
    )[0];
  const unlock = (ref: number) => view.undoRefs(ref, "hold");
  const drain = async () => {
    for (let i = 0; i < pushes.length; i++) {
      const { resolve, cids } = pushes[i];
      resolve({ type: "ok", resp: { cids } });
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  const removals = () =>
    pushes.filter((p) => p.event === "cids_destroyed").flatMap((p) => p.cids);
  const component = (id: string, child: number | "") => ({
    0: child,
    s: [`<section id="${id}">`, "</section>"],
    r: 1,
  });
  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
    root = rootContainer("");
    root.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(root, socket);
    pushes = [];
    hooks = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          hooks.push("mount");
        },
        destroyed() {
          hooks.push("destroy");
        },
      },
    };
    view.pushWithReply = (_ref: any, event: string, payload: object) =>
      new Promise((resolve) => pushes.push({ event, ...payload, resolve }));
    view.update(
      {
        0: 1,
        1: 2,
        2: 3,
        s: ["", "", "", ""],
        c: {
          1: component("old-board", 4),
          2: component("board", ""),
          3: component("destination", ""),
          4: component("source", 5),
          5: {
            0: {
              k: { 0: { 0: "comment" }, kc: 1 },
              s: ['<li id="', '">comment</li>'],
              stream: ["5-0", [["comment", -1, null, false]], []],
            },
            s: [
              "<article id='card' phx-hook='Card'><ul id='comments' phx-update='stream'>",
              "</ul></article>",
            ],
            r: 1,
          },
        },
      },
      [],
    );
  });
  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  describe.each([
    ["board", "destination"],
    ["destination", "board"],
  ])("lock %s then %s", (a, b) => {
    describe.each(["split", "atomic"])("%s column move", (col) => {
      describe.each(["split", "atomic"])("%s move", (kind) => {
        test.each([
          "delete",
          "keep",
          "return",
          "remove source",
          "delete card",
          "delete both",
        ])("%s", async (action) => {
          const original = byId("card");
          const comment = byId("comment");
          const first = lock(a);
          const second = lock(b);
          // All operations remove from the old parent before insertion.
          if (col === "split") {
            change({ 1: { 0: "" } });
            change({ 2: { 0: 4 } });
          } else {
            view.update({ 0: 1, 1: 2, c: { 1: { 0: "" }, 2: { 0: 4 } } }, []);
          }
          expect(byId("source")).toBeNull();
          if (kind === "split") {
            change({ 4: { 0: "" } });
            change({ 3: { 0: 5 } });
          } else {
            view.update(
              { 1: 2, 2: 3, c: { 2: { 0: 4 }, 4: { 0: "" }, 3: { 0: 5 } } },
              [],
            );
          }
          expect(byId("card")).toBeNull();
          if (action === "delete" || action === "delete both")
            view.update({ 2: "" }, []);
          if (action === "remove source" || action === "delete both")
            change({ 2: { 0: "" } });
          if (action === "return" || action === "delete card")
            change({ 3: { 0: "" } });
          if (action === "return") change({ 4: { 0: 5 } });
          await drain();
          unlock(first);
          expect(root.querySelectorAll("#card").length).toBeLessThanOrEqual(1);
          unlock(second);
          await drain();
          if (action.startsWith("delete")) {
            expect(byId("card")).toBeNull();
            expect(removals().filter((cid) => cid === 5)).toEqual([5]);
            expect(hooks).toEqual(["mount", "destroy"]);
          } else {
            expect(byId("card")).toBe(original);
            expect(byId("comment")).toBe(comment);
            expect(byId("card").parentElement!.id).toBe(
              action === "return" ? "source" : "destination",
            );
            expect(removals()).not.toContain(5);
            expect(hooks).toEqual(["mount"]);
          }
          expect(view.clone).toBeNull();
          expect(view.pendingRemoval.size).toBe(0);
          expect(view.destroyReports.size).toBe(0);
        });
      });
    });
  });
});
