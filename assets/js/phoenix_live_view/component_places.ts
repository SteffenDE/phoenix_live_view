import {
  PHX_COMPONENT,
  PHX_SKIP,
  PHX_VIEW_REF,
  PHX_VERSION,
} from "./constants";
import DOM from "./dom";
import type View from "./view";
import type ViewClone from "./view_clone";

/** Reuse components across all DOM patches for one diff. */
export default class ComponentPlaces {
  private detached = new Map<number, Element>();

  constructor(
    private view: View,
    private clone: ViewClone | null,
    private changedCIDs: Set<number>,
  ) {}

  private get pending() {
    return (this.clone || this.view).pendingRemoval;
  }

  private existing(cid: number) {
    return (
      this.detached.get(cid) ||
      (this.clone
        ? this.clone.findComponent(cid)
        : DOM.findComponent(this.view.id, cid)) ||
      this.pending.get(cid)
    );
  }

  prepare(source: Element) {
    DOM.portalRoots(source).forEach((root) =>
      DOM.all(root, this.selector, (el) => {
        if (!this.hasChanged(el) && this.existing(this.cidOf(el)!))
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
    if (this.clone)
      existing.parentElement?.setAttribute(PHX_VERSION, this.clone.version);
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
    this.outermost(el).forEach((child) => this.detach(child));
    return false;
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
