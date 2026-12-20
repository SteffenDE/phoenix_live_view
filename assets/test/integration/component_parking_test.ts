import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("parking a component while cids_will_destroy is pending", () => {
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

  test.each(["none", "left", "right", "card", "other"])(
    "remove first with %s locked",
    async (id) => {
      const original = byId("card");
      const ref = id === "none" ? null : lock(id);
      (byId("draft") as HTMLInputElement).value = "typed";
      remove();
      insert();
      if (pushes.length) await reply();
      if (ref !== null) unlock(ref);
      expect(byId("card")).toBe(original);
      expect(byId("right").contains(original)).toBe(true);
      expect((byId("draft") as HTMLInputElement).value).toBe("typed");
      expect(lifecycle()).toEqual(["mount card"]);
      expect(sent()).not.toContain("cids_destroyed");
      expect(view.pendingRemoval.size).toBe(0);
      expect(root.querySelector("[data-phx-ref-lock]")).toBeNull();
      expect(view.clone).toBeNull();
    },
  );
  test.each(["none", "other"])(
    "an edit in the gap is applied once the card returns with %s locked",
    async (id) => {
      const card = byId("card");
      const ref = id === "none" ? null : lock(id);
      remove();
      change({ 3: { 0: "edited" } });
      if (ref !== null) unlock(ref);
      expect(events).toEqual(["mount card"]);
      insert();
      await reply();
      expect(byId("card")).toBe(card);
      expect(card.textContent).toBe("edited");
      expect(events).toEqual(["mount card", "update card"]);
      expect(view.clone).toBeNull();
    },
  );
  test.each(["none", "other"])(
    "an edit in the gap to a component in the card is applied with %s locked",
    async (id) => {
      const badge = { 0: "0", s: ["<i id='badge'>", "</i>"], r: 1 };
      change({ 3: { 1: 4 }, 4: badge });
      const [card, child] = [byId("card"), byId("badge")];
      const ref = id === "none" ? null : lock(id);
      remove();
      change({ 4: { 0: "1" } });
      insert();
      if (ref !== null) unlock(ref);
      expect(byId("card")).toBe(card);
      expect(byId("badge")).toBe(child);
      expect(child.textContent).toBe("1");
    },
  );
  test.each(["none", "other"])(
    "a removed card returns with a component that was elsewhere with %s locked",
    (id) => {
      const badge = { 0: "0", s: ["<i id='badge'>", "</i>"], r: 1 };
      change({ 3: { 1: 4 }, 4: badge });
      const child = byId("badge");
      const ref = id === "none" ? null : lock(id);
      remove();
      change({ 2: { 0: 4 } });
      expect(byId("right").contains(child)).toBe(true);
      change({ 2: { 0: "" } });
      // The card itself never changed, so the server only sends its new place.
      insert();
      if (ref !== null) unlock(ref);
      expect(byId("badge")).toBe(child);
      expect(byId("card").contains(child)).toBe(true);
    },
  );
  test("a detached edit is discarded if the card never returns", async () => {
    remove();
    // Rendering a parked component on the server clears its deletion mark
    // (C6 / diff.ex), so the client must re-report `cids_will_destroy` to
    // prevent leaking the component if it never returns.
    change({ 3: { 0: "edited" } });
    expect(events).toEqual(["mount card"]);
    await reply(0);
    // The earlier report was superseded by the re-report after the edit.
    expect(events).toEqual(["mount card"]);
    await reply(1);
    expect(events).toEqual(["mount card", "destroy card"]);
    expect(sent()).toEqual([
      "cids_will_destroy",
      "cids_will_destroy",
      "cids_destroyed",
    ]);
    expect(view.clone).toBeNull();
  });
  test("a lock can begin in the gap", async () => {
    const card = byId("card");
    remove();
    const ref = lock("right");
    insert();
    await reply();
    expect(sent()).toEqual(["cids_will_destroy"]);
    unlock(ref);
    expect(byId("card")).toBe(card);
    expect(view.pendingRemoval.size).toBe(0);
  });
  test("a locked card can unlock in the gap", async () => {
    const card = byId("card");
    const ref = lock("card");
    remove();
    unlock(ref);
    insert();
    await reply();
    expect(byId("card")).toBe(card);
    expect(card.hasAttribute("data-phx-ref-lock")).toBe(false);
    expect(view.clone).toBeNull();
  });
  test.each(["none", "other"])(
    "a stale acknowledgement cannot destroy a second removal with %s locked",
    async (id) => {
      const ref = id === "none" ? null : lock(id);
      const card = byId("card");
      remove();
      insert();
      change({ 2: { 0: "" } });
      expect(sent()).toEqual(["cids_will_destroy", "cids_will_destroy"]);
      await reply(0);
      expect(lifecycle()).toEqual(["mount card"]);
      insert();
      await reply(1);
      if (ref !== null) unlock(ref);
      expect(sent()).not.toContain("cids_destroyed");
      expect(byId("card")).toBe(card);
      expect(view.pendingRemoval.size).toBe(0);
    },
  );
  test("a genuine removal destroys the hook exactly once", async () => {
    remove();
    expect(lifecycle()).toEqual(["mount card"]);
    expect(sent()).toEqual(["cids_will_destroy"]);
    await reply();
    expect(sent()).toEqual(["cids_will_destroy", "cids_destroyed"]);
    await reply(1, "ok", { cids: [3] });
    expect(view.pendingRemoval.size).toBe(0);
    expect(lifecycle()).toEqual(["mount card", "destroy card"]);
    expect(view.rendered.get().c[3]).toBeUndefined();
  });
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
    "cleans up on %s",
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
      expect(view.pendingRemoval.size).toBe(0);
      expect(view.destroyReports.size).toBe(0);
    },
  );
  const addChild = () =>
    change({
      3: { 1: 4 },
      4: { 0: "nested", s: ["<i id='child' phx-hook='Card'>", "</i>"], r: 1 },
    });
  test.each(["none", "other"])(
    "a returning parent keeps a nested component with %s locked",
    async (id) => {
      addChild();
      const card = byId("card"),
        child = byId("child");
      const ref = id === "none" ? null : lock(id);
      remove();
      insert();
      await reply();
      if (ref !== null) unlock(ref);
      expect(byId("card")).toBe(card);
      expect(byId("child")).toBe(child);
      expect(lifecycle()).toEqual(["mount card", "mount child"]);
      expect(view.pendingRemoval.size).toBe(0);
      expect(sent()).not.toContain("cids_destroyed");
    },
  );
  test.each(["none", "other"])(
    "a nested component can move independently with %s locked",
    async (id) => {
      addChild();
      const child = byId("child");
      const ref = id === "none" ? null : lock(id);
      remove();
      change({ 2: { 0: 4 } });
      await reply();
      if (ref !== null) unlock(ref);
      expect(byId("child")).toBe(child);
      expect(lifecycle()).toEqual([
        "mount card",
        "mount child",
        "destroy card",
      ]);
      expect(pushes[1].cids).toEqual([3]);
      expect(view.pendingRemoval.size).toBe(0);
    },
  );
  test("an old lock still gets its ack and a new one still blocks", async () => {
    const card = byId("card");
    const ref = lock("card");
    const released = jest.fn();
    card.addEventListener(`phx:undo-lock:${ref}`, released);
    remove();
    change({ 3: { 0: "edited" } });
    insert();
    await reply();
    expect(byId("card")).toBe(card);
    expect(card.textContent).toBe("edited");
    expect(released).not.toHaveBeenCalled();
    unlock(ref);
    expect(released).toHaveBeenCalledTimes(1);

    const next = lock("card");
    change({ 3: { 0: "another edit" } });
    expect(card.textContent).toBe("edited");
    unlock(next);
    expect(card.textContent).toBe("another edit");
    expect(view.clone).toBeNull();
  });
  test.each(["left", "card"])(
    "an edit blocked by %s before removal survives unlock in the gap",
    async (id) => {
      const card = byId("card");
      const ref = lock(id);
      change({ 3: { 0: "before removal" } });
      expect(card.textContent).toBe("initial");
      remove();
      unlock(ref);
      insert();
      await reply();
      expect(byId("card")).toBe(card);
      expect(card.textContent).toBe("before removal");
      expect(view.clone).toBeNull();
    },
  );
});
