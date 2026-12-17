import {
  PHX_COMPONENT,
  PHX_MAGIC_ID,
  PHX_PLACEHOLDER,
  PHX_SKIP,
  PHX_STREAM,
  PHX_TELEPORTED_REF,
  PHX_UPDATE,
  PHX_VERSION,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";
import type View from "./view";
import type ViewClone from "./view_clone";

type Root = Document | Element | DocumentFragment;

/**
 * Keeps a single element for each component of a view.
 *
 * The parents of a component update separately. While a component moves, both the old and
 * the new parent can list it. The parent that added it last shows the element. The other
 * ones have a placeholder in its place:
 *
 *     <template data-phx-placeholder="5"></template>
 *
 * If the component is removed from one parent, its element goes to a placeholder that is
 * left. It is only removed if there is none.
 *
 * An instance only exists during one update. It can patch several parents.
 */
export default class ComponentPlaces {
  private static sequence = 0;
  // components without a place, until they are added somewhere or the update ends
  private detached = new Map<number, Element>();

  /** The cids are the components that changed in this update. */
  constructor(
    private view: View,
    private clone: ViewClone | null,
    private changedCIDs: Set<number>,
  ) {}

  /**
   * Must be called before a patch. Leaves a single element for each component in the
   * source. Returns the elements of components that are shown elsewhere, with the source
   * that they must be patched with.
   */
  prepare(source: Element): [Element, Element][] {
    const sources = new Map<number, { el: Element; place: string }[]>();
    DOM.portalRoots(source).forEach((root) =>
      DOM.all(root, this.selector, (el) => {
        const cid = this.cidOf(el)!;
        if (!sources.has(cid)) sources.set(cid, []);
        sources.get(cid)!.push({ el, place: this.placeOf(el) });
      }),
    );
    if (sources.size === 0) return [];

    const existing = new Map<number, Element>();
    const roots = [...this.roots(), ...this.detached.values()];
    roots.forEach((root) => {
      DOM.all(root as Element, this.selector).forEach((el) =>
        existing.set(this.cidOf(el)!, el),
      );
    });
    this.detached.forEach((el, cid) => existing.set(cid, el));
    const updates: [Element, Element][] = [];
    sources.forEach((candidates, cid) => {
      const el = existing.get(cid);
      // A component is also rendered if only its parent has changed. Its element is
      // up to date, so don't reset what the user changed in it.
      const isUnchanged = el && !this.hasChanged(candidates[0].el);
      if (isUnchanged) {
        candidates.forEach(({ el }) => el.setAttribute(PHX_SKIP, ""));
      }
      const current = el?.isConnected ? this.placeOf(el) : null;
      if (candidates.length === 1 && candidates[0].place === current) return;
      const known = new Map(
        this.placeholders(cid).map((other) => [this.placeOf(other), other]),
      );
      // a parent that lists the component for the first time gets it
      const added = candidates.filter(
        ({ place }) => place !== current && !known.has(place),
      );
      const owner =
        added[added.length - 1] ||
        candidates.find(({ place }) => place === current);
      if (added.length && el?.isConnected) {
        this.replace(el, this.createPlaceholder(cid, el));
        this.detached.set(cid, el);
      }
      candidates.forEach((candidate) => {
        if (candidate === owner) return;
        candidate.el.replaceWith(
          known.get(candidate.place)?.cloneNode() ||
            this.createPlaceholder(cid, candidate.el),
        );
        if (el && !candidate.el.hasAttribute(PHX_SKIP)) {
          updates.push([el, candidate.el]);
        }
      });
    });
    return updates;
  }

  /** Returns the existing element for a component that is added to the page. */
  take(el: Element): Element | null {
    const cid = this.cidOf(el);
    const existing = cid === null ? undefined : this.detached.get(cid);
    if (!existing || existing.localName !== el.localName) return null;
    this.detached.delete(cid!);
    return existing;
  }

  /**
   * Must be called before an element is removed. Keeps the components in it until the
   * update ends. Returns whether the element itself is a component.
   */
  detach(el: Element): boolean {
    if (this.cidOf(el) !== null) {
      this.detached.set(this.cidOf(el)!, el);
      el.remove();
      return true;
    }
    this.outermost(el).forEach((child) => this.detach(child));
    return false;
  }

  /** The element stays for a transition. Only take components that are needed elsewhere. */
  detachNeeded(el: Element) {
    const cids = new Set(
      this.placeholders()
        .filter((other) => !el.contains(other))
        .map((other) => this.placeholderCID(other)),
    );
    if (cids.size === 0) return;
    this.outermost(el)
      .filter((child) => cids.has(this.cidOf(child)!))
      .forEach((child) => this.detach(child));
  }

  /**
   * Must be called when all parents are patched. Returns the components that went back to
   * another parent and must be patched, and the elements that nobody needs anymore.
   */
  finish(): { restored: number[]; removed: Element[] } {
    const restored: number[] = [];
    const removed: Element[] = [];
    while (this.detached.size > 0) {
      const detached = Array.from(this.detached);
      this.detached.clear();
      const unused = detached.filter(([cid, el]) => {
        if (el.isConnected) return false;
        const placeholder = this.placeholders(cid).pop();
        if (!placeholder) return true;
        this.replace(placeholder, el);
        if (this.hasChanged(el)) restored.push(cid);
        return false;
      });
      unused.forEach(([cid, el]) => {
        // a component that was restored after it can contain its placeholder
        const placeholder = this.placeholders(cid).pop();
        if (placeholder) {
          this.replace(placeholder, el);
          if (this.hasChanged(el)) restored.push(cid);
        } else {
          removed.push(el);
          // the components inside of it can still be needed
          this.outermost(el).forEach((child) => this.detach(child));
        }
      });
    }
    return { restored, removed };
  }

  // private

  private get selector(): string {
    return `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
  }

  private roots(): Root[] {
    return this.clone ? this.clone.roots() : [document];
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

  // in the order in which they were added
  private placeholders(cid?: number): Element[] {
    const value = cid === undefined ? "" : `="${cid}"`;
    const selector = `template[${PHX_VIEW_REF}="${this.view.id}"][${PHX_PLACEHOLDER}${value}]`;
    return this.roots()
      .flatMap((root) => DOM.all(root as Element, selector))
      .sort((a, b) => this.sequenceOf(a) - this.sequenceOf(b));
  }

  private placeholderCID(el: Element): number {
    return Number(el.getAttribute(PHX_PLACEHOLDER));
  }

  private sequenceOf(el: Element): number {
    return Number(el.getAttribute(PHX_MAGIC_ID)!.split("-")[1]);
  }

  private createPlaceholder(cid: number, el: Element): Element {
    const placeholder = el.ownerDocument.createElement("template");
    placeholder.setAttribute(PHX_PLACEHOLDER, String(cid));
    placeholder.setAttribute(PHX_VIEW_REF, this.view.id);
    const sequence = ++ComponentPlaces.sequence;
    placeholder.setAttribute(PHX_MAGIC_ID, `placeholder-${sequence}`);
    return placeholder;
  }

  private replace(el: Element, other: Element) {
    // the page must be patched here as well
    if (this.clone) {
      el.parentElement?.setAttribute(PHX_VERSION, this.clone.version);
    }
    el.replaceWith(other);
  }

  // A place is a part of the page that the server renders on its own: a component, a
  // stream item, the content of a portal, or the LiveView.
  private placeOf(el: Element): string {
    const parent = el.parentElement;
    if (!parent) {
      return el.parentNode instanceof DocumentFragment && el.id
        ? `portal-${el.id}`
        : "view";
    }
    if (el.hasAttribute(PHX_TELEPORTED_REF)) return `portal-${el.id}`;
    if (DOM.isPhxUpdate(parent, this.view.binding(PHX_UPDATE), [PHX_STREAM])) {
      return `item-${el.id}`;
    }
    const cid = this.cidOf(parent);
    if (cid !== null) return `component-${cid}`;
    return parent.id === this.view.id ? "view" : this.placeOf(parent);
  }
}
