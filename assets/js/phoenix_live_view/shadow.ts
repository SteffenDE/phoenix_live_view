import {
  PHX_COMPONENT,
  PHX_MAGIC_ID,
  PHX_REF_LOCK,
  PHX_REF_SRC,
  PHX_STREAM_REF,
  PHX_TELEPORTED_REF,
  PHX_TELEPORTED_SRC,
  PHX_UPDATE,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";
import ElementRef from "./element_ref";
import type View from "./view";

const ENDED_LOCK = "ended-lock";
const CLIENT_ID = "clientsideIdAttribute";

/**
 * The state of the locked parts of a LiveView as if nothing was locked.
 *
 * Outside of locked elements, the page is always up to date. For each outermost locked
 * element that the server updates, the shadow has a copy, called region. Locked elements
 * inside of it are part of the same region, so there are no nested copies.
 *
 *   - ShadowPatch applies updates to the regions, and handles elements that the server
 *     moves into or out of a locked element.
 *   - ShadowSource updates the page with content of a region that is not locked any more.
 *
 * assets/test/locks/LAWS.md describes the rules and how they are tested.
 */
export default class Shadow {
  /** The regions by their locked element on the page. */
  readonly regions = new Map<Element, Element>();
  /**
   * Locked elements that the server moved into another locked element. They are not
   * visible, but keep their content until they are released themselves.
   */
  readonly parked = new Set<Element>();
  /** Parts that were removed from a region by the current patch, but may be added back. */
  readonly removed = new Set<Element>();

  // shadow elements that were rendered, but not yet updated on the page
  private rendered = new WeakSet<Element>();
  // the shadow element for an element on the page, and the other way around
  private links = new Map<Element, Element>();
  private pageEls = new Map<Element, Element>();
  // the content of a portal is part of its template
  private templates = new WeakMap<Node, Element>();
  private released = new Set<Element>();
  private placed = new Set<Element>();
  private phxUpdate: string;

  constructor(private view: View) {
    this.phxUpdate = view.binding(PHX_UPDATE);
  }

  // ## Locks

  static hasLocks(view: View): boolean {
    return DOM.all(document, `[${PHX_REF_LOCK}]`).some(
      (el) => hasLock(el) && el !== view.el && view.ownsElement(el),
    );
  }

  isLocked(el: Element): boolean {
    return hasLock(el) && el !== this.view.el && !this.released.has(el);
  }

  /**
   * A lock ends if the server removes the element, even if the element is added back before
   * the ack. The attribute stays, because listeners still wait for the ack.
   */
  endLock(el: Element) {
    DOM.putPrivate(el, ENDED_LOCK, el.getAttribute(PHX_REF_LOCK));
  }

  /**
   * Must be called after each diff and ack. An element can be locked after the server removed
   * it, if it is still visible in another locked element. The lock ends unless the server
   * added the element back in the meantime.
   */
  endOutdatedLocks() {
    DOM.all(document, `[${PHX_REF_LOCK}]`)
      .filter(
        (el) =>
          this.isLocked(el) &&
          this.view.ownsElement(el) &&
          !this.linkOf(el) &&
          this.isOutdated(el),
      )
      .forEach((el) => {
        if (!this.linkNewVersion(el)) this.endLock(el);
      });
  }

  /** Returns the outermost locked element around an element on the page, or itself. */
  outermostLock(el: Element): Element | null {
    let lock: Element | null = null;
    for (
      let parent: Element | null = el;
      parent && parent !== this.view.el;
      parent = pageParent(parent)
    ) {
      if (this.isLocked(parent)) lock = parent;
    }
    return lock;
  }

  /** Whether a locked element around it still shows an older state. */
  isOutdated(el: Element): boolean {
    for (let lock = pageParent(el); lock; lock = pageParent(lock)) {
      if (this.regions.has(lock)) return true;
    }
    return false;
  }

  // ## Regions

  addRegion(lockedEl: Element): Element {
    const region = this.copyPage(lockedEl);
    this.regions.set(lockedEl, region);
    return region;
  }

  /**
   * Returns the shadow element for an element on the page. Elements that are not part of a
   * region don't have one.
   */
  linkOf(el: Element): Element | undefined {
    const shadowEl = this.links.get(el);
    return shadowEl && this.contains(shadowEl) ? shadowEl : undefined;
  }

  link(el: Element, shadowEl: Element) {
    this.links.set(el, shadowEl);
    this.pageEls.set(shadowEl, el);
  }

  /** Returns the element on the page or in a parked element. */
  pageElement(shadowEl: Element): Element | undefined {
    const el = this.pageEls.get(shadowEl);
    return el && this.links.get(el) === shadowEl ? el : undefined;
  }

  /** Like linkOf, but also for parts that were just taken out of a region. */
  originalLink(el: Element): Element | undefined {
    return this.links.get(el);
  }

  /** Finds an element in a locked element that the server already removed. */
  findOldVersion(id: string): Element | undefined {
    const el =
      document.getElementById(id) ||
      this.parkedElements(`[id="${CSS.escape(id)}"]`)[0];
    return el && !this.linkOf(el) ? el : undefined;
  }

  markRendered(shadowEl: Element) {
    this.rendered.add(shadowEl);
  }

  wasRendered(shadowEl: Element): boolean {
    return this.rendered.has(shadowEl);
  }

  /** Whether the element is part of a region, or was until the current patch. */
  contains(shadowEl: Element): boolean {
    const root = this.rootOf(shadowEl);
    return this.isRegion(root) || this.removed.has(root);
  }

  isInRegion(shadowEl: Element): boolean {
    return this.isRegion(this.rootOf(shadowEl));
  }

  // ## Queries

  all(selector: string): Element[] {
    return Array.from(this.regions.values()).flatMap((region) =>
      this.allWithin(region, selector),
    );
  }

  /** Includes the element itself and the content of portals. */
  allWithin(shadowEl: Element, selector: string): Element[] {
    const roots: ParentNode[] = [shadowEl];
    const found = shadowEl.matches(selector) ? [shadowEl] : [];
    for (const root of roots) {
      found.push(...DOM.all(root as Element, selector));
      const templates = DOM.all(root as Element, "template");
      if (root === shadowEl) templates.push(shadowEl);
      templates.forEach((el) => {
        if (DOM.isPortalTemplate(el)) roots.push(el.content);
      });
    }
    return found;
  }

  /**
   * Returns the current element for a component: from a region, or from the page if it is
   * not inside of a locked element that has a region.
   */
  findComponent(cid: number): Element | null {
    const selector = this.componentSelector(cid);
    const shadowEl = this.all(selector)[0];
    if (shadowEl) return shadowEl;
    const el = document.querySelector(selector);
    return el && !this.isOutdated(el) ? el : null;
  }

  componentTree() {
    return {
      findComponents: (cid: number) => {
        const component = this.findComponent(cid);
        return component ? [component] : [];
      },
      componentsWithin: (el: Element) => this.componentsWithin(el),
    };
  }

  /** Returns the current components inside of an element that findComponent returned. */
  componentsWithin(el: Element): Element[] {
    const selector = `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
    const isOther = (other: Element) => other !== el;
    if (this.contains(el)) return this.allWithin(el, selector).filter(isOther);
    return DOM.all(el, selector)
      .filter((component) => !this.isOutdated(component))
      .concat(
        Array.from(this.regions).flatMap(([lockedEl, region]) =>
          el.contains(lockedEl) ? this.allWithin(region, selector) : [],
        ),
      );
  }

  /** Whether a component is in a region or part of a parked element. */
  hasComponent(cid: number): boolean {
    const selector = this.componentSelector(cid);
    return (
      this.all(selector).length > 0 || this.parkedElements(selector).length > 0
    );
  }

  parkedElements(selector: string): Element[] {
    return Array.from(this.parked).flatMap((el) =>
      (el.matches(selector) ? [el] : []).concat(DOM.all(el, selector)),
    );
  }

  /** Moves an element on the page to the part that it belongs to after the patch. */
  place(el: Element, target: Element) {
    DOM.moveBefore(target, el, null);
    this.placed.add(el);
  }

  wasPlaced(el: Element): boolean {
    return this.placed.has(el);
  }

  isParked(el: Element): boolean {
    for (const parked of this.parked) {
      if (parked.contains(el)) return true;
    }
    return false;
  }

  // ## Updates

  /**
   * Treats the given elements as if they were not locked. Returns the shadow elements that
   * can be shown on the page now.
   */
  release(released: Set<Element>): Element[] {
    this.released = released;
    const visible: Element[] = [];
    Array.from(this.regions).forEach(([el, region]) => {
      if (this.isLocked(el) || !this.regions.has(el)) return;
      const lock = this.outermostLock(el);
      if (lock) {
        // it becomes part of the region around it
        this.addRegion(lock);
      } else {
        this.regions.delete(el);
        visible.push(region);
      }
    });
    return visible;
  }

  /**
   * Must be called after the page was updated. Parks locked elements that are hidden now,
   * and returns elements that were parked, but are not needed any more.
   */
  pageUpdated(discarded: Element[]): Element[] {
    this.regions.forEach((_region, el) => {
      if (!el.isConnected) this.regions.delete(el);
    });
    const parked = Array.from(this.parked);
    this.parked.clear();
    // a parent must be handled before its content
    parked.concat(discarded).forEach((root) => {
      [root, ...DOM.all(root, `[${PHX_REF_LOCK}]`)].forEach((el) => {
        if (!this.isLocked(el)) return;
        const shadowEl = this.linkOf(el) || this.linkNewVersion(el);
        if (
          shadowEl &&
          this.isInRegion(shadowEl) &&
          !el.isConnected &&
          !this.isParked(el)
        ) {
          el.remove();
          this.parked.add(el);
        }
      });
    });
    // the released elements can be locked again from now on
    this.released = new Set();
    this.placed.clear();
    return parked.filter((el) => !el.isConnected && !this.isParked(el));
  }

  /**
   * Must be called after a patch. Forgets what was removed and not added back, and returns
   * these elements.
   */
  patchFinished(): Element[] {
    this.regions.forEach((region, el) => {
      if (el.isConnected) return;
      this.regions.delete(el);
      this.removed.add(region);
    });
    const removed = Array.from(this.removed).filter(
      (el) => this.rootOf(el) === el && !this.isRegion(el),
    );
    removed.forEach((root) => {
      this.walk(root, (shadowEl) => {
        const el = this.pageElement(shadowEl);
        if (!el) return;
        if (this.isLocked(el)) this.endLock(el);
        this.links.delete(el);
        this.pageEls.delete(shadowEl);
      });
    });
    this.removed.clear();
    return removed;
  }

  get isEmpty(): boolean {
    return this.regions.size === 0 && this.parked.size === 0;
  }

  // ## Traversal

  /** Visits an element and its content. The callback can return false to skip the content. */
  walk(
    el: Element,
    callback: (el: Element, parent: Element | null) => boolean | void,
    parent: Element | null = null,
  ) {
    if (callback(el, parent) === false || this.isLeaf(el)) return;
    const root = DOM.isPortalTemplate(el) ? el.content : el;
    let child = root.firstElementChild;
    while (child) {
      const next = child.nextElementSibling;
      this.walk(child, callback, el);
      child = next;
    }
  }

  /** Whether the content of an element is not controlled by the LiveView. */
  isLeaf(el: Element): boolean {
    return (
      !!DOM.isPhxChild(el) ||
      DOM.isPhxSticky(el) ||
      DOM.isIgnored(el, this.phxUpdate)
    );
  }

  /** Must be called for each portal in a region. */
  registerPortal(template: HTMLTemplateElement) {
    this.templates.set(template.content, template);
  }

  /**
   * Copies an element on the page. Locked elements inside of it can already have a region,
   * which then becomes a part of the copy.
   */
  copyPage(el: Element): Element {
    const copy = el.cloneNode(true) as Element;
    this.linkCopy(el, copy);
    return copy;
  }

  // private

  // Finds the element in a region if the server removed it and added it back.
  private linkNewVersion(el: Element): Element | undefined {
    const shadowEl = this.all(
      el.id && !DOM.private(el, CLIENT_ID)
        ? `[id="${CSS.escape(el.id)}"]`
        : `[${PHX_MAGIC_ID}="${el.getAttribute(PHX_MAGIC_ID)}"]`,
    )[0];
    if (!shadowEl || this.pageElement(shadowEl)) return undefined;
    this.link(el, shadowEl);
    this.markRendered(shadowEl);
    return shadowEl;
  }

  private isRegion(shadowEl: Element): boolean {
    const el = this.pageEls.get(shadowEl);
    return el !== undefined && this.regions.get(el) === shadowEl;
  }

  private rootOf(shadowEl: Element): Element {
    let el = shadowEl;
    for (;;) {
      const parent: Node | null = el.parentNode;
      const next =
        parent instanceof Element
          ? parent
          : parent && this.templates.get(parent);
      if (!next) return el;
      el = next;
    }
  }

  private componentSelector(cid: number): string {
    return `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}="${cid}"]`;
  }

  private linkCopy(el: Element, copy: Element) {
    this.link(el, copy);
    // all special elements have attributes, and this is called for each element
    if (el.hasAttributes() && !this.prepareCopy(el, copy)) return;

    let child = el.firstElementChild;
    let childCopy = copy.firstElementChild;
    while (child && childCopy) {
      const nextCopy = childCopy.nextElementSibling;
      const region = this.regions.get(child);
      if (region) {
        this.regions.delete(child);
        childCopy.replaceWith(region);
      } else if (child.hasAttribute(PHX_TELEPORTED_REF) || this.linkOf(child)) {
        // part of the portal's template, or already moved into a region
        childCopy.remove();
      } else {
        this.linkCopy(child, childCopy);
      }
      child = child.nextElementSibling;
      childCopy = nextCopy;
    }
  }

  // Returns false if the children must not be linked.
  private prepareCopy(el: Element, copy: Element): boolean {
    if (copy.hasAttribute(PHX_REF_SRC)) {
      // the copy is not locked or loading
      new ElementRef(copy).maybeUndo(Infinity, null);
    }
    if (DOM.private(el, CLIENT_ID)) {
      DOM.putPrivate(copy, CLIENT_ID, true);
    }
    if (copy.hasAttribute(PHX_STREAM_REF)) {
      DOM.restoreStreamRef(copy);
    }
    if (el.tagName === "TEMPLATE") {
      if (DOM.isPortalTemplate(el)) {
        this.copyPortalContent(el, copy as HTMLTemplateElement);
      }
      return false;
    }
    if (this.isLeaf(el)) {
      if (!DOM.isIgnored(el, this.phxUpdate)) copy.replaceChildren();
      return false;
    }
    return true;
  }

  // The template on the page can be outdated, so we copy the teleported element.
  private copyPortalContent(
    template: HTMLTemplateElement,
    copy: HTMLTemplateElement,
  ) {
    this.registerPortal(copy);
    const id = template.content.firstElementChild?.id;
    const teleported = id ? document.getElementById(id) : null;
    if (teleported?.hasAttribute(PHX_TELEPORTED_REF)) {
      const region = this.regions.get(teleported);
      this.regions.delete(teleported);
      const content = region || this.copyPage(teleported);
      content.removeAttribute(PHX_TELEPORTED_REF);
      content.removeAttribute(PHX_TELEPORTED_SRC);
      copy.content.replaceChildren(content);
    }
  }
}

const hasLock = (el: Element): boolean => {
  const lock = el.getAttribute(PHX_REF_LOCK);
  return lock !== null && DOM.private(el, ENDED_LOCK) !== lock;
};

// The content of a portal belongs to its template.
const pageParent = (el: Element): Element | null => {
  const templateId = el.getAttribute(PHX_TELEPORTED_SRC);
  return templateId ? document.getElementById(templateId) : el.parentElement;
};
