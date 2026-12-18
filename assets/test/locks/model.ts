/**
 * Defines which page the client must show. It is slow and simple: it compares complete
 * pages, and all elements have an ID.
 *
 * A locked element keeps its content until no element around it is locked. LiveComponents
 * and streams are never held back, so the model needs a selector for them. They are
 * called live elements here. They are updated and removed in a locked element. If the
 * server adds one, the locked element cannot keep its content.
 */
export default class Model {
  page: Element;
  /** How often an update reached a locked element that kept its content. */
  held = 0;
  /** How often an update reached a locked element that could not keep its content. */
  released = 0;
  private shadow: Element;
  private locks = new Map<string, number>();

  constructor(
    html: string,
    private live: string,
  ) {
    this.shadow = this.page = parse(html);
  }

  diff(html: string) {
    this.shadow = parse(html);
    this.update(true);
  }

  lock(id: string, ref: number) {
    this.locks.set(id, ref);
  }

  ack(ref: number) {
    this.locks.forEach((lockRef, id) => {
      if (lockRef <= ref) this.locks.delete(id);
    });
    this.update(false);
  }

  private update(isDiff: boolean) {
    const old = this.page;
    const build = (el: Element): Element => {
      const kept = el.id && this.locks.has(el.id) && find(old, el.id);
      if (kept && !el.matches(STREAM)) {
        const canKeep = this.canKeep(kept, el);
        if (isDiff) this[canKeep ? "held" : "released"]++;
        if (canKeep) return this.keep(kept, el, build);
      }
      const copy = el.cloneNode(false) as Element;
      el.childNodes.forEach((node) =>
        copy.append(node instanceof Element ? build(node) : node.cloneNode()),
      );
      return copy;
    };
    const page = build(this.shadow);

    // An element with an ID that the server placed elsewhere leaves the locked element.
    const current = new Set(
      Array.from(page.querySelectorAll(`[id]:not([${KEPT}])`), ({ id }) => id),
    );
    page.querySelectorAll(`[${KEPT}]`).forEach((el) => {
      if (current.has(el.id)) el.remove();
      else el.removeAttribute(KEPT);
    });

    this.locks.forEach((_ref, id) => {
      if (!find(page, id)) this.locks.delete(id);
    });
    this.page = page;
  }

  // The live elements with the outermost live element that contains them.
  private withOuter(el: Element): [Element, Element][] {
    return Array.from(el.querySelectorAll(this.live), (live) => {
      let outer = live;
      for (let node = live.parentElement!; node !== el;) {
        if (node.matches(this.live)) outer = node;
        node = node.parentElement!;
      }
      return [live, outer];
    });
  }

  // The content can wait if no live element is added: directly to the locked element,
  // or from elsewhere to a live element in it.
  private canKeep(kept: Element, el: Element): boolean {
    const outerOf = new Map(this.withOuter(kept).map(([a, b]) => [a.id, b.id]));
    return this.withOuter(el).every(([live, outer]) =>
      live === outer
        ? outerOf.get(live.id) === live.id
        : !find(this.page, live.id) || outerOf.get(live.id) === outer.id,
    );
  }

  private keep(
    kept: Element,
    el: Element,
    build: (el: Element) => Element,
  ): Element {
    const copy = kept.cloneNode(true) as Element;
    const current = new Map(
      this.withOuter(el)
        .filter(([live, outer]) => live === outer)
        .map(([live]) => [live.id, live]),
    );
    this.withOuter(copy)
      .filter(([live, outer]) => live === outer)
      .forEach(([live]) => {
        const update = current.get(live.id);
        if (update) live.replaceWith(build(update));
        else live.remove();
      });
    copy.querySelectorAll("[id]").forEach((el) => el.setAttribute(KEPT, ""));
    return copy;
  }
}

const KEPT = "data-kept";
// a locked stream never keeps its items
const STREAM = '[phx-update="stream"]';

const parse = (html: string): Element => {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el;
};

const find = (page: Element, id: string): Element | null =>
  page.querySelector(`[id="${id}"]`);
