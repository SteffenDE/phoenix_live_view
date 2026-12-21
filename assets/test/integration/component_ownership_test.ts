import { Socket } from "phoenix";
import LiveSocket from "phoenix_live_view/live_socket";
import { rootContainer, simulateJoinedView } from "../test_helpers";

// Cards can move between the LiveView template, columns inside stream
// items, and independently updated components. Columns can move between
// boards as well. Each card streams its comments, so those rows only exist
// in the DOM. To replay a session use FUZZ_SEED=42 FUZZ_RUNS=1.
//
// Each server state lists each component in at most one place. A move
// can be one render of the common owner, or a removal and an insertion
// queued before the client acknowledges destruction. The page can lag
// behind while locked. The original comments must survive both cases.
const RUNS = Number(process.env.FUZZ_RUNS || 500);
const STEPS = 60;

type Diff = Record<string | number, any>;
type Column = { cid: number; cards: number[]; text: number; row?: string };
type Place = Column | { cid: null; cards: number[] };
type Board = { cid: number; columns: Column[] };

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

// mulberry32
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** The state of the server and the diffs that it sends. */
class Server {
  pool: Place = { cid: null, cards: [] };
  left: Column | null = { cid: 1, cards: [], text: 0 };
  right: Column = { cid: 2, cards: [], text: 0 };
  // The component with CID 3 renders this column.
  nested: Column | null = { cid: 4, cards: [], text: 0 };
  rows: Column[] = [];
  boards: Board[] = [
    { cid: 5, columns: [] },
    { cid: 6, columns: [] },
  ];
  // All columns that were in a board.
  boardColumns: Column[] = [];
  texts = new Map<number, string>();
  // A move queues the insertion before a removal report can reach the server.
  comments = new Map<number, string[]>();
  destroyed = new Set<number>();
  // Components that the client reported. They render in full when used again.
  private marked = new Set<number>();
  private ticks = 0;
  private nextCID = 10;

  constructor(private rand: () => number) {}

  pick<T>(values: readonly T[]): T {
    return values[Math.floor(this.rand() * values.length)];
  }

  columns(): Column[] {
    const { left, right, nested, rows } = this;
    const inBoards = this.boardColumns.filter((c) => this.boardsOf(c).length);
    return [left, right, nested, ...rows, ...inBoards].filter(
      (column) => column !== null,
    );
  }

  places(): Place[] {
    return [this.pool, ...this.columns()];
  }

  boardsOf(column: Column): Board[] {
    return this.boards.filter(({ columns }) => columns.includes(column));
  }

  /** The cards and columns that a place or a board lists. */
  listed(): Set<number> {
    const listed = [
      ...this.places().flatMap(({ cards }) => cards),
      ...this.boards.flatMap(({ columns }) => columns.map(({ cid }) => cid)),
    ];
    const unique = new Set(listed);
    if (listed.length !== unique.size)
      throw new Error("duplicate server placement");
    return unique;
  }

  placesOf(card: number): Place[] {
    return this.places().filter(({ cards }) => cards.includes(card));
  }

  join(): Diff {
    this.addRow();
    this.addRow();
    this.boards.forEach((board) => this.addBoardColumn(board));
    const c: Diff = {
      3: {
        0: "0",
        1: this.nested!.cid,
        s: ['<div id="parent"><i>', "</i>", "</div>"],
        r: 1,
      },
    };
    // Start with a card in each place, so that several cards can move together.
    this.places().forEach((place) => {
      const cid = this.createCard(place);
      const id = `comment-${this.nextCID++}`;
      this.comments.get(cid)!.push(id);
      c[cid] = this.card(cid, id);
    });
    this.columns().forEach((column) => (c[column.cid] = this.column(column)));
    this.boards.forEach((board) => {
      c[board.cid] = {
        0: { ...this.boardList(board, c), s: ["", ""] },
        s: [`<nav id="board-${board.cid}">`, "</nav>"],
        r: 1,
      };
    });
    return {
      0: { ...this.cards(this.pool, c), s: ["", ""] },
      1: "0",
      2: { ...this.stream(this.rows), s: ['<li id="', '">', "</li>"] },
      3: this.left!.cid,
      4: this.right.cid,
      5: 3,
      6: 5,
      7: 6,
      s: [
        '<div id="pool">',
        "</div><p>",
        '</p><ul id="rows" phx-update="stream">',
        "</ul>",
        "",
        "",
        "",
        "",
        "",
      ],
      c,
    };
  }

  willDestroy(cids: number[]) {
    cids.forEach((cid) => {
      this.marked.add(cid);
      if (!this.listed().has(cid)) this.comments.delete(cid);
    });
  }

  // Like Diff.delete_component/2, ignore components that rendered since.
  destroy(cids: number[]): number[] {
    const deleted = cids.filter((cid) => this.marked.has(cid));
    deleted.forEach((cid) => this.destroyed.add(cid));
    return deleted;
  }

  first: [string, Diff, Set<number>] | null = null;
  /** Change something. Return a description and the diff. */
  next(): [string, Diff] {
    this.first = null;
    const listed = [...this.listed()].filter((cid) => this.texts.has(cid));
    const board = this.pick(this.boards);
    const other = this.boards.find((b) => b !== board);
    const place = this.pick(this.places());
    const column = this.pick(this.columns());
    const row = this.pick(this.rows);
    const card = this.pick(listed);

    switch (this.pick(Server.actions)) {
      case "create": {
        const cid = this.createCard(place);
        return [`create ${cid} in ${name(place)}`, this.render(place)];
      }
      case "move":
      case "move several": {
        if (!card || place.cards.includes(card)) break;
        const from = this.placesOf(card)[0];
        const peers = [this.pool, this.left, this.right];
        const common = peers.includes(from) && peers.includes(place);

        const group = from.cards.filter(
          (cid) => cid === card || this.rand() < 0.45,
        );
        from.cards = from.cards.filter((cid) => !group.includes(cid));
        const label = `move ${group} from ${name(from)} to ${name(place)}`;
        if (common && this.rand() < 0.5) {
          place.cards.push(...group);
          const diff: Diff = {},
            c: Diff = {};
          for (const owner of [from, place]) {
            if (owner.cid === null) diff[0] = this.cards(owner, c);
            else {
              diff[owner === this.left ? 3 : 4] = owner.cid;
              c[owner.cid] = { 1: this.cards(owner, c) };
            }
          }
          return [label + " in one render", withComponents(diff, c)];
        }
        this.first = [label + " remove", this.render(from), this.listed()];
        // Split moves remove the card in one diff and reinsert it in the next;
        // DOM-only stream comments are only guaranteed across single-diff moves.
        group.forEach((cid) => this.comments.delete(cid));
        place.cards.push(...group);
        return [label + " insert", this.render(place)];
      }
      case "remove": {
        if (!place.cards.length) break;
        const removed = this.pick(place.cards);
        place.cards.splice(place.cards.indexOf(removed), 1);
        return [`remove ${removed} from ${name(place)}`, this.render(place)];
      }
      case "remove several": {
        const cards = place.cards.filter(() => this.rand() < 0.7);
        if (!cards.length) break;
        place.cards = place.cards.filter((cid) => !cards.includes(cid));
        return [`remove ${cards} from ${name(place)}`, this.render(place)];
      }
      case "render":
        return [`render ${name(place)} again`, this.render(place)];
      case "edit card": {
        if (!card) break;
        this.texts.set(card, `${this.texts.get(card)}!`);
        const full = this.marked.has(card);
        const diff = full ? this.card(card) : { 1: this.texts.get(card) };
        return [`edit ${card}`, { c: { [card]: diff } }];
      }
      case "comment": {
        if (!card) break;
        const id = `comment-${this.nextCID++}`;
        this.comments.get(card)?.push(id);
        const full = this.marked.has(card);
        const diff = full ? this.card(card, id) : { 2: comments(card, id) };
        return [`add ${id} to ${card}`, { c: { [card]: diff } }];
      }
      case "edit column":
        column.text++;
        return [
          `edit ${name(column)}`,
          { c: { [column.cid]: { 0: String(column.text) } } },
        ];
      case "edit parent":
        return ["edit parent", { c: { 3: { 0: String(++this.ticks) } } }];
      case "edit view":
        return ["edit view", { 1: String(++this.ticks) }];
      case "remove left":
        if (!this.left || this.rand() < 0.5) break;
        this.left = null;
        return ["remove left column", { 3: "" }];
      case "remove nested":
        if (!this.nested || this.rand() < 0.5) break;
        this.nested = null;
        return ["remove nested column", { c: { 3: { 1: "" } } }];
      case "create board column": {
        const added = this.addBoardColumn(board);
        return [
          `create ${name(added)} in board-${board.cid}`,
          this.renderBoard(board),
        ];
      }
      case "move board column": {
        const moved = this.pick(other!.columns);
        if (!moved || board.columns.includes(moved)) break;
        other!.columns = other!.columns.filter((c) => c !== moved);
        if (this.rand() < 0.5) {
          board.columns.push(moved);
          const c: Diff = {};
          for (const owner of this.boards)
            c[owner.cid] = { 0: this.boardList(owner, c) };
          return [
            `move ${name(moved)} to board-${board.cid} in one render`,
            { 6: 5, 7: 6, c },
          ];
        }
        this.first = [
          `remove ${name(moved)} from board-${other!.cid}`,
          this.renderBoard(other!),
          this.listed(),
        ];
        moved.cards.forEach((cid) => this.comments.delete(cid));
        board.columns.push(moved);
        return [
          `add ${name(moved)} to board-${board.cid}`,
          this.renderBoard(board),
        ];
      }
      case "remove board column": {
        const removed = this.pick(board.columns);
        if (!removed) break;
        board.columns = board.columns.filter((c) => c !== removed);
        return [
          `remove ${name(removed)} from board-${board.cid}`,
          this.renderBoard(board),
        ];
      }
      case "insert row": {
        const added = this.addRow();
        return [`insert ${name(added)}`, this.renderRow(added)];
      }
      case "insert row with limit": {
        const added = this.addRow();
        const limit = this.pick([-1, -2]);
        this.rows = this.rows.slice(limit);
        return [
          `insert ${name(added)}, limit ${limit}`,
          this.renderRow(added, limit),
        ];
      }
      case "insert row again": {
        if (!row) break;
        const c: Diff = {};
        if (this.marked.has(row.cid)) c[row.cid] = this.column(row, c);
        const diff = { 2: this.stream([row]) };
        return [`insert ${name(row)} again`, withComponents(diff, c)];
      }
      case "delete row":
        if (!row) break;
        this.rows = this.rows.filter((other) => other !== row);
        return [`delete ${name(row)}`, { 2: this.stream([], [row.row!]) }];
      case "reset rows":
        this.rows = this.rows.filter(() => this.rand() < 0.6);
        return [
          `reset rows to ${this.rows.map(name)}`,
          { 2: this.stream(this.rows, [], true) },
        ];
    }
    return this.next();
  }

  private static actions = [
    "create",
    "move",
    "move",
    "move",
    "remove",
    "remove",
    "remove",
    "move several",
    "move several",
    "remove several",
    "remove several",
    "render",
    "edit card",
    "comment",
    "comment",
    "edit column",
    "edit parent",
    "edit view",
    "remove left",
    "remove nested",
    "create board column",
    "move board column",
    "move board column",
    "move board column",
    "remove board column",
    "remove board column",
    "insert row",
    "insert row with limit",
    "insert row again",
    "delete row",
    "reset rows",
  ] as const;

  private addRow(): Column {
    const cid = this.nextCID++;
    const row = { cid, cards: [], text: 0, row: `row-${cid}` };
    this.rows.push(row);
    return row;
  }

  private addBoardColumn(board: Board): Column {
    const column = { cid: this.nextCID++, cards: [], text: 0 };
    this.marked.add(column.cid);
    this.boardColumns.push(column);
    board.columns.push(column);
    return column;
  }

  private boardList({ columns }: Board, c: Diff): Diff {
    columns.forEach((column) => {
      if (this.marked.has(column.cid)) c[column.cid] = this.column(column, c);
    });
    const entries = columns.map(({ cid }) => ({ 0: cid }));
    return { k: { ...entries, kc: entries.length } };
  }

  private renderBoard(board: Board): Diff {
    const c: Diff = {};
    c[board.cid] = { 0: this.boardList(board, c) };
    return { c };
  }

  private render(place: Place): Diff {
    const c: Diff = {};
    const cards = this.cards(place, c);
    if (place.cid === null) return withComponents({ 0: cards }, c);
    c[place.cid] = { 1: cards };
    return { c };
  }

  private renderRow(row: Column, limit: number | null = null): Diff {
    const c: Diff = {};
    c[row.cid] = this.column(row, c);
    return { 2: this.stream([row], [], false, limit), c };
  }

  private stream(
    rows: Column[],
    deletes: string[] = [],
    reset = false,
    limit: number | null = null,
  ): Diff {
    const inserts = rows.map(({ row }) => [row, -1, limit, false]).reverse();
    return {
      k: {
        ...rows.map(({ row, cid }) => ({ 0: row, 1: cid })),
        kc: rows.length,
      },
      stream: ["rows", inserts, deletes, ...(reset ? [true] : [])],
    };
  }

  private column(column: Column, c: Diff = {}): Diff {
    this.marked.delete(column.cid);
    return {
      0: String(column.text),
      1: { ...this.cards(column, c), s: ["", ""] },
      s: [`<section id="column-${column.cid}"><i>`, "</i>", "</section>"],
      r: 1,
    };
  }

  // The server omits unchanged components from the diff.
  private cards({ cards }: Place, c: Diff): Diff {
    cards.forEach((cid) => {
      if (this.marked.has(cid)) c[cid] = this.card(cid);
    });
    return { k: { ...cards.map((cid) => ({ 0: cid })), kc: cards.length } };
  }

  private createCard(place: Place): number {
    const cid = this.nextCID++;
    this.texts.set(cid, `text ${cid}`);
    this.comments.set(cid, []);
    this.marked.add(cid);
    place.cards.push(cid);
    return cid;
  }

  private card(cid: number, comment?: string): Diff {
    this.marked.delete(cid);
    return {
      0: String(cid),
      1: this.texts.get(cid),
      2: { ...comments(cid, comment), s: ['<li id="', '"></li>'] },
      s: [
        '<div id="card-',
        '"><b>',
        `</b><ul id="comments-${cid}" phx-update="stream">`,
        "</ul></div>",
      ],
      r: 1,
    };
  }
}

const comments = (card: number, id?: string): Diff => ({
  k: id ? { 0: { 0: id }, kc: 1 } : { kc: 0 },
  stream: [`${card}-0`, id ? [[id, -1, null, false]] : [], []],
});

// The server only sends the key for components if one changed.
const withComponents = (diff: Diff, c: Diff): Diff =>
  Object.keys(c).length ? { ...diff, c } : diff;

const name = ({ cid }: Place) => (cid === null ? "pool" : `column-${cid}`);

const run = async (seed: number) => {
  const server = new Server(random(seed));
  const problems: string[] = [];
  const log: string[] = [];
  const queue: [string, () => void][] = [];
  // The cards that are listed after the last message that the client received.
  let listed = new Set<number>();

  const socket = new LiveSocket("/live", Socket);
  const root = rootContainer("");
  root.setAttribute("data-phx-session", "session");
  const view: any = simulateJoinedView(root, socket);
  view.pushWithReply = (_ref, event: string, { cids }: { cids: number[] }) => {
    let deleted: number[] = [];
    if (event === "cids_will_destroy") {
      server.willDestroy(cids);
      cids
        .filter((cid) => listed.has(cid))
        .forEach((cid) => problems.push(`${cid} was reported`));
    } else {
      deleted = server.destroy(cids);
      deleted
        .filter((cid) => server.listed().has(cid))
        .forEach((cid) => problems.push(`${cid} was destroyed`));
    }
    return new Promise((resolve) => {
      const reply = { type: "ok", resp: { cids: deleted } };
      queue.push([`reply to ${event} ${cids}`, () => resolve(reply)]);
    });
  };

  const deliver = async () => {
    const [label, message] = queue.shift()!;
    log.push(`client: ${label}`);
    message();
    // The client handles replies in several promise callbacks.
    for (let i = 0; i < 40; i++) await Promise.resolve();
    for (const node of [root, view.clone?.el]) {
      if (!node) continue;
      const seen = new Set<string>();
      for (const el of node.querySelectorAll("[data-phx-component]")) {
        const cid = el.getAttribute("data-phx-component");
        if (seen.has(cid)) problems.push(`two copies of ${cid} after ${label}`);
        seen.add(cid);
      }
    }
  };
  const change = (): [string, () => void] => {
    const [label, next] = server.next();
    if (server.first) {
      const [remove, removal, interim] = server.first;
      log.push(`server: ${remove}`);
      const first = clone(removal);
      queue.push([
        remove,
        () => {
          listed = interim;
          view.update(first, []);
        },
      ]);
    }
    log.push(`server: ${label}`);
    const diff = clone(next);
    const cards = server.listed();
    return [
      label,
      () => {
        listed = cards;
        view.update(diff, []);
      },
    ];
  };

  view.update(clone(server.join()), []);
  for (let i = 0; i < STEPS; i++) {
    const action = server.pick([
      "change",
      "change",
      "deliver",
      "deliver",
      "lock",
    ]);
    if (action === "change") {
      queue.push(change());
    } else if (action === "lock") {
      const els = root.querySelectorAll("section, b, ul, li, div, nav");
      const el = server.pick([...els]);
      const target = [{ el, lock: true, loading: true }];
      const [ref] = view.putRef(target, "event", "click");
      log.push(`client: lock ${el.id}`);
      const reply = server.pick([true, false]) ? change()[1] : () => {};
      queue.push([
        `ack ${el.id}`,
        () => view.undoRefs(ref, "event", null, reply),
      ]);
    } else if (queue.length) {
      await deliver();
    }
  }
  while (queue.length) await deliver();

  if (
    view.destroyReports.size ||
    view.clone ||
    root.querySelector("[data-phx-ref-lock]")
  )
    problems.push("leftover pending DOM or lock");
  server.boardColumns.forEach((column) => {
    const boards = server.boardsOf(column).map(({ cid }) => `board-${cid}`);
    const shown = [...root.querySelectorAll(`[id="column-${column.cid}"]`)].map(
      (el) => `${el.parentElement!.id}: ${el.firstElementChild!.textContent}`,
    );
    const valid = boards.map((board) => `${board}: ${column.text}`);
    if (boards.length === 0) {
      if (shown.length) problems.push(`${name(column)} is still in ${shown}`);
      if (!server.destroyed.has(column.cid)) {
        problems.push(`${name(column)} leaked`);
      }
    } else if (shown.length !== 1 || !valid.includes(shown[0])) {
      problems.push(`${name(column)} is in [${shown}], not in [${valid}]`);
    }
  });
  server.texts.forEach((text, cid) => {
    const places = server.placesOf(cid).map(name);
    const shown = [...root.querySelectorAll(`[id="card-${cid}"]`)].map(
      (el) => `${el.closest("section, #pool")?.id}: ${el.textContent}`,
    );
    const list = root.querySelectorAll(`#comments-${cid} > li`);
    const found = [...list].map(({ id }) => id).join(", ");
    const expected = server.comments.get(cid)?.join(", ");
    if (places.length && expected !== undefined && found !== expected) {
      problems.push(`card ${cid} has comments [${found}], not [${expected}]`);
    }
    const valid = places.map((place) => `${place}: ${text}`);
    if (places.length === 0) {
      if (shown.length) problems.push(`card ${cid} is still in ${shown}`);
      if (!server.destroyed.has(cid)) problems.push(`card ${cid} leaked`);
    } else if (shown.length !== 1 || !valid.includes(shown[0])) {
      problems.push(`card ${cid} is in [${shown}], not in one of [${valid}]`);
    }
  });
  socket.destroyAllViews();
  document.body.innerHTML = "";
  return { problems, log };
};

test("moves preserve cards and streamed comments across locks", async () => {
  const failures: string[] = [];
  const start = Number(process.env.FUZZ_SEED || 0);
  for (let seed = start; seed < start + RUNS; seed++) {
    const { problems, log } = await run(seed);
    if (problems.length) {
      failures.push([`seed ${seed}`, ...log, ...problems].join("\n"));
      if (failures.length === 5) break;
    }
  }
  expect(failures).toEqual([]);
}, 600_000);
