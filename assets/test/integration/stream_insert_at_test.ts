import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

describe("stream inserts with a positive index", () => {
  let socket: LiveSocket;
  let mounted: string[];

  // Render a new stream container together with its items.
  const render = (positions: number[]) => {
    const ids = positions.map((_, i) => `item-${i}`);
    const Hook = {
      mounted(this: any) {
        mounted.push(this.el.id);
      },
    };
    socket = new LiveSocket("/live", Socket, { hooks: { Hook } });
    const root = rootContainer("");
    root.setAttribute("data-phx-session", "session");
    const view: any = simulateJoinedView(root, socket);
    view.update(
      {
        0: {
          k: { ...ids.map((id) => ({ 0: id })), kc: ids.length },
          // Insert metadata lists the newest item first.
          stream: [
            "0",
            ids.map((id, i) => [id, positions[i], null, false]).reverse(),
            [],
          ],
          s: ['<li id="', '" phx-hook="Hook"></li>'],
        },
        s: ['<ul id="items" phx-update="stream">', "</ul>"],
      },
      [],
    );
    return Array.from(document.getElementById("items")!.children).map(
      ({ id }) => id,
    );
  };

  beforeEach(() => {
    mounted = [];
  });

  afterEach(() => {
    socket.destroyAllViews();
    document.body.innerHTML = "";
  });

  // Moving an item behind the next one made morphdom visit both forever.
  test.each([
    { positions: [1, 1], expected: [0, 1] },
    { positions: [1, 1, 1], expected: [0, 2, 1] },
    { positions: [1, 1, 1, 1], expected: [0, 3, 2, 1] },
    { positions: [2, 2, 2, 2], expected: [0, 1, 3, 2] },
  ])(
    "are added together with the container at $positions",
    ({ positions, expected }) => {
      expect(render(positions)).toEqual(expected.map((i) => `item-${i}`));
      expect(mounted.sort()).toEqual(positions.map((_, i) => `item-${i}`));
    },
  );
});
