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
 * A copy of the DOM of a view without any locks. It exists while a lock or a parked
 * child LiveView has updates waiting. Diffs are applied to the copy first, then the
 * page is patched from it.
 */
export default class ViewClone {
  readonly el: Element;
  /** Whether the page must be patched after a diff or a released lock. */
  needsPatch = false;
  /** Elements that moved into a locked element. They are not on the page for now. */
  readonly parked = new Map<string, Element>();
  /** CIDs removed from the copy while a lock/fade still keeps them on the page. */
  readonly waitingForRemoval = new Set<number>();
  /** Intermediate child CIDs rendered under `waitingForRemoval` before unlock. */
  readonly unseenChildren = new Set<number>();
  // Elements that a patch visited and that the page did not receive yet. The server sent
  // nothing for the other ones, so the page keeps its own version of them.
  readonly visited = new Set<Node>();
  /** Stream items that a patch put at a new position in the copy. */
  readonly moved = new WeakSet<Node>();
  // The nodes on the page that belong to the nodes of the copy, and the other way around
  private links = new WeakMap<Node, Node>();
  private origins = new WeakMap<Node, Node>();
  private keys: Set<string> | null = null;
  private portalRootsCache: DocumentFragment[] | null = null;

  constructor(private view: View) {
    // Nothing runs or loads in this document.
    const doc = document.implementation.createHTMLDocument("");
    this.el = doc.importNode(view.el, true);
    this.linkAll(this.el, view.el);
    this.dropFading(view.el);
    doc.body.appendChild(this.el);

    // Nested LiveViews update themselves.
    DOM.findPhxChildren(this.el, view.id).forEach((el) => el.replaceChildren());
    DOM.findPhxSticky(this.el).forEach((el) => el.replaceChildren());
    this.copyPortals();
    this.roots().forEach((root) => this.clean(root));
  }

  // The server already removed elements that are fading out on the page;
  // drop their copies so a later diff does not resurrect them.
  private dropFading(onPage: Element) {
    const removeAttr = this.view.binding("remove");
    const dropIfRemoving = (el: Element) => {
      if (DOM.private(el, "removing") === this.view.id) {
        (this.inCopy(el) as Element | undefined)?.remove();
      }
    };
    if (onPage.hasAttribute(removeAttr)) dropIfRemoving(onPage);
    DOM.all(onPage, `[${removeAttr}]`, dropIfRemoving);
  }

  /** Must be called for each element that a patch updates in the copy. */
  markVisited(el: Node) {
    this.visited.add(el);
  }

  link(node: Node, onPage: Node) {
    this.links.set(node, onPage);
    this.origins.set(onPage, node);
  }

  private linkAll(node: Node, onPage: Node) {
    this.link(node, onPage);
    const children = onPage.childNodes;
    node.childNodes.forEach((child, i) => this.linkAll(child, children[i]));
  }

  onPage(node: Node): Node | undefined {
    return this.links.get(node);
  }

  inCopy(onPage: Node): Node | undefined {
    return this.origins.get(onPage);
  }

  /** A node on the page was replaced with another one. */
  replaceLink(old: Node, onPage: Node) {
    const node = this.inCopy(old);
    if (node) this.link(node, onPage);
  }

  /**
   * An element can be removed from the copy and added again while its old version is still
   * on the page, for example in a locked element.
   */
  adopt(node: Node): Element | null {
    if (!(node instanceof Element)) return null;
    const existing = this.findExisting(node);
    if (!existing) return null;
    const root = this.inCopy(existing)?.getRootNode();
    // Only reject origins still reachable in the current copy or its active
    // portal templates (a removed template's DocumentFragment is stale).
    if (
      root &&
      (root === this.el.ownerDocument ||
        (root instanceof DocumentFragment &&
          this.portalFragments().includes(root)))
    )
      return null;
    this.link(node, existing);
    this.markVisited(node);
    return existing;
  }

  startUpdate() {
    this.needsPatch = true;
    this.keys = null;
    this.portalRootsCache = null;
  }

  invalidatePortals() {
    this.portalRootsCache = null;
  }

  /** The copy and the content of its portals. */
  roots(): Array<Element | DocumentFragment> {
    return DOM.portalRoots(this.el);
  }

  all(selector: string): Element[] {
    return this.roots().flatMap((root) => DOM.all(root, selector));
  }

  private portalFragments(): DocumentFragment[] {
    // Cache portal fragments per update so ordinary non-portal <template> tags
    // do not trigger a full DOM scan on every new stream row insert.
    if (!this.portalRootsCache) {
      this.portalRootsCache = [];
      if (this.el.getElementsByTagName("template").length > 0) {
        for (const root of this.roots()) {
          if (root instanceof DocumentFragment) {
            this.portalRootsCache.push(root);
          }
        }
      }
    }
    return this.portalRootsCache;
  }

  byId(id: string): Element | null {
    const direct = this.el.ownerDocument.getElementById(id);
    if (direct) return direct;
    for (const frag of this.portalFragments()) {
      const el = frag.getElementById(id);
      if (el) return el;
    }
    return null;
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

  /**
   * Prune visited nodes that did not survive into the copy or its portals
   * in one O(V) pass after all moves and claims have settled.
   */
  pruneVisited() {
    if (this.visited.size === 0) return;
    let portalFragments: Set<Node> | null = null;
    for (const v of this.visited) {
      if (v.isConnected) continue;
      if (!portalFragments) {
        portalFragments = new Set<Node>(this.portalFragments());
      }
      if (!portalFragments.has(v.getRootNode())) {
        this.visited.delete(v);
      }
    }
  }

  /**
   * Keep all parts of a removed element that are still in the copy. Only the removed
   * element itself runs phx-remove. It keeps the rest of its content while it fades.
   */
  park(el: Element): boolean {
    // An element already fading from an earlier diff must finish its transition
    // rather than being parked/cut short when its ID is reinserted elsewhere.
    if (DOM.private(el, "fading") === this.view.id) return false;
    if (this.has(el)) {
      this.parked.set(ViewClone.keyOf(el)!, el);
      return true;
    }
    this.parkDescendants(el);
    return false;
  }

  /**
   * Park keyed descendants of `el` that are still in the copy without parking
   * `el` itself (e.g. when a portal wrapper is replaced by a new tag with the
   * same ID).
   */
  parkDescendants(el: Element) {
    // Single document-order pass: removing a parked descendant excludes its
    // own subtree via `el.contains(child)` without exponential recursion.
    DOM.all(el, `[id], [${PHX_MAGIC_ID}]`, (child) => {
      if (
        el.contains(child) &&
        // A detached parked wrapper has no enclosing view (`closestViewEl` is
        // null). Still skip internals of nested LiveViews, which have their own.
        (this.view.ownsElement(child) || !DOM.closestViewEl(child)) &&
        DOM.private(child, "fading") !== this.view.id &&
        this.has(child)
      ) {
        this.parked.set(ViewClone.keyOf(child)!, child);
        child.remove();
      }
    });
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
  private findExisting(el: Element): Element | null {
    const key = ViewClone.keyOf(el);
    if (key === null) return null;
    // It can still be parked or in another part of the page (e.g. a locked element).
    let existing: Element | null = this.parked.get(key) || null;
    if (!existing && this.parked.size > 0) {
      const attr = el.id ? "id" : PHX_MAGIC_ID;
      const selector = `[${attr}="${CSS.escape(key)}"]`;
      for (const root of this.parked.values()) {
        existing = root.querySelector(selector);
        if (existing) break;
      }
    }
    if (!existing) {
      existing = el.id
        ? document.getElementById(el.id)
        : document.querySelector(`[${PHX_MAGIC_ID}="${CSS.escape(key)}"]`);
    }
    if (
      !existing ||
      existing.localName !== el.localName ||
      DOM.private(existing, "fading") === this.view.id ||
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
        this.linkAll(copy, teleported);
        this.dropFading(teleported);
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
