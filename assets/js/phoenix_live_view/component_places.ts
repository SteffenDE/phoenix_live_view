import { PHX_COMPONENT, PHX_SKIP, PHX_VIEW_REF } from "./constants";
import DOM from "./dom";
import type View from "./view";
import type ViewClone from "./view_clone";

/** Reuse components across all DOM patches for one diff. */
export default class ComponentPlaces {
  private detached = new Map<number, Element>();
  private index: Map<number, Element> | null = null;
  /** Never-mounted incoming subtrees (e.g. evicted stream rows) to report without parking. */
  readonly unmounted: Element[] = [];

  constructor(
    private view: View,
    private clone: ViewClone | null,
    private changedCIDs: Set<number>,
    private pendingRemoves?: Element[],
  ) {}

  private isAlreadyFading(el: Element): boolean {
    return (
      DOM.private(el, "removing") === this.view.id &&
      !this.pendingRemoves?.includes(el)
    );
  }

  private get pending() {
    return (this.clone || this.view).pendingRemoval;
  }

  private existing(cid: number) {
    if (!this.index) {
      this.index = new Map();
      const components = this.clone
        ? this.clone.all(this.selector)
        : DOM.all(document, this.selector);
      for (const el of components) {
        if (this.isAlreadyFading(el)) continue;
        const id = this.cidOf(el)!;
        if (!this.index.has(id)) this.index.set(id, el);
      }
    }
    const candidate =
      this.detached.get(cid) || this.index.get(cid) || this.pending.get(cid);
    return candidate && !this.isAlreadyFading(candidate)
      ? candidate
      : undefined;
  }

  prepare(source: Element) {
    DOM.portalRoots(source).forEach((root) =>
      DOM.all(root, this.selector, (el) => {
        if (!this.hasChanged(el) && this.isComplete(el))
          el.setAttribute(PHX_SKIP, "");
      }),
    );
  }

  take(el: Element, target: Element): Element | null {
    const cid = this.cidOf(el);
    if (cid === null) return null;
    const existing = this.existing(cid);
    if (
      !existing ||
      target.contains(existing) ||
      existing === el ||
      existing.localName !== el.localName
    )
      return null;
    this.detached.delete(cid);
    if (this.pending.has(cid)) {
      this.view.reclaimComponent(this.pending, cid);
      for (const child of DOM.all(existing, this.selector)) {
        this.view.reclaimComponent(this.pending, this.cidOf(child)!);
      }
    }
    return existing;
  }

  /**
   * Must be called before an element is removed. Keeps the components in it until the
   * update ends. Returns whether the element itself is a component.
   */
  detach(el: Element): boolean {
    if (this.cidOf(el) !== null) {
      // A later patch can take a child without taking its old parent.
      this.view.indexComponents([el], this.detached);
      el.remove();
      return true;
    }
    if (el.firstElementChild) {
      this.outermost(el).forEach((child) => this.detach(child));
    }
    return false;
  }

  discardUnmounted(el: Element) {
    this.unmounted.push(el);
  }

  finish() {
    // Clean up each detached subtree once, including children still in it.
    return [...this.detached.values()].filter(
      (el) => !el.parentElement && !el.isConnected,
    );
  }

  private get selector(): string {
    return `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
  }

  private cidOf(el: Element): number | null {
    return el.getAttribute(PHX_VIEW_REF) === this.view.id
      ? this.view.componentID(el)
      : null;
  }

  // A component can be taken out of a removed one. If the removed one returns without
  // changes, the server still expects it to contain the component.
  private isComplete(el: Element): boolean {
    const cid = this.cidOf(el)!;
    const existing = this.existing(cid);
    if (!existing || !this.pending.has(cid)) return !!existing;
    const cids = new Set(
      DOM.all(existing, this.selector).map((el) => this.cidOf(el)),
    );
    return DOM.all(el, this.selector).every((child) =>
      cids.has(this.cidOf(child)),
    );
  }

  private hasChanged(el: Element): boolean {
    return [el, ...DOM.all(el, this.selector)].some((el) =>
      this.changedCIDs.has(this.cidOf(el)!),
    );
  }

  private outermost(el: Element): Element[] {
    return DOM.all(el, this.selector).filter((child) => {
      const parent = child.parentElement!.closest(this.selector);
      return !parent || !el.contains(parent) || parent === el;
    });
  }
}
