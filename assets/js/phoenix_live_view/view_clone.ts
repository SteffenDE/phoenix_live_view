import {
  PHX_COMPONENT,
  PHX_DISABLED,
  PHX_DISABLE_WITH_RESTORE,
  PHX_EVENT_CLASSES,
  PHX_MAGIC_ID,
  PHX_PENDING_ATTRS,
  PHX_READONLY,
  PHX_REF_SRC,
  PHX_SKIP,
  PHX_STREAM_REF,
  PHX_TELEPORTED_REF,
  PHX_TELEPORTED_SRC,
  PHX_VERSION,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";
import type View from "./view";

/**
 * A copy of the DOM of a view without any locks. It exists while something in the view
 * is locked. Diffs are applied to the copy first, then the page is patched from it.
 */
export default class ViewClone {
  readonly el: Element;
  /**
   * Elements in the copy get this version when they are rendered, and elements on the
   * page when they are patched from the copy. Equal versions don't have to be patched.
   */
  private static version = 0;
  version = "";
  /** Whether the page must be patched after a diff or a released lock. */
  needsPatch = false;
  /** Elements that moved into a locked element. They are not on the page for now. */
  readonly parked = new Map<string, Element>();
  private keys: Set<string> | null = null;

  constructor(private view: View) {
    // Nothing runs or loads in this document.
    const doc = document.implementation.createHTMLDocument("");
    this.el = doc.importNode(view.el, true);
    doc.body.appendChild(this.el);

    // Nested LiveViews update themselves.
    DOM.findPhxChildren(this.el, view.id).forEach((el) => el.replaceChildren());
    DOM.findPhxSticky(this.el).forEach((el) => el.replaceChildren());
    this.copyPortals();
    this.roots().forEach((root) => this.clean(root));
  }

  /** Must be called with the HTML of a diff, before it is applied to the copy. */
  markRendered(source: Element, updates: [Element, Element][]) {
    const sources = [source, ...updates.map(([, el]) => el)];
    sources
      .flatMap(DOM.portalRoots)
      .forEach((root) =>
        DOM.all(root, `*:not([${PHX_SKIP}])`, (el) =>
          el.setAttribute(PHX_VERSION, this.version),
        ),
      );
    sources.forEach((el) => el.setAttribute(PHX_VERSION, this.version));
  }

  /** A copy of the copy, as morphdom moves elements from the source to the page. */
  source(): Element {
    const source = this.el.cloneNode(true) as Element;
    // Hooks compare both elements, so the version must not be an attribute.
    DOM.portalRoots(source).forEach((root) =>
      DOM.all(root, `[${PHX_VERSION}]`, (el) => {
        DOM.putPrivate(el, PHX_VERSION, el.getAttribute(PHX_VERSION));
        el.removeAttribute(PHX_VERSION);
      }),
    );
    return source;
  }

  startUpdate() {
    this.needsPatch = true;
    this.keys = null;
    this.version = String(++ViewClone.version);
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

  /** Keep all parts of a removed element that are still in the copy. */
  park(el: Element): boolean {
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
