/**
 * A minimal model of a LiveView server. It renders a page with components,
 * function components and streams, and sends the same kind of diffs as
 * Phoenix.LiveView.Diff.
 */

export const ZONES = ["before", "outer", "inner", "middle", "other", "after"];
export const COMPONENTS = ["a", "b", "parent", "list"];
export const STREAMS = ["open", "locked", "list"];

type StreamState = {
  items: [id: string, text: string][];
  inserts: [id: string, at: number, limit: number | null][];
  deletes: string[];
  reset: boolean;
};

// Trees have the same format as diffs: statics in `s` and dynamics by index.
type Tree = { s: string[]; r?: 1; [index: number]: Node };
type Node = string | number | Tree | { component: string } | { stream: string };

const isTree = (node: any): node is Tree =>
  typeof node === "object" && "s" in node;
// line breaks are only used for formatting
const html = (s: readonly string[], ...dynamics: Node[]): Tree => ({
  s: s.map((part) => part.replace(/\n\s*/g, "")),
  ...dynamics,
});
// the root of a function component or component, see data-phx-id
const root = (s: readonly string[], ...dynamics: Node[]): Tree => ({
  ...html(s, ...dynamics),
  r: 1,
});

export default class Server {
  text = "0";
  // The order of components in each zone and in the slot of the parent
  places: Record<string, string[]> = {
    before: [],
    outer: ["a", "list"],
    inner: ["parent"],
    middle: [],
    other: [],
    after: [],
    parent: ["b"],
  };
  wrapped: Record<string, boolean> = {};
  assigns: Record<string, { text: string; inner: string; extra: string }> = {};
  streams: Record<string, StreamState> = {};

  private cids: Record<string, number> = {};
  private nextCID = 1;
  private marked = new Set<number>();
  private reported = new Set<number>();
  private rendered: { view?: Tree; components: Record<number, Tree> } = {
    components: {},
  };

  constructor() {
    COMPONENTS.forEach((name) => {
      this.assigns[name] = { text: "0", inner: "0", extra: "" };
    });
    STREAMS.forEach((name) => {
      this.streams[name] = {
        items: [],
        inserts: [],
        deletes: [],
        reset: false,
      };
      this.insert(name, `${name}-a`, "0", -1);
      this.insert(name, `${name}-b`, "0", -1);
    });
  }

  // State changes

  isPlaced(name: string, place = this.placeOf(name)): boolean {
    return place === "parent" ? this.isPlaced("parent") : place !== undefined;
  }

  placeOf(name: string): string | undefined {
    return Object.keys(this.places).find((place) =>
      this.places[place].includes(name),
    );
  }

  /** The components with the given CIDs that are still part of the page. */
  placedComponents(cids: number[]): string[] {
    return COMPONENTS.filter(
      (name) => cids.includes(this.cids[name]) && this.isPlaced(name),
    );
  }

  /** Components in memory that were removed, but not reported by the client. */
  leakedComponents(): string[] {
    return COMPONENTS.filter((name) => {
      const cid = this.cids[name];
      return (
        cid !== undefined && !this.isPlaced(name) && !this.reported.has(cid)
      );
    });
  }

  move(name: string, place: string | undefined, index: number) {
    const current = this.placeOf(name);
    if (current) {
      this.places[current] = this.places[current].filter((c) => c !== name);
    }
    if (place) this.places[place].splice(index, 0, name);
  }

  insert(
    name: string,
    id: string,
    text: string,
    at: number,
    limit: number | null = null,
  ) {
    const stream = this.streams[name];
    const existing = stream.items.find(([itemId]) => itemId === id);
    if (existing) {
      existing[1] = text;
    } else if (at === -1) {
      stream.items.push([id, text]);
    } else {
      stream.items.splice(at, 0, [id, text]);
    }
    // an update doesn't apply the limit
    if (!existing && limit !== null) {
      stream.items =
        limit < 0 ? stream.items.slice(limit) : stream.items.slice(0, limit);
    }
    if (!stream.inserts.some(([insertId]) => insertId === id)) {
      stream.inserts.push([id, at, limit]);
    }
  }

  delete(name: string, id: string) {
    const stream = this.streams[name];
    stream.items = stream.items.filter(([itemId]) => itemId !== id);
    stream.deletes.push(id);
  }

  reset(name: string) {
    Object.assign(this.streams[name], { items: [], reset: true });
  }

  // Messages from the client, see Phoenix.LiveView.Channel

  willDestroy(cids: number[]) {
    cids
      .filter((cid) => this.rendered.components[cid])
      .forEach((cid) => this.marked.add(cid));
  }

  destroyed(cids: number[]): number[] {
    cids.forEach((cid) => this.reported.add(cid));
    const deleted = cids.filter((cid) => this.marked.delete(cid));
    Object.entries(this.cids)
      .filter(([_name, cid]) => deleted.includes(cid))
      .forEach(([name, cid]) => {
        delete this.cids[name];
        delete this.rendered.components[cid];
      });
    return deleted;
  }

  // Diffs

  /**
   * Renders the LiveView and the changed components. With `all`, every component
   * is updated, even if nothing changed.
   */
  renderView(all = false): object {
    const components = {};
    const view = this.viewTree();
    const diff = this.diff(this.rendered.view, view, components, all) || {};
    this.rendered.view = view;
    return this.withComponents(diff as object, components);
  }

  /** Renders a single component, like send_update/3. */
  renderComponent(name: string): object {
    const cid = this.cids[name];
    if (cid === undefined) return {};
    const components = {};
    this.renderTree(name, components, false);
    return this.withComponents({}, components);
  }

  private withComponents(diff: object, components: object): object {
    return Object.keys(components).length > 0
      ? { ...diff, c: components }
      : diff;
  }

  private viewTree(): Tree {
    return html`<div id="before">${this.zone("before")}</div>
      <form id="outer">
        <em>${this.text}</em
        >${this.zone("outer")}${root`<label><input id="input"></label>`}
        <div id="inner">${this.zone("inner")}</div>
        <ul id="locked" phx-update="stream">
          ${{ stream: "locked" }}
        </ul>
      </form>
      <div id="middle">${this.zone("middle")}</div>
      <div id="other">${this.zone("other")}</div>
      <ul id="open" phx-update="stream">
        ${{ stream: "open" }}
      </ul>
      <div id="after">${this.zone("after")}</div>`;
  }

  private zone(place: string): Node {
    const names = this.places[place];
    if (names.length === 0) return "";
    const [open, close] = this.wrapped[place] ? ["<i>", "</i>"] : ["", ""];
    return {
      s: [open, ...names.slice(1).map(() => close + open), close],
      ...names.map((component) => ({ component })),
    };
  }

  private componentTree(name: string): Tree {
    const { text, inner, extra } = this.assigns[name];
    return root`<div id="${name}" phx-hook="Probe"><b>${text}</b>${root`<p>${inner}</p>`}${
      extra ? root`<s>${extra}${root`<u>${inner}</u>`}</s>` : ""
    }${name === "parent" ? this.zone("parent") : ""}${
      name === "list"
        ? html`<ul id="items" phx-update="stream">
            ${{ stream: "list" }}
          </ul>`
        : ""
    }</div>`;
  }

  // Returns undefined if nothing changed.
  private diff(old: Node | undefined, node: Node, components, all): any {
    if (typeof node !== "object") return node === old ? undefined : node;
    if ("stream" in node)
      return this.streamDiff(node.stream, old === undefined);
    if ("component" in node) {
      const isSame = (old as any)?.component === node.component;
      const known = this.cids[node.component] !== undefined;
      const changed = this.updateComponent(
        node.component,
        components,
        all,
        !isSame,
      );
      return isSame && known && !changed && !all
        ? undefined
        : this.cids[node.component];
    }

    const isSame =
      isTree(old) && JSON.stringify(old.s) === JSON.stringify(node.s);
    const diff: any = {};
    Object.keys(node)
      .filter((key) => /^\d+$/.test(key))
      .forEach((key) => {
        const value = this.diff(
          isSame ? old[key] : undefined,
          node[key],
          components,
          all,
        );
        if (value !== undefined) diff[key] = value;
      });
    if (!isSame) {
      diff.s = node.s;
      if (node.r) diff.r = node.r;
    }
    return Object.keys(diff).length > 0 ? diff : undefined;
  }

  // A component that is updated by its parent and that was marked for deletion is
  // rendered from scratch. Other updates keep the mark.
  private updateComponent(
    name: string,
    components,
    all: boolean,
    isNewPlace: boolean,
  ): boolean {
    const cid = (this.cids[name] ??= this.nextCID++);
    this.reported.delete(cid);
    const hasChanges =
      JSON.stringify(this.componentTree(name)) !==
      JSON.stringify(this.rendered.components[cid]);
    if ((isNewPlace || all || hasChanges) && this.marked.delete(cid)) {
      delete this.rendered.components[cid];
    }
    return this.renderTree(name, components, all);
  }

  private renderTree(name: string, components, all: boolean): boolean {
    const cid = this.cids[name];
    const tree = this.componentTree(name);
    const old = this.rendered.components[cid];
    const diff = this.diff(old, tree, components, all);
    this.rendered.components[cid] = tree;
    if (diff) components[cid] = diff;
    return diff !== undefined;
  }

  private streamDiff(name: string, isNew: boolean): any {
    const stream = this.streams[name];
    const { items, inserts, deletes, reset } = stream;
    if (!isNew && !inserts.length && !deletes.length && !reset)
      return undefined;
    const texts = new Map(items);
    const current = inserts.filter(([id]) => texts.has(id));
    Object.assign(stream, { inserts: [], deletes: [], reset: false });
    return {
      k: {
        ...current.map(([id]) => ({ 0: id, 1: texts.get(id) })),
        kc: current.length,
      },
      stream: [
        name,
        // the latest insert is first, but the entries are in insert order
        current.map(([id, at, limit]) => [id, at, limit, false]).reverse(),
        deletes,
        ...(reset ? [true] : []),
      ],
      ...(isNew ? { s: ['<li id="', '" phx-hook="Probe">', "</li>"] } : {}),
    };
  }

  // The expected page

  toHTML(node: Node = this.viewTree()): string {
    if (typeof node !== "object") return String(node);
    if ("component" in node)
      return this.toHTML(this.componentTree(node.component));
    if ("stream" in node) {
      return this.streams[node.stream].items
        .map(([id, text]) => `<li id="${id}" phx-hook="Probe">${text}</li>`)
        .join("");
    }
    return node.s
      .map((s, i) => s + (i in node ? this.toHTML(node[i]) : ""))
      .join("");
  }
}
