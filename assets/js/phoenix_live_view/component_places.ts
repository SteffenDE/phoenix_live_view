import { PHX_COMPONENT, PHX_SKIP, PHX_UPDATE, PHX_VIEW_REF } from "./constants";
import DOM from "./dom";
import type View from "./view";
import type ViewClone from "./view_clone";

/** Reuse components across all DOM patches within one diff. */
export default class ComponentPlaces {
  private detached = new Map<number, Element>();
  private index: Map<number, Element> | null = null;
  // components that are already at their new place
  private taken = new Set<Element>();
  /** Never-mounted incoming subtrees (e.g. evicted stream rows) to report without mounting. */
  readonly unmounted: Element[] = [];

  constructor(
    private view: View,
    private clone: ViewClone | null,
    private changedCIDs: Set<number>,
  ) {}

  private isAlreadyFading(el: Element): boolean {
    return DOM.isFading(el, this.view.id);
  }

  private get ignoreSelector(): string {
    return `[${this.view.binding(PHX_UPDATE)}="ignore"], [data-phx-update="ignore"]`;
  }

  private isInsideIgnored(el: Element): boolean {
    return Boolean(el.parentElement?.closest(this.ignoreSelector));
  }

  private existing(cid: number) {
    if (!this.index) {
      this.index = new Map();
      const components = this.clone
        ? this.clone.all(this.selector)
        : [
            ...DOM.all(document, this.selector),
            ...this.view.portals.detachedElements(this.selector),
          ];
      for (const el of components) {
        if (this.isAlreadyFading(el) || this.isInsideIgnored(el)) continue;
        const id = this.cidOf(el)!;
        if (!this.index.has(id)) this.index.set(id, el);
      }
    }
    const candidate = this.detached.get(cid) || this.index.get(cid);
    return candidate &&
      !this.isAlreadyFading(candidate) &&
      !this.isInsideIgnored(candidate)
      ? candidate
      : undefined;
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
    this.taken.add(existing);
    return existing;
  }

  /**
   * Must be called before an element is removed. Keeps the components in it until the
   * update ends so a later patch in the same diff can reuse them. Returns whether the
   * element itself is a component.
   */
  detach(el: Element): boolean {
    if (this.isInsideIgnored(el)) return false;
    const cid = this.cidOf(el);
    if (cid !== null) {
      // The outer morphdom call still wants to remove an element from its old
      // place if a nested call moved it.
      if (this.taken.has(el) && this.isPlaced(el)) return true;
      // A later patch in the same diff can take a child without taking its old parent.
      this.detached.set(cid, el);
      for (const root of this.clone ? DOM.portalRoots(el) : [el]) {
        if (root === el && !el.firstElementChild) continue;
        for (const child of DOM.all(root, this.selector)) {
          if (!this.isInsideIgnored(child)) {
            this.detached.set(this.cidOf(child)!, child);
          }
        }
      }
      el.remove();
      return true;
    }
    for (const root of this.clone ? DOM.portalRoots(el) : [el]) {
      if (root === el && !el.firstElementChild) continue;
      this.outermost(root).forEach((child) => this.detach(child));
    }
    return false;
  }

  private isPlaced(el: Element): boolean {
    return this.clone
      ? this.clone.isAttached(el)
      : Boolean(el.parentElement || el.isConnected);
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

  private hasChanged(el: Element): boolean {
    const check = (root: Element | DocumentFragment): boolean => {
      if (root instanceof Element && this.changedCIDs.has(this.cidOf(root)!)) {
        return true;
      }
      if (!root.firstElementChild) return false;
      for (const child of DOM.all(root, this.selector)) {
        if (this.changedCIDs.has(this.cidOf(child)!)) return true;
      }
      for (const tpl of DOM.all(root, "template")) {
        if (tpl instanceof HTMLTemplateElement && check(tpl.content)) {
          return true;
        }
      }
      return false;
    };
    return check(el);
  }

  private outermost(root: Element | DocumentFragment): Element[] {
    return DOM.all(root, this.selector).filter((child) => {
      if (this.isInsideIgnored(child)) return false;
      const parent = child.parentElement?.closest(this.selector);
      return !parent || !root.contains(parent) || parent === root;
    });
  }
}
