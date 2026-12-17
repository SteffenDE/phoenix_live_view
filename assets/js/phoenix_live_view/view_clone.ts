import {
  PHX_COMPONENT,
  PHX_DISABLED,
  PHX_DISABLE_WITH_RESTORE,
  PHX_EVENT_CLASSES,
  PHX_MAGIC_ID,
  PHX_PENDING_ATTRS,
  PHX_READONLY,
  PHX_REF_LOCK,
  PHX_REF_SRC,
  PHX_STREAM_REF,
  PHX_TELEPORTED_REF,
  PHX_TELEPORTED_SRC,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";
import type View from "./view";

/**
 * A copy of the DOM of a view without any locks. It exists while a lock or a detached
 * component has updates waiting. Diffs are applied to the copy first, then the page is patched from it.
 */
export default class ViewClone {
  readonly el: Element;
  /** Whether the page must be patched after a diff or a released lock. */
  needsPatch = false;
  /** Elements that moved into a locked element. They are not on the page for now. */
  readonly parked = new Map<string, Element>();
  // Elements that a patch visited and that the page did not receive yet. The server sent
  // nothing for the other ones, so the page keeps its own version of them.
  private readonly visited = new WeakSet<Element>();
  // The elements of the source to apply to the page. A visited element maps to its original
  // in the copy. An element maps to null if only elements inside of it were visited.
  private updates = new Map<Element, Element | null>();
  private keys: Set<string> | null = null;
  // Inert counterparts of components waiting for a destruction reply.
  readonly pendingRemoval = new Map<number, Element>();

  constructor(private view: View) {
    // Nothing runs or loads in this document.
    const doc = document.implementation.createHTMLDocument("");
    this.el = doc.importNode(view.el, true);
    // A removed component can contain other ones. Copy them together.
    const waiting = new Set(view.pendingRemoval.values());
    waiting.forEach((el) => {
      for (let up = el.parentElement; up; up = up.parentElement) {
        if (waiting.has(up)) return;
      }
      const copy = doc.importNode(el, true);
      this.clean(copy);
      view.indexComponents([copy], this.pendingRemoval);
    });
    doc.body.appendChild(this.el);

    // Nested LiveViews update themselves.
    DOM.findPhxChildren(this.el, view.id).forEach((el) => el.replaceChildren());
    DOM.findPhxSticky(this.el).forEach((el) => el.replaceChildren());
    this.copyPortals();
    this.roots().forEach((root) => this.clean(root));
  }

  /** A copy of the copy, as morphdom moves elements from the source to the page. */
  source(): Element {
    const source = this.el.cloneNode(true) as Element;
    // New elements on the page come from an earlier source, so start from scratch.
    this.updates = new Map();
    this.collectUpdates(this.el, source);
    return source;
  }

  private collectUpdates(el: Element, copy: Element): boolean {
    const childrenOf = (parent: Element) =>
      DOM.isPortalTemplate(parent) ? parent.content.children : parent.children;
    const copies = childrenOf(copy);
    let hasUpdates = false;
    Array.from(childrenOf(el)).forEach((child, index) => {
      if (this.collectUpdates(child, copies[index])) hasUpdates = true;
    });
    const isVisited = this.visited.has(el);
    if (isVisited || hasUpdates) this.updates.set(copy, isVisited ? el : null);
    return isVisited || hasUpdates;
  }

  /** Must be called for each element that a patch updates in the copy or creates for it. */
  markVisited(el: Element) {
    this.visited.add(el);
  }

  /** Whether an element of the source, or something inside of it, was visited. */
  hasUpdate(el: Element): boolean {
    return this.updates.has(el);
  }

  /**
   * Must be called when the page receives an element of the source. Returns whether the
   * element itself was visited.
   */
  takeUpdate(el: Element): boolean {
    const original = this.updates.get(el);
    if (original) this.visited.delete(original);
    return !!original;
  }

  startUpdate() {
    this.needsPatch = true;
    this.keys = null;
  }

  /** The copy and the content of its portals. */
  roots(): Array<Element | DocumentFragment> {
    return DOM.portalRoots(this.el);
  }

  all(selector: string): Element[] {
    return this.roots().flatMap((root) => DOM.all(root, selector));
  }

  byId(id: string): Element | null {
    return this.all(`[id="${CSS.escape(id)}"]`)[0] || null;
  }

  findComponent(cid: number): Element | null {
    const selector = `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}="${cid}"]`;
    return this.all(selector)[0] || null;
  }

  static keyOf(el: Element): string | null {
    return el.id || el.getAttribute(PHX_MAGIC_ID);
  }

  has(el: Element): boolean {
    this.keys ??= new Set(
      this.all(`[id], [${PHX_MAGIC_ID}]`).map((el) => ViewClone.keyOf(el)!),
    );
    const key = ViewClone.keyOf(el);
    return key !== null && this.keys.has(key);
  }

  // Reuse a live element if its copy is awaiting a possible reinsertion.
  holdRemoved(el: Element) {
    const cid = this.view.componentID(el);
    if (
      cid === null ||
      el.getAttribute(PHX_VIEW_REF) !== this.view.id ||
      !this.pendingRemoval.has(cid)
    )
      return false;
    // A ref from the removed placement must still receive its acknowledgement,
    // but it must not block patches if the element returns.
    const expire = (node: Element) =>
      DOM.putPrivate(node, "expiredLock", node.getAttribute(PHX_REF_LOCK));
    if (DOM.isLocked(el)) expire(el);
    DOM.all(el, `[${PHX_REF_LOCK}]`, expire);
    this.view.pendingRemoval.set(cid, el);
    DOM.all(
      el,
      `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`,
      (child) => {
        const nested = this.view.componentID(child)!;
        if (this.pendingRemoval.has(nested))
          this.view.pendingRemoval.set(nested, child);
      },
    );
    return true;
  }

  /** Keep all parts of a removed element that are still in the copy. */
  park(el: Element): boolean {
    if (this.holdRemoved(el)) return true;
    if (this.has(el)) {
      this.parked.set(ViewClone.keyOf(el)!, el);
      return true;
    }
    DOM.all(el, `[id], [${PHX_MAGIC_ID}]`, (child) => {
      if (
        el.contains(child) &&
        this.view.ownsElement(child) &&
        this.park(child)
      )
        child.remove();
    });
    return false;
  }

  // A parked column and one of its cards can be removed independently.
  // Separate them before collecting a subtree if only one is still needed.
  separateParkedComponents() {
    const selector = `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
    for (const el of [...this.parked.values()]) {
      if (el.parentElement) continue;
      for (const child of DOM.all(el, selector)) {
        const root = child.getRootNode();
        if (!(root instanceof Element) || this.has(root) === this.has(child))
          continue;
        // a locked element keeps a removed component until it unlocks
        const lock = child.parentElement!.closest(`[${PHX_REF_LOCK}]`);
        if (this.has(child) || !lock || !DOM.isLocked(lock)) {
          child.remove();
          this.parked.set(ViewClone.keyOf(child)!, child);
        }
      }
    }
  }

  /** Returns the existing element that belongs to an added element. */
  findExisting(el: Element, target: Element): Element | null {
    const key = ViewClone.keyOf(el);
    if (key === null) return null;
    const attr = el.id ? "id" : PHX_MAGIC_ID;
    const selector = `[${attr}="${CSS.escape(key)}"]`;
    // it can still be in another part of the page, for example in a locked element
    const existing =
      this.parked.get(key) ||
      [...this.parked.values(), document]
        .map((root) => root.querySelector(selector))
        .find((el) => el);
    if (
      !existing ||
      existing.localName !== el.localName ||
      // morphdom moves elements inside of the patched element itself
      target.contains(existing) ||
      (existing.isConnected && !this.view.ownsElement(existing))
    ) {
      return null;
    }
    this.parked.delete(key);
    return existing;
  }

  // In the copy, the content of a portal stays in its template.
  private copyPortals() {
    this.all(`[${PHX_TELEPORTED_REF}]`).forEach((el) => el.remove());
    this.copyPortalsIn(this.el);
  }

  private copyPortalsIn(root: Element | DocumentFragment) {
    DOM.all(root, "template").forEach((template) => {
      if (!DOM.isPortalTemplate(template)) return;
      const id = template.content.firstElementChild?.id;
      const teleported = id ? document.getElementById(id) : null;
      if (teleported?.hasAttribute(PHX_TELEPORTED_REF)) {
        const copy = this.el.ownerDocument.importNode(teleported, true);
        copy.removeAttribute(PHX_TELEPORTED_REF);
        copy.removeAttribute(PHX_TELEPORTED_SRC);
        DOM.findPhxChildren(copy, this.view.id).forEach((el) =>
          el.replaceChildren(),
        );
        template.content.replaceChildren(copy);
      }
      this.copyPortalsIn(template.content);
    });
  }

  private clean(root: Element | DocumentFragment) {
    const pending = [PHX_REF_SRC, PHX_DISABLED, PHX_READONLY];
    DOM.all(root, pending.map((attr) => `[${attr}]`).join(), (el: any) => {
      PHX_PENDING_ATTRS.forEach((attr) => el.removeAttribute(attr));
      PHX_EVENT_CLASSES.forEach((name) => DOM.removeClass(el, name));
      for (const [attr, name] of [
        [PHX_DISABLED, "disabled"],
        [PHX_READONLY, "readonly"],
      ]) {
        if (!el.hasAttribute(attr)) continue;
        el.toggleAttribute(name, el.getAttribute(attr) === "true");
        el.removeAttribute(attr);
      }
      if (el.hasAttribute(PHX_DISABLE_WITH_RESTORE)) {
        el.textContent = el.getAttribute(PHX_DISABLE_WITH_RESTORE);
        el.removeAttribute(PHX_DISABLE_WITH_RESTORE);
      }
    });
    DOM.all(root, `[${PHX_STREAM_REF}]`, (el) => {
      const ref = el.getAttribute(PHX_STREAM_REF)!;
      DOM.putSticky(el, PHX_STREAM_REF, (el) =>
        el.setAttribute(PHX_STREAM_REF, ref),
      );
    });
  }
}
