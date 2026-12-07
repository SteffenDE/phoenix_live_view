import {
  PHX_REF_LOCK,
  PHX_TELEPORTED_REF,
  PHX_TELEPORTED_SRC,
  PHX_UPDATE,
  PHX_COMPONENT,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";
import ElementRef from "./element_ref";
import type View from "./view";

const ENDED_LOCK = "ended-lock";
const CLIENT_ID = "clientsideIdAttribute";

/**
 * A copy of the page of one LiveView as if nothing was locked.
 *
 * It only exists while there are locked elements and the server sent an update:
 *
 *   1. ShadowPatch applies each update to the shadow.
 *   2. ShadowSource finds out what has changed outside of locked elements, and DOMPatch
 *      updates the page with it.
 *   3. When a lock is released, the second step runs again.
 *
 * assets/test/locks/LAWS.md describes the rules and how they are tested.
 */
export default class Shadow {
  readonly root: Element;
  /** Shadow elements that were rendered, but not yet updated on the page. */
  readonly dirty = new Set<Element>();
  /**
   * Locked elements that the server moved into another locked element. They are not
   * visible, but keep their content until they are released themselves.
   */
  parked = new Set<Element>();

  // the shadow element for an element on the page, or for a copy that can be added to it
  private links = new WeakMap<Element, Element>();
  private keys = new WeakMap<Element, string>();
  private nextKey = 0;
  private phxUpdate: string;

  constructor(private view: View) {
    this.phxUpdate = view.binding(PHX_UPDATE);
    this.root = this.copyPage(view.el);
  }

  // ## Locks

  static hasLocks(view: View): boolean {
    return DOM.all(document, `[${PHX_REF_LOCK}]`).some(
      (el) => Shadow.isLocked(el) && el !== view.el && view.ownsElement(el),
    );
  }

  static isLocked(el: Element): boolean {
    const lock = el.getAttribute(PHX_REF_LOCK);
    return lock !== null && DOM.private(el, ENDED_LOCK) !== lock;
  }

  /**
   * A lock ends if the server removes the element, even if the element is added back
   * before the ack. The attribute stays, because listeners still wait for the ack.
   */
  static endLock(el: Element) {
    DOM.putPrivate(el, ENDED_LOCK, el.getAttribute(PHX_REF_LOCK));
  }

  // ## Queries

  all(selector: string): Element[] {
    return this.roots().flatMap((root) => DOM.all(root, selector));
  }

  byId(id: string): Element | null {
    return this.all(`[id="${CSS.escape(id)}"]`)[0] || null;
  }

  findComponent(cid: number): Element | null {
    return this.all(this.componentSelector(cid))[0] || null;
  }

  /** Whether the component is in the shadow or part of a parked element. */
  hasComponent(cid: number): boolean {
    return (
      this.findComponent(cid) !== null ||
      this.parkedElements(this.componentSelector(cid)).length > 0
    );
  }

  /** The shadow itself and the content of its portals. */
  roots(): Array<Element | DocumentFragment> {
    const roots: Array<Element | DocumentFragment> = [this.root];
    for (const root of roots) {
      DOM.all(root, "template").forEach((el) => {
        if (DOM.isPortalTemplate(el)) roots.push(el.content);
      });
    }
    return roots;
  }

  parkedElements(selector: string): Element[] {
    return Array.from(this.parked).flatMap((el) =>
      (el.matches(selector) ? [el] : []).concat(DOM.all(el, selector)),
    );
  }

  // ## Links between the page and the shadow

  markRendered(el: Element) {
    this.dirty.add(el);
  }

  link(el: Element, shadowEl: Element) {
    this.links.set(el, shadowEl);
  }

  linkOf(el: Element): Element | undefined {
    return this.links.get(el);
  }

  /** Elements have the same key if they are linked to the same shadow element. */
  key(el: Element): string | null {
    const shadowEl = this.links.get(el);
    if (!shadowEl) return null;
    if (!this.keys.has(shadowEl)) {
      this.keys.set(shadowEl, `shadow-${this.nextKey++}`);
    }
    return this.keys.get(shadowEl)!;
  }

  /** Maps shadow elements to elements on the page, including parked ones. */
  pageElements(): Map<Element, Element> {
    const els = new Map<Element, Element>();
    const collect = (el: Element) => {
      const shadowEl = this.links.get(el);
      if (shadowEl) els.set(shadowEl, el);
      if (!this.isLeaf(el)) Array.from(el.children).forEach(collect);
    };
    this.parked.forEach(collect);
    this.view.portalElementIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) collect(el);
    });
    collect(this.view.el);
    return els;
  }

  // ## Traversal

  /** Maps all shadow elements to their parent. */
  parents(): Map<Element, Element | null> {
    const parents = new Map<Element, Element | null>();
    this.walk(this.root, (el, parent) => void parents.set(el, parent));
    return parents;
  }

  /** Visits an element and its content. The callback can return false to skip the content. */
  walk(
    el: Element,
    callback: (el: Element, parent: Element | null) => boolean | void,
    parent: Element | null = null,
  ) {
    if (callback(el, parent) === false || this.isLeaf(el)) return;
    const { children } = DOM.isPortalTemplate(el) ? el.content : el;
    Array.from(children).forEach((child) => this.walk(child, callback, el));
  }

  /** Whether the content of an element is not controlled by the shadow. */
  isLeaf(el: Element): boolean {
    return (
      el !== this.root &&
      el !== this.view.el &&
      (!!DOM.isPhxChild(el) ||
        DOM.isPhxSticky(el) ||
        DOM.isIgnored(el, this.phxUpdate))
    );
  }

  // private

  private componentSelector(cid: number): string {
    return `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}="${cid}"]`;
  }

  private copyPage(el: Element): Element {
    const isPortal = DOM.isPortalTemplate(el);
    const copyAll =
      !isPortal &&
      (el.tagName === "TEMPLATE" ||
        (el !== this.view.el && DOM.isIgnored(el, this.phxUpdate)));
    const copy = el.cloneNode(copyAll) as Element;
    this.links.set(el, copy);

    if (isPortal) {
      this.copyPortalContent(el, copy as HTMLTemplateElement);
    } else if (!copyAll && !this.isLeaf(el)) {
      el.childNodes.forEach((child) => {
        if (!(child instanceof Element)) {
          copy.append(child.cloneNode());
        } else if (!child.hasAttribute(PHX_TELEPORTED_REF)) {
          copy.append(this.copyPage(child));
        }
      });
    }

    // the copy is not locked or loading
    new ElementRef(copy).maybeUndo(Infinity, null);
    if (DOM.private(el, CLIENT_ID)) {
      DOM.putPrivate(copy, CLIENT_ID, true);
    }
    DOM.restoreStreamRef(copy);
    return copy;
  }

  // In the shadow, the content of a portal is part of its template. The template on the page
  // can be outdated, so we copy the teleported element.
  private copyPortalContent(
    template: HTMLTemplateElement,
    copy: HTMLTemplateElement,
  ) {
    const id = template.content.firstElementChild?.id;
    const teleported = id ? document.getElementById(id) : null;
    if (teleported?.hasAttribute(PHX_TELEPORTED_REF)) {
      const content = this.copyPage(teleported);
      content.removeAttribute(PHX_TELEPORTED_REF);
      content.removeAttribute(PHX_TELEPORTED_SRC);
      copy.content.append(content);
    } else {
      copy.content.append(template.content.cloneNode(true));
    }
  }
}
