import {
  PHX_COMPONENT,
  PHX_EVENT_CLASSES,
  PHX_MAGIC_ID,
  PHX_PARENT_ID,
  PHX_PENDING_ATTRS,
  PHX_PORTAL,
  PHX_REF_LOCK,
  PHX_SKIP,
  PHX_STREAM,
  PHX_TELEPORTED_SRC,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";

type Root = Element | DocumentFragment;

/**
 * Holds back the updates for a locked element.
 *
 * A locked element keeps the server's HTML for it as a pending patch. A later
 * update replaces the pending patch, and the unlock applies it like any other
 * patch.
 *
 * LiveComponents, streams and nested LiveViews are never held back. They are
 * called live elements here. A live element in a locked element is updated
 * or removed right away, and the pending patch only keeps a placeholder for
 * it. If an update adds a live element, the locked element cannot be held
 * back, see `liveUpdates`.
 */
export default class LockedPatch {
  private selector: string;
  private stream: string;

  constructor(
    private viewEl: Element,
    phxUpdate: string,
  ) {
    this.stream = `[${phxUpdate}="${PHX_STREAM}"]`;
    this.selector = [
      `[${PHX_VIEW_REF}="${viewEl.id}"][${PHX_COMPONENT}]`,
      `[${PHX_PARENT_ID}="${viewEl.id}"]`,
      this.stream,
    ].join();
  }

  static pending(el: Element): Element | undefined {
    return DOM.private(el, PHX_REF_LOCK);
  }

  /** Removes and returns the pending patch. */
  static take(el: Element): Element | undefined {
    const pending = LockedPatch.pending(el);
    DOM.deletePrivate(el, PHX_REF_LOCK);
    return pending;
  }

  /**
   * Whether the element keeps a pending patch while it is locked. A stream
   * never holds back its items.
   */
  holds(el: Element): boolean {
    return el.hasAttribute(PHX_REF_LOCK) && !el.matches(this.stream);
  }

  /** Whether an element around `el` holds back the updates for `el`. */
  isHeld(el: Element): boolean {
    for (let node: Element | null = el; node && node !== this.viewEl;) {
      if (node.matches(this.selector)) return false;
      node = this.parentOnPage(node);
      if (node && this.holds(node)) return true;
    }
    return false;
  }

  /**
   * Returns the live elements on the page by key. A patch must take them
   * before it starts, because it can detach an element that it moves later.
   *
   * A patch only needs them if it can reach a locked element, which is in
   * its target or behind a portal.
   */
  liveEls(target: Element): Map<string, Element> {
    const els = new Map<string, Element>();
    const lock = `[${PHX_REF_LOCK}]`;
    if (
      target.matches(lock) ||
      target.querySelector(`${lock}, template[${PHX_PORTAL}]`)
    ) {
      DOM.all(document, this.selector, (el) => {
        if (!els.has(this.key(el))) els.set(this.key(el), el);
      });
    }
    return els;
  }

  /**
   * Returns the live elements in `fromEl` with their update from `toEl`.
   *
   * Returns null if the locked element cannot be held back, because `toEl`
   * has a live element that is not in `fromEl`, or not in the same live
   * element of it. Each live element updates in a patch of its own, which
   * cannot move an element in from elsewhere.
   */
  liveUpdates(
    fromEl: Element,
    toEl: Element,
    liveEls: Map<string, Element>,
  ): Map<Element, Element> | null {
    const updates = new Map<Element, Element>();
    const onPage = new Map<Element, Element>();
    for (const [to, outer] of this.withOuter(toEl, false)) {
      const live = liveEls.get(this.key(to));
      if (outer === to) {
        if (!live || this.outerOnPage(live, fromEl) !== live) return null;
        onPage.set(to, live);
        updates.set(live, to);
      } else if (live && !this.outerOnPage(live, onPage.get(outer)!)) {
        return null;
      }
    }
    return updates;
  }

  /**
   * Returns the live elements in `fromEl` that the server removed. Must be
   * called after the patch, when the live elements that moved have left.
   */
  removed(fromEl: Element, updates: Map<Element, Element>): Element[] {
    return this.withOuter(fromEl, true)
      .filter(([live, outer]) => live === outer && !updates.has(live))
      .map(([live]) => live);
  }

  /** Stores `toEl` as the pending patch without the given updates. */
  hold(fromEl: Element, toEl: Element, updates: Map<Element, Element>) {
    updates.forEach((to) => {
      if (to.hasAttribute(PHX_SKIP)) return;
      const placeholder = to.cloneNode(false) as Element;
      placeholder.setAttribute(PHX_SKIP, "");
      to.replaceWith(placeholder);
    });
    this.merge(LockedPatch.take(fromEl), toEl);
    // The patch that applies toEl adds the state of the refs at that time.
    PHX_PENDING_ATTRS.forEach((attr) => toEl.removeAttribute(attr));
    PHX_EVENT_CLASSES.forEach((name) => DOM.removeClass(toEl, name));
    DOM.putPrivate(fromEl, PHX_REF_LOCK, toEl);
  }

  /**
   * The server skips a function component that it did not change. If the
   * pending patch has the content, it moves to `toEl`.
   */
  merge(pending: Element | undefined, toEl: Element) {
    if (!pending) return;
    const skipped = this.all(toEl, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`);
    if (skipped.length === 0) return;
    const held = new Map<string, Element>();
    this.all(pending, `[${PHX_MAGIC_ID}]:not([${PHX_SKIP}])`).forEach((el) =>
      held.set(el.getAttribute(PHX_MAGIC_ID)!, el),
    );
    skipped.forEach((el) => {
      const content = held.get(el.getAttribute(PHX_MAGIC_ID)!);
      if (content) el.replaceWith(content);
    });
  }

  private key(el: Element): string {
    return el.getAttribute(PHX_VIEW_REF) === this.viewEl.id
      ? el.getAttribute(PHX_COMPONENT)!
      : `#${el.id}`;
  }

  // Teleported content belongs to the element that contains its portal.
  private parentOnPage(el: Element): Element | null {
    const portal = el.getAttribute(PHX_TELEPORTED_SRC);
    return portal ? document.getElementById(portal) : el.parentElement;
  }

  // The content of a portal is part of the element that contains the portal.
  private all(root: Root, selector: string): Element[] {
    return DOM.all(root, selector).concat(
      this.portals(root).flatMap((portal) =>
        this.all(portal.content, selector),
      ),
    );
  }

  private portals(root: Root): HTMLTemplateElement[] {
    return DOM.all(root, "template").filter(DOM.isPortalTemplate);
  }

  // Returns the live elements in `root`, each with the outermost one that
  // contains it.
  private withOuter(
    root: Root,
    isOnPage: boolean,
    outer: Element | null = null,
    acc: [Element, Element][] = [],
  ): [Element, Element][] {
    for (const child of this.children(root, isOnPage)) {
      const isLive = child.matches(this.selector);
      if (isLive) acc.push([child, outer || child]);
      this.withOuter(child, isOnPage, outer || (isLive ? child : null), acc);
    }
    return acc;
  }

  // The content of a portal counts as its children. On the page, the content
  // is the teleported element.
  private children(root: Root, isOnPage: boolean): Element[] {
    if (!(root instanceof Element) || !DOM.isPortalTemplate(root)) {
      return Array.from(root.children);
    }
    const content = root.content.firstElementChild;
    const el = isOnPage
      ? content && document.getElementById(content.id)
      : content;
    const isContent =
      !isOnPage || el?.getAttribute(PHX_TELEPORTED_SRC) === root.id;
    return el && isContent ? [el] : [];
  }

  // Returns the outermost live element between `el` and `root` on the page, or
  // `el` if there is none. Returns null if `el` is not in `root`.
  private outerOnPage(el: Element, root: Element): Element | null {
    let outer = el;
    let node: Element | null = el;
    while (node && node !== root) {
      node = this.parentOnPage(node);
      if (node && node !== root && node.matches(this.selector)) outer = node;
    }
    return node ? outer : null;
  }
}
