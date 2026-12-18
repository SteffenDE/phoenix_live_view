import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import ViewHook from "phoenix_live_view/view_hook";
import { simulateJoinedView } from "../test_helpers";

describe("linked replay and event replies", () => {
  let socket: LiveSocket;
  const byId = (id: string) => document.getElementById(id)!;
  const join = (id: string, html = "") => {
    const root = document.createElement("div");
    root.id = id;
    root.setAttribute("data-phx-session", id);
    root.innerHTML = html;
    document.body.appendChild(root);
    return simulateJoinedView(root, socket);
  };

  // Hold a real pushWithReply open until the test supplies the server reply.
  const push = (view, el: Element, opts = {}, submit = false) => {
    let reply: (response: object) => void;
    const channel = view.channel;
    const fake = {
      receive(kind, cb) {
        if (kind === "ok") reply = cb;
        return this;
      },
    };
    const spy = jest.spyOn(channel, "push").mockReturnValue(fake);
    const sent = view.pushWithReply(
      () =>
        submit
          ? view.disableForm(el, "save")
          : view.putRef(
              [{ el, lock: true, loading: true }],
              "save",
              "click",
              opts,
            ),
      "event",
      { event: "save" },
    );
    spy.mockRestore();
    return async (diff?: object) => {
      reply(diff ? { diff } : {});
      await sent;
    };
  };

  beforeEach(() => {
    socket = new LiveSocket("/live", Socket);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  test.each([false, true])(
    "push_event sees the released update (different view %s)",
    async (other) => {
      const view = join("inner", '<p id="locked">old</p>');
      const owner = other
        ? join("owner", '<button id="outside">click</button>')
        : view;
      const reply = other
        ? push(owner, byId("outside"), { loading: "#locked" })
        : push(owner, byId("locked"));
      view.update({ s: ['<p id="locked">new</p>'] }, []);
      expect(byId("locked").textContent).toBe("old");
      const seen: string[] = [];
      window.addEventListener(
        "phx:probe",
        () => seen.push(byId("locked").textContent!),
        { once: true },
      );
      await reply({ e: [["probe", {}]] });
      expect(byId("locked").textContent).toBe("new");
      expect(seen).toEqual(["new"]);
    },
  );

  test("a reply event sees the restored submit button", async () => {
    const view = join(
      "root",
      '<form id="form" phx-submit="save"><input id="field"><button id="go">Go</button></form>',
    );
    const button = byId("go") as HTMLButtonElement;
    const reply = push(view, byId("form"), {}, true);
    expect(button.disabled).toBe(true);
    const seen: boolean[] = [];
    window.addEventListener(
      "phx:form-event",
      () => seen.push(button.disabled),
      { once: true },
    );
    await reply({ e: [["form-event", {}]] });
    expect(seen).toEqual([false]);
  });

  test("phx-trigger-action includes a file input in an unchanged function component", async () => {
    const view = join("root");
    view.update(
      {
        0: "",
        1: {
          0: "file",
          s: ['<div><input type="file" id="file" name="', '"></div>'],
          r: 1,
        },
        s: [
          '<form id="form" phx-submit="save" ',
          ">",
          "<button>Go</button></form>",
        ],
      },
      [],
    );
    const submitted: boolean[] = [];
    jest
      .spyOn(HTMLFormElement.prototype, "submit")
      .mockImplementation(function (this: HTMLFormElement) {
        submitted.push(new FormData(this).has("file"));
      });
    const reply = push(view, byId("form"), {}, true);
    expect((byId("file") as HTMLInputElement).disabled).toBe(true);
    await reply({ 0: "phx-trigger-action" });
    expect(submitted).toEqual([true]);
  });

  test("updated can push again without losing the new lock", async () => {
    let pushed = false;
    socket = new LiveSocket("/live", Socket, {
      hooks: {
        Repeat: {
          updated() {
            if (!pushed) {
              pushed = true;
              this.pushEvent("again");
            }
          },
        },
      },
    });
    const view = join(
      "root",
      '<button id="repeat" phx-hook="Repeat">old</button>',
    );
    const reply = push(view, byId("repeat"));
    await reply({ s: ['<button id="repeat" phx-hook="Repeat">new</button>'] });
    expect(pushed).toBe(true);
    expect(byId("repeat").getAttribute("data-phx-ref-lock")).toBe("1");
    expect(byId("repeat").getAttribute("data-phx-ref-loading")).toBe("1");
    view.undoRefs(1, "again");
  });

  test("a LiveComponent stays in a fading parent until removal finishes", async () => {
    let finish!: () => void;
    const transitions = jest
      .spyOn(socket, "transitionRemoves")
      .mockImplementation((_nodes, _view, done) => {
        finish = done;
      });
    const view = join("root");
    view.update(
      {
        0: { 0: 1, s: ['<div id="modal" phx-remove="[]">', "</div>"] },
        1: "0",
        s: ['<button id="outside">click</button>', "<i>", "</i>"],
        c: {
          1: {
            0: "details",
            s: ['<section id="content">', "</section>"],
            r: 1,
          },
        },
      },
      [],
    );
    const reply = push(view, byId("outside"));
    view.update({ 1: "1" }, []);
    await reply({ 0: "" });
    expect(byId("modal").textContent).toBe("details");
    // A second patch during the fade must not run phx-remove again.
    view.update({ 1: "2" }, []);
    expect(transitions).toHaveBeenCalledTimes(1);
    expect(byId("modal").textContent).toBe("details");
    finish();
    expect(byId("modal")).toBeNull();
  });

  test("a LiveComponent with phx-remove stays mounted when its removed parent returns", async () => {
    const calls: string[] = [];
    socket = new LiveSocket("/live", Socket, {
      hooks: {
        Card: {
          mounted: () => calls.push("mounted"),
          destroyed: () => calls.push("destroyed"),
        },
      },
    });
    const view = join("root");
    const parent = () => ({ 0: 1, s: ['<div id="parent">', "</div>"] });
    view.update(
      {
        0: parent(),
        s: ['<button id="outside">click</button>', ""],
        c: {
          1: {
            0: "old",
            s: [
              '<section id="card" phx-hook="Card" phx-remove="[]">',
              "</section>",
            ],
            r: 1,
          },
        },
      },
      [],
    );
    const card = byId("card");
    const reply = push(view, byId("outside"));
    // Only the removed element itself fades. The card is kept like any other one.
    view.update({ 0: "" }, []);
    view.update({ 0: parent(), c: { 1: { 0: "new" } } }, []);
    await reply();
    expect(byId("card")).toBe(card);
    expect(card.textContent).toBe("new");
    expect(calls).toEqual(["mounted"]);
  });

  test("a component that pushes while detached can still be updated on return", async () => {
    const view = join("root");
    view.update(
      {
        0: 1,
        s: ["", ""],
        c: { 1: { 0: "old", s: ['<section id="card">', "</section>"], r: 1 } },
      },
      [],
    );
    const card = byId("card");
    view.update({ 0: "" }, []);
    expect(card.isConnected).toBe(false);
    const reply = push(view, card);
    view.update({ c: { 1: { 0: "in gap" } } }, []);
    await reply();
    view.update({ 0: 1 }, []);
    view.update({ c: { 1: { 0: "final" } } }, []);
    expect(byId("card").getAttribute("data-phx-ref-lock")).toBeNull();
    expect(byId("card").textContent).toBe("final");
  });

  // No update arrived since the push, so the view has no copy yet.
  test.each([
    ["arrives before any update", undefined],
    ["adds the component back", { 0: 1 }],
  ])(
    "a detached component is released when the reply %s",
    async (_name, diff) => {
      const view = join("root");
      view.update(
        {
          0: 1,
          s: ["", ""],
          c: {
            1: { 0: "old", s: ['<section id="card">', "</section>"], r: 1 },
          },
        },
        [],
      );
      const card = byId("card");
      view.update({ 0: "" }, []);
      const reply = push(view, card);
      await reply(diff);
      if (!diff) view.update({ 0: 1 }, []);
      view.update({ c: { 1: { 0: "final" } } }, []);
      expect(byId("card")).toBe(card);
      expect(card.getAttribute("data-phx-ref-lock")).toBeNull();
      expect(card.textContent).toBe("final");
      expect(view.clone).toBeNull();
    },
  );

  test("a JS-assigned ID survives a patch while a different element is locked", async () => {
    const view = join("root", '<button id="lock">x</button><span>old</span>');
    const span = document.querySelector("span")!;
    new ViewHook(view, span, {}).js().setAttribute(span, "id", "client");
    const reply = push(view, byId("lock"));
    view.update({ s: ['<button id="lock">x</button><span>new</span>'] }, []);
    await reply();
    expect(byId("client")).toBe(span);
    expect(span.textContent).toBe("new");
  });
});
