import {
  PHX_REF_LOCK,
  PHX_STREAM_REF,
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

/** An element on the page and the new version that it must be patched with. */
export type PageUpdate = { el: Element; source: Element };

/**
 * A copy of the page of one LiveView as if nothing was locked.
 *
 * It only exists while there are locked elements and the server sent an update. Each
 * update is applied to the shadow first, see DOMPatch. Then the page is updated from the
 * shadow, except for the content of locked elements. When a lock is released, the page is
 * updated from the shadow again.
 *
 * assets/test/locks/LAWS.md describes the rules and how they are tested.
 */
export default class Shadow {
  readonly root: Element;
  // Locked elements that the server moved into another locked element. They are not
  // visible, but keep their content until they are released themselves.
  private parked = new Set<Element>();
  // the shadow element for an element on the page, or for a copy that can be added to it
  private links = new WeakMap<Element, Element>();
  // shadow elements that were rendered, but not yet updated on the page
  private dirty = new Set<Element>();
  // shadow elements that are locked on the page, with the element on the page
  private frozen = new Map<Element, Element>();
  private keys = new WeakMap<Element, string>();
  private nextKey = 0;
  private phxUpdate: string;

  constructor(private view: View) {
    this.phxUpdate = view.binding(PHX_UPDATE);
    this.root = this.copyPage(view.el) as Element;
  }

  static lockedElements(view: View): Element[] {
    return DOM.all(document, `[${PHX_REF_LOCK}]`).filter(
      (el) => Shadow.isLocked(el) && el !== view.el && view.ownsElement(el),
    );
  }

  // A lock ends if the server removes the element, even if the element is added back
  // before the ack. The attribute stays, because listeners still wait for the ack.
  private static isLocked(el: Element): boolean {
    const lock = el.getAttribute(PHX_REF_LOCK);
    return lock !== null && DOM.private(el, ENDED_LOCK) !== lock;
  }

  // ## Queries on the shadow

  all(selector: string): Element[] {
    return this.roots().flatMap((root) => DOM.all(root, selector));
  }

  byId(id: string): Element | null {
    return this.all(`[id="${CSS.escape(id)}"]`)[0] || null;
  }

  findComponent(cid: number): Element | null {
    return (
      this.all(
        `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}="${cid}"]`,
      )[0] || null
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

  // ## Patching the page

  markRendered(el: Element) {
    this.dirty.add(el);
  }

  /** Elements are matched if they belong to the same shadow element. */
  key(el: Element): string | null {
    const shadowEl = this.links.get(el);
    if (!shadowEl) return null;
    if (!this.keys.has(shadowEl)) {
      this.keys.set(shadowEl, `shadow-${this.nextKey++}`);
    }
    return this.keys.get(shadowEl)!;
  }

  /** Must be called if a different element is used on the page instead of a copy. */
  replaceLink(el: Element, replacedEl: Element) {
    const shadowEl = this.links.get(replacedEl);
    if (shadowEl) this.links.set(el, shadowEl);
  }

  needsUpdate(source: Element): boolean {
    const shadowEl = this.links.get(source)!;
    return this.dirty.has(shadowEl) && !this.frozen.has(shadowEl);
  }

  /** A new copy, as morphdom moves elements of the source to the page. */
  copySource(source: Element): Element {
    return this.copyShadow(this.links.get(source)!) as Element;
  }

  parkedElements(selector: string): Element[] {
    return Array.from(this.parked).flatMap((el) =>
      (el.matches(selector) ? [el] : []).concat(DOM.all(el, selector)),
    );
  }

  /**
   * Returns what has to be updated on the page. The given elements are treated as if
   * they were not locked.
   *
   * The page must be updated right after this, because elements are already moved to the
   * part of the page that they belong to.
   */
  preparePage(released: Set<Element>): {
    updates: PageUpdate[];
    discarded: Element[];
    isLocked: boolean;
  } {
    const pageEls = this.pageElements();
    const parents = new Map<Element, Element | null>();
    this.walkShadow(this.root, null, (el, parent) => parents.set(el, parent));

    this.relinkById(pageEls, parents);

    const locked = new Set<Element>();
    this.frozen = new Map();
    pageEls.forEach((el, shadowEl) => {
      if (!Shadow.isLocked(el) || el === this.view.el || released.has(el)) {
        return;
      }
      if (parents.has(shadowEl)) {
        locked.add(el);
        this.frozen.set(shadowEl, el);
      } else {
        DOM.putPrivate(el, ENDED_LOCK, el.getAttribute(PHX_REF_LOCK));
      }
    });

    // everything that is not inside of a locked element
    const outside = new Set<Element>();
    this.walkShadow(this.root, null, (el) => {
      outside.add(el);
      return !this.frozen.has(el);
    });

    const hidden = Array.from(locked).filter((el) =>
      this.mustPark(el, locked, outside),
    );
    const previouslyParked = this.parked;
    this.parked = new Set(hidden);
    hidden.forEach((el) => el.remove());

    // An element that isn't on the page is added by its parent.
    outside.forEach((el) => {
      const parent = parents.get(el);
      if (!pageEls.has(el) && parent) this.dirty.add(parent);
    });
    outside.forEach((el) => {
      if (!pageEls.has(el)) this.dirty.add(el);
    });

    const updated = (el: Element) => this.dirty.has(el) && !this.frozen.has(el);
    const updates: PageUpdate[] = [];
    outside.forEach((shadowEl) => {
      const parent = parents.get(shadowEl);
      if (!updated(shadowEl) || (parent && updated(parent))) return;
      const el = pageEls.get(shadowEl)!;
      this.gatherElements(shadowEl, el, pageEls);
      updates.push({ el, source: this.copyShadow(shadowEl) as Element });
    });

    return {
      updates,
      discarded: Array.from(previouslyParked).filter(
        (el) => !this.parked.has(el) && !el.isConnected,
      ),
      isLocked: locked.size > 0,
    };
  }

  /** Must be called after the page was updated. */
  pageUpdated() {
    this.walkShadow(this.root, null, (el) => {
      if (this.frozen.has(el)) return false;
      this.dirty.delete(el);
      return true;
    });
    // forget elements that were removed
    const els = new Set<Element>();
    this.walkShadow(this.root, null, (el) => void els.add(el));
    this.dirty.forEach((el) => !els.has(el) && this.dirty.delete(el));
  }

  // private

  // The server can remove an element and add it back, while a locked element still contains
  // the old version. Both have the same ID, so they must be treated as the same element.
  private relinkById(
    pageEls: Map<Element, Element>,
    shadowEls: Map<Element, unknown>,
  ) {
    const removed = new Map<string, Element>();
    pageEls.forEach((el, shadowEl) => {
      if (el.id && !shadowEls.has(shadowEl)) removed.set(el.id, el);
    });
    if (removed.size === 0) return;
    shadowEls.forEach((_, shadowEl) => {
      const el = removed.get(shadowEl.id);
      if (!el || pageEls.has(shadowEl)) return;
      pageEls.delete(this.links.get(el)!);
      pageEls.set(shadowEl, el);
      this.links.set(el, shadowEl);
      this.dirty.add(shadowEl);
    });
  }

  // A locked element must be parked if it is inside of another locked element in the
  // shadow, but not on the page. It stays in its parent if that is locked, too.
  private mustPark(
    el: Element,
    locked: Set<Element>,
    outside: Set<Element>,
  ): boolean {
    if (outside.has(this.links.get(el)!)) return false;
    for (
      let parent = this.pageParent(el);
      parent;
      parent = this.pageParent(parent)
    ) {
      if (locked.has(parent)) return false;
      const shadowEl = this.links.get(parent);
      if (shadowEl && outside.has(shadowEl)) return true;
    }
    return true;
  }

  private pageParent(el: Element): Element | null {
    const templateId = el.getAttribute(PHX_TELEPORTED_SRC);
    return templateId ? document.getElementById(templateId) : el.parentElement;
  }

  // morphdom only finds elements inside of the element that is updated. Therefore we first
  // move everything there that exists somewhere else, for example in a locked element.
  private gatherElements(
    shadowEl: Element,
    target: Element,
    pageEls: Map<Element, Element>,
  ) {
    this.walkShadow(shadowEl, null, (child, parent) => {
      const el = pageEls.get(child);
      if (parent && DOM.isPortalTemplate(parent)) {
        // the content of a portal is updated separately
        if (el) this.gatherElements(child, el, pageEls);
        return false;
      }
      if (el && !target.contains(el)) DOM.moveBefore(target, el, null);
      return !this.frozen.has(child);
    });
  }

  // The content of these elements is not controlled by the shadow.
  private isLeaf(el: Element): boolean {
    return (
      el !== this.root &&
      el !== this.view.el &&
      (!!DOM.isPhxChild(el) ||
        DOM.isPhxSticky(el) ||
        DOM.isIgnored(el, this.phxUpdate))
    );
  }

  private walkShadow(
    el: Element,
    parent: Element | null,
    callback: (el: Element, parent: Element | null) => unknown,
  ) {
    if (callback(el, parent) === false || this.isLeaf(el)) return;
    const children = DOM.isPortalTemplate(el)
      ? el.content.children
      : el.children;
    Array.from(children).forEach((child) =>
      this.walkShadow(child, el, callback),
    );
  }

  // Maps shadow elements to elements on the page, including parked ones.
  private pageElements(): Map<Element, Element> {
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

  private copyPage(node: Node): Node | null {
    if (!(node instanceof Element)) return node.cloneNode(true);
    // part of the portal's template instead
    if (node !== this.view.el && node.hasAttribute(PHX_TELEPORTED_REF)) {
      return null;
    }

    const isPortal = DOM.isPortalTemplate(node);
    const copyAll =
      (node.tagName === "TEMPLATE" && !isPortal) ||
      (node !== this.view.el && DOM.isIgnored(node, this.phxUpdate));
    const copy = node.cloneNode(copyAll) as Element;
    this.links.set(node, copy);

    if (isPortal) {
      const id = node.content.firstElementChild?.id;
      const teleported = id ? document.getElementById(id) : null;
      const content = (copy as HTMLTemplateElement).content;
      if (teleported?.hasAttribute(PHX_TELEPORTED_REF)) {
        const ref = teleported.getAttribute(PHX_TELEPORTED_REF)!;
        teleported.removeAttribute(PHX_TELEPORTED_REF);
        content.append(this.copyPage(teleported)!);
        teleported.setAttribute(PHX_TELEPORTED_REF, ref);
        content.firstElementChild!.removeAttribute(PHX_TELEPORTED_SRC);
      } else {
        content.append(node.content.cloneNode(true));
      }
    } else if (!copyAll && !this.isLeaf(node)) {
      node.childNodes.forEach((child) => {
        const childCopy = this.copyPage(child);
        if (childCopy) copy.appendChild(childCopy);
      });
    }

    // the copy is not locked or loading
    new ElementRef(copy).maybeUndo(Infinity, null);
    if (copy.hasAttribute(PHX_STREAM_REF)) {
      DOM.putStreamRef(copy, copy.getAttribute(PHX_STREAM_REF));
    }
    return copy;
  }

  private copyShadow(node: Node): Node {
    if (!(node instanceof Element)) return node.cloneNode(true);

    const lockedEl = this.frozen.get(node);
    if (lockedEl) {
      // only used to find the locked element, which is not updated
      const copy = lockedEl.cloneNode(false) as Element;
      this.links.set(copy, node);
      return copy;
    }

    const copyAll = node.tagName === "TEMPLATE" || this.isLeaf(node);
    const isPortal = DOM.isPortalTemplate(node);
    const copy = node.cloneNode(copyAll && !isPortal) as Element;
    this.links.set(copy, node);
    if (isPortal) {
      node.content.childNodes.forEach((child) =>
        (copy as HTMLTemplateElement).content.append(this.copyShadow(child)),
      );
    } else if (!copyAll) {
      node.childNodes.forEach((child) =>
        copy.appendChild(this.copyShadow(child)),
      );
    }
    if (copy.hasAttribute(PHX_STREAM_REF)) {
      DOM.putStreamRef(copy, copy.getAttribute(PHX_STREAM_REF));
    }
    return copy;
  }
}
