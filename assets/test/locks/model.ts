/**
 * The algorithm from Locks.lean, for DOM trees. It is slow and simple, and defines which
 * page the client must show. Names are the same as in the Lean file.
 */
export default class Model {
  page: Element;
  private shadow: Element;
  private parked = new Map<string, Element>();
  private locks = new Map<string, number>();

  constructor(html: string) {
    this.shadow = this.page = parse(html);
  }

  get hasLocks(): boolean {
    return this.locks.size > 0;
  }

  diff(html: string) {
    this.shadow = parse(html);
    this.endLocksOfRemoved();
    this.update();
  }

  lock(id: string, ref: number) {
    this.locks.set(id, ref);
    this.update();
  }

  ack(ref: number) {
    this.locks.forEach((lockRef, id) => {
      if (lockRef <= ref) this.locks.delete(id);
    });
    this.endLocksOfRemoved();
    this.update();
  }

  // An element can also be locked after the server removed it, if another lock keeps it
  // visible.
  private endLocksOfRemoved() {
    this.locks.forEach((_ref, id) => {
      if (!find(this.shadow, id)) this.locks.delete(id);
    });
  }

  private update() {
    const known = (id: string) =>
      [this.page, ...this.parked.values()]
        .map((el) => (el.id === id ? el : find(el, id)))
        .find((el) => el);
    const kept = (el: Element) =>
      (el.id && this.locks.has(el.id) && known(el.id)) || null;

    const outside = new Set<string>();
    const collect = (el: Element) => {
      if (el.id) outside.add(el.id);
      if (!kept(el)) Array.from(el.children).forEach(collect);
    };
    collect(this.shadow);

    const build = (el: Element): Element => {
      const old = kept(el);
      if (old) return prune(old, outside);
      const copy = el.cloneNode(false) as Element;
      el.childNodes.forEach((node) =>
        copy.append(node instanceof Element ? build(node) : node.cloneNode()),
      );
      return copy;
    };
    const page = build(this.shadow);

    const hidden = [...this.locks.keys()]
      .filter((id) => !find(page, id))
      .flatMap((id) => known(id) || [])
      .map((el) => prune(el, outside));
    const parked = new Map<string, Element>();
    hidden
      // it stays inside of another hidden element
      .filter(({ id }) => !hidden.some((el) => find(el, id)))
      .forEach((el) => parked.set(el.id, el));
    this.page = page;
    this.parked = parked;
  }
}

const parse = (html: string): Element => {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el;
};

const find = (page: Element, id: string): Element | null =>
  page.querySelector(`[id="${id}"]`);

// Returns a copy without the given elements.
const prune = (el: Element, ids: Set<string>): Element => {
  const copy = el.cloneNode(true) as Element;
  Array.from(copy.querySelectorAll("[id]"))
    .filter(({ id }) => ids.has(id))
    .forEach((el) => el.remove());
  return copy;
};
