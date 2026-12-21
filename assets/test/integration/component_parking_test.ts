import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("component removal, locks, and cids_will_destroy lifecycle", () => {
  let socket: LiveSocket,
    view: any,
    root: HTMLElement,
    pushes: any[],
    events: string[];
  const byId = (id: string) => root.querySelector("#" + id)!;
  const change = (c: object) => view.update({ c }, []);
  const remove = () => change({ 1: { 0: "" } });
  const insert = () => change({ 2: { 0: 3 } });
  const lock = (id: string) =>
    view.putRef(
      [{ el: byId(id), lock: true, loading: true }],
      "hold",
      "hook",
    )[0];
  const unlock = (ref: number) => view.undoRefs(ref, "hold");
  const reply = async (i = 0, type = "ok", resp = {}) => {
    pushes[i].resolve({ type, resp });
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const sent = () => pushes.map((x) => x.event);
  const lifecycle = () => events.filter((x) => !x.startsWith("update"));

  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
    root = rootContainer("");
    root.setAttribute("data-phx-session", "session");
    view = simulateJoinedView(root, socket);
    pushes = [];
    events = [];
    (socket as any).hooks = {
      Card: {
        mounted() {
          events.push("mount " + (this as any).el.id);
        },
        updated() {
          events.push("update " + (this as any).el.id);
        },
        destroyed() {
          events.push("destroy " + (this as any).el.id);
        },
      },
    };
    view.pushWithReply = (_ref: any, event: string, payload: object) =>
      new Promise((resolve) => pushes.push({ event, ...payload, resolve }));
    view.update(
      {
        0: 1,
        1: 2,
        2: "0",
        s: ["", "", "<p id='other'>", "</p>"],
        c: {
          1: { 0: 3, s: ["<section id='left'>", "</section>"], r: 1 },
          2: { 0: "", s: ["<section id='right'>", "</section>"], r: 1 },
          3: {
            0: "initial",
            1: "",
            s: [
              "<article id='card' phx-hook='Card'><b>",
              "</b><input id='draft'>",
              "</article>",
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

  // Imagine the following DOM and sequence of events:
  //   1. `#left` is locked, so when `#card` is removed from `#left` it remains
  //      visible on the page inside `#left`.
  //   2. `#card` itself is locked, receives an edit ("edited"), and is inserted
  //      into `#right`.
  //   3. `ViewClone.adopt` reuses the still-visible `#card` element (keeping
  //      its own lock intact) while `#left` unlocks independently.
  test("a card still visible in a locked column keeps its own lock when it moves", () => {
    const card = byId("card");
    const outer = lock("left");
    remove();
    expect(byId("left").contains(card)).toBe(true);
    const inner = lock("card");
    const released = jest.fn();
    card.addEventListener(`phx:undo-lock:${inner}`, released);
    change({ 3: { 0: "edited" } });
    insert();

    expect(byId("right").contains(card)).toBe(true);
    expect(root.querySelectorAll("#card")).toHaveLength(1);
    expect(card.textContent).toBe("initial");
    unlock(outer);
    expect(card.textContent).toBe("initial");
    expect(released).not.toHaveBeenCalled();
    unlock(inner);
    expect(released).toHaveBeenCalledTimes(1);
    expect(byId("card")).toBe(card);
    expect(card.textContent).toBe("edited");
    expect(events).toEqual(["mount card", "update card"]);
    expect(sent()).toEqual([]);
    expect(view.clone).toBeNull();
  });

  // A genuine removal destroys the hook immediately, resets change-tracking
  // for the CID, and sends `cids_will_destroy` -> `cids_destroyed`.
  test("a genuine removal destroys the hook immediately and exactly once", async () => {
    remove();
    expect(lifecycle()).toEqual(["mount card", "destroy card"]);
    expect(sent()).toEqual(["cids_will_destroy"]);
    await reply();
    expect(sent()).toEqual(["cids_will_destroy", "cids_destroyed"]);
    await reply(1, "ok", { cids: [3] });
    expect(lifecycle()).toEqual(["mount card", "destroy card"]);
    expect(view.rendered.get().c[3]).toBeUndefined();
  });

  // Rendering an absent component on the server clears its deletion mark
  // (C6 / diff.ex), so the client re-reports `cids_will_destroy` to prevent
  // leaking the component if it never returns.
  test("an edit to an absent component re-reports destruction if it never returns", async () => {
    remove();
    expect(events).toEqual(["mount card", "destroy card"]);
    change({ 3: { 0: "edited" } });
    await reply(0);
    // The earlier report was superseded by the re-report after the edit.
    expect(sent()).toEqual(["cids_will_destroy", "cids_will_destroy"]);
    await reply(1);
    expect(events).toEqual(["mount card", "destroy card"]);
    expect(sent()).toEqual([
      "cids_will_destroy",
      "cids_will_destroy",
      "cids_destroyed",
    ]);
    expect(view.clone).toBeNull();
  });

  // Returning before `cids_will_destroy` resolves mounts a fresh element with
  // full server content (including edits made while absent) and suppresses
  // `cids_destroyed` so the server keeps the CID alive.
  test.each(["none", "other"])(
    "an edit while absent is rendered in full when the card returns (%s locked)",
    async (id) => {
      const card = byId("card");
      const ref = id === "none" ? null : lock(id);
      remove();
      change({ 3: { 0: "edited" } });
      if (ref !== null) unlock(ref);
      insert();
      for (let i = 0; i < pushes.length; i++) await reply(i);
      expect(byId("card")).not.toBe(card);
      expect(byId("right").contains(byId("card"))).toBe(true);
      expect(byId("card").textContent).toBe("edited");
      expect(lifecycle()).toEqual(["mount card", "destroy card", "mount card"]);
      expect(sent()).not.toContain("cids_destroyed");
      expect(view.clone).toBeNull();
    },
  );

  test("a return after confirmation mounts a new card", async () => {
    const card = byId("card");
    remove();
    await reply();
    insert();
    await reply(1, "ok", { cids: [] });
    expect(byId("card")).not.toBe(card);
    expect(lifecycle()).toEqual(["mount card", "destroy card", "mount card"]);
  });

  test.each(["disconnect", "destroy", "rejoin", "error"])(
    "cleans up destroy reports on %s",
    async (action) => {
      remove();
      if (action === "disconnect") view.onClose("closed");
      if (action === "destroy") view.destroy();
      if (action === "rejoin") view.dropPendingRefs();
      if (action === "error")
        jest.spyOn(view, "logError").mockImplementation(() => {});
      await reply(0, action === "error" ? "error" : "ok");
      expect(sent()).toEqual(["cids_will_destroy"]);
      expect(lifecycle()).toEqual(["mount card", "destroy card"]);
      expect(view.destroyReports.size).toBe(0);
    },
  );
});
