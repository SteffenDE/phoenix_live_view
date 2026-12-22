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
  private parkedIndex: Map<string, Element> | null = null;
  private liveMagicIndex: Map<string, Element> | null = null;
  private liveComponentIndex: Map<string, Element> | null = null;
  private displacedParked: Element[] = [];

  constructor(private view: View) {
    // Nothing runs or loads in this document.
    const doc = document.implementation.createHTMLDocument("");
    const hasNestedViews =
      DOM.findPhxChildren(view.el, view.id).length > 0 ||
      DOM.findPhxSticky(view.el).length > 0;
    if (hasNestedViews) {
      // Nested LiveViews update themselves; avoid deep-cloning their DOM.
      this.el = this.cloneSubtree(doc, view.el) as Element;
    } else {
      this.el = doc.importNode(view.el, true);
      this.linkAll(this.el, view.el);
    }
    this.dropFading(view.el);
    doc.body.appendChild(this.el);

    this.copyPortals();
    this.roots().forEach((root) => this.clean(root));
  }

  private cloneSubtree(doc: Document, onPage: Node): Node {
    if (
      onPage instanceof Element &&
      onPage !== this.view.el &&
      (DOM.isPhxChild(onPage) || DOM.isPhxSticky(onPage))
    ) {
      const copy = doc.importNode(onPage, false);
      this.link(copy, onPage);
      DOM.copyIgnoredCIDs(copy, onPage);
      return copy;
    }
    if (onPage instanceof HTMLTemplateElement) {
      const copy = doc.importNode(onPage, true);
      this.link(copy, onPage);
      DOM.copyIgnoredCIDs(copy, onPage);
      return copy;
    }
    const copy = doc.importNode(onPage, false);
    this.link(copy, onPage);
    if (onPage instanceof Element) {
      DOM.copyIgnoredCIDs(copy as Element, onPage);
    }
    onPage.childNodes.forEach((child) => {
      copy.appendChild(this.cloneSubtree(doc, child));
    });
    return copy;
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
    if (onPage instanceof Element) {
      DOM.copyIgnoredCIDs(node as Element, onPage);
    }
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

  isAttached(node: Node): boolean {
    const root = node.getRootNode();
    return (
      root === this.el.ownerDocument ||
      (root instanceof DocumentFragment &&
        this.portalFragments().includes(root))
    );
  }

  /**
   * An element can be removed from the copy and added again while its old version is still
   * on the page, for example in a locked element.
   */
  adopt(node: Node): Element | null {
    if (!(node instanceof Element)) return null;
    const existing = this.findExisting(node);
    if (!existing) return null;
    const origin = this.inCopy(existing);
    // Only reject origins still reachable in the current copy or its active
    // portal templates (a removed template's DocumentFragment is stale).
    if (origin && this.isAttached(origin)) return null;
    this.link(node, existing);
    this.markVisited(node);
    return existing;
  }

  startUpdate() {
    this.needsPatch = true;
    this.keys = null;
    this.portalRootsCache = null;
    this.parkedIndex = null;
    this.liveMagicIndex = null;
    this.liveComponentIndex = null;
  }

  startPatch() {
    this.portalRootsCache = null;
    this.liveMagicIndex = null;
    this.liveComponentIndex = null;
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

  private keyOf(el: Element): string | null {
    if (DOM.private(this.onPage(el) ?? el, "clientsideIdAttribute")) {
      return el.getAttribute(PHX_MAGIC_ID);
    }
    return el.id || el.getAttribute(PHX_MAGIC_ID);
  }

  private typedKey(el: Element): string | null {
    const key = this.keyOf(el);
    return key === null ? null : `${el.localName}\0${key}`;
  }

  // Only treat an element as still wanted by the copy when a compatible element
  // (same tag name and key) exists there; an incompatible tag replacement must
  // destroy the old root immediately instead of parking it under the same key.
  has(el: Element): boolean {
    if (!this.keys) {
      this.keys = new Set();
      for (const copyEl of this.all(`[id], [${PHX_MAGIC_ID}]`)) {
        this.keys.add(this.typedKey(copyEl)!);
        // Also index by PHX_MAGIC_ID when both id and magicId exist so a live
        // element whose id was changed via JS (`clientsideIdAttribute`) still
        // matches its server copy and gets parked instead of destroyed.
        const magic = copyEl.id ? copyEl.getAttribute(PHX_MAGIC_ID) : null;
        if (magic) this.keys.add(`${copyEl.localName}\0${magic}`);
      }
    }
    const key = this.typedKey(el);
    return key !== null && this.keys.has(key);
  }

  private setParked(el: Element) {
    const key = this.keyOf(el)!;
    const prev = this.parked.get(key);
    if (prev && prev !== el) {
      this.displacedParked.push(prev);
    }
    this.parked.set(key, el);
    this.parkedIndex = null;
  }

  deleteParked(key: string) {
    if (this.parked.delete(key)) {
      this.parkedIndex = null;
    }
  }

  takeDisplacedParked(): Element[] {
    return this.displacedParked.splice(0);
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
    if (DOM.isFading(el, this.view.id)) return false;
    if (this.has(el)) {
      this.setParked(el);
      return true;
    }
    this.parkDescendants(el);
    return false;
  }

  private ownsDetachedOrLive(el: Element): boolean {
    if (el.isConnected) {
      return (
        this.view.ownsElement(el) ||
        (DOM.isPhxSticky(el) && this.view.ownsElement(el.parentNode))
      );
    }
    // A sticky host inside a detached wrapper belongs to the wrapper's view,
    // while internals of the sticky view remain private to it.
    if (DOM.isPhxSticky(el)) {
      return el.parentElement
        ? this.ownsDetachedOrLive(el.parentElement)
        : true;
    }
    // A detached parked wrapper has no enclosing view (`closestViewEl` is
    // null). Still skip internals of nested LiveViews and portals owned by
    // other views.
    return (
      this.view.ownsElement(el) ||
      (!DOM.closestViewEl(el) && !el.closest(`[${PHX_TELEPORTED_REF}]`))
    );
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
        this.ownsDetachedOrLive(child) &&
        !DOM.isFading(child, this.view.id) &&
        this.has(child)
      ) {
        this.setParked(child);
        child.remove();
      }
    });
  }

  // A parked column and one of its cards can be removed independently.
  // Separate them before collecting a subtree if only one is still needed.
  separateParkedComponents() {
    const selector = `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
    for (const el of [...this.parked.values()]) {
      if (el.parentElement || !el.firstElementChild) continue;
      for (const child of DOM.all(el, selector)) {
        const root = child.getRootNode();
        if (!(root instanceof Element) || this.has(root) === this.has(child))
          continue;
        // a locked element keeps a removed component until it unlocks
        const lock = child.parentElement!.closest(`[${PHX_REF_LOCK}]`);
        if (this.has(child) || !lock || !DOM.isLocked(lock)) {
          child.remove();
          this.setParked(child);
        }
      }
    }
  }

  private findParkedDescendant(key: string): Element | null {
    if (!this.parkedIndex) {
      this.parkedIndex = new Map();
      for (const root of this.parked.values()) {
        if (!root.firstElementChild) continue;
        for (const child of DOM.all(root, `[id], [${PHX_MAGIC_ID}]`)) {
          if (!this.ownsDetachedOrLive(child)) continue;
          const k = this.keyOf(child);
          if (k && !this.parkedIndex.has(k)) this.parkedIndex.set(k, child);
        }
      }
    }
    const found = this.parkedIndex.get(key) || null;
    if (found && !found.isConnected) return found;
    if (found) this.parkedIndex.delete(key);
    return null;
  }

  private findLiveByMagicId(key: string): Element | null {
    if (!this.liveMagicIndex) {
      this.liveMagicIndex = new Map();
      const indexRoot = (root: Element) => {
        if (root.hasAttribute(PHX_MAGIC_ID)) {
          const k = root.getAttribute(PHX_MAGIC_ID)!;
          if (!this.liveMagicIndex!.has(k)) this.liveMagicIndex!.set(k, root);
        }
        if (root.firstElementChild) {
          for (const child of DOM.all(root, `[${PHX_MAGIC_ID}]`)) {
            const k = child.getAttribute(PHX_MAGIC_ID)!;
            if (
              !this.liveMagicIndex!.has(k) &&
              (!child.isConnected || this.view.ownsElement(child))
            ) {
              this.liveMagicIndex!.set(k, child);
            }
          }
        }
      };
      indexRoot(this.view.el);
      for (const wrapper of this.view.allPortalWrappers()) {
        indexRoot(wrapper);
      }
    }
    return this.liveMagicIndex.get(key) || null;
  }

  /** Returns the existing element that belongs to an added element. */
  private findExisting(el: Element): Element | null {
    const key = this.keyOf(el);
    if (key === null) return null;
    const magic = el.getAttribute(PHX_MAGIC_ID);
    const altKey = magic && magic !== key ? magic : null;
    const hasClientId = (candidate: Element | null) =>
      candidate && DOM.private(candidate, "clientsideIdAttribute")
        ? candidate
        : null;
    // It can still be parked or in another part of the page (e.g. a locked element).
    let matchedParkedKey: string | null = null;
    let existing: Element | null = this.parked.get(key) || null;
    if (existing) {
      matchedParkedKey = key;
    } else if (altKey) {
      existing = hasClientId(this.parked.get(altKey) || null);
      if (existing) matchedParkedKey = altKey;
    }
    let fromIndexKey: string | null = null;
    if (!existing && this.parked.size > 0) {
      existing = this.findParkedDescendant(key);
      if (existing) {
        fromIndexKey = key;
      } else if (altKey) {
        existing = hasClientId(this.findParkedDescendant(altKey));
        if (existing) fromIndexKey = altKey;
      }
    }
    if (!existing) {
      const useMagic =
        !el.id || !!DOM.private(this.onPage(el) ?? el, "clientsideIdAttribute");
      existing = useMagic
        ? this.findLiveByMagicId(key)
        : document.getElementById(el.id) ||
          (altKey ? hasClientId(this.findLiveByMagicId(altKey)) : null);
    }
    if (
      !existing ||
      existing.localName !== el.localName ||
      DOM.isFading(existing, this.view.id) ||
      !this.ownsDetachedOrLive(existing)
    ) {
      return null;
    }
    if (matchedParkedKey) {
      this.deleteParked(matchedParkedKey);
    } else if (fromIndexKey) {
      this.parkedIndex?.delete(fromIndexKey);
    }
    return existing;
  }

  private findLiveComponent(cid: string): Element | null {
    if (!this.liveComponentIndex) {
      this.liveComponentIndex = new Map();
      const selector = `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
      const indexRoot = (root: Element) => {
        if (root.matches(selector) && !DOM.isFading(root, this.view.id)) {
          const k = root.getAttribute(PHX_COMPONENT)!;
          if (!this.liveComponentIndex!.has(k)) {
            this.liveComponentIndex!.set(k, root);
          }
        }
        if (root.firstElementChild) {
          for (const child of DOM.all(root, selector)) {
            if (DOM.isFading(child, this.view.id)) continue;
            const k = child.getAttribute(PHX_COMPONENT)!;
            if (!this.liveComponentIndex!.has(k)) {
              this.liveComponentIndex!.set(k, child);
            }
          }
        }
      };
      indexRoot(this.view.el);
      for (const wrapper of this.view.allPortalWrappers()) {
        indexRoot(wrapper);
      }
    }
    return this.liveComponentIndex.get(cid) || null;
  }

  /**
   * Finds a live page element with the same identity as `node` (by `id`,
   * `PHX_MAGIC_ID`, or view-owned `PHX_COMPONENT`) that switched HTML tags.
   */
  findLiveStale(node: Element): Element | null {
    const magic = node.getAttribute(PHX_MAGIC_ID);
    let stale: Element | null = null;
    if (node.id) {
      stale = document.getElementById(node.id);
      if (!stale && magic) {
        const byMagic = this.findLiveByMagicId(magic);
        if (byMagic && DOM.private(byMagic, "clientsideIdAttribute")) {
          stale = byMagic;
        }
      }
    } else if (magic) {
      stale = this.findLiveByMagicId(magic);
    }
    if (!stale) {
      const cid = node.getAttribute(PHX_COMPONENT);
      if (cid && node.getAttribute(PHX_VIEW_REF) === this.view.id) {
        stale = this.findLiveComponent(cid);
      }
    }
    return stale;
  }

  // In the copy, the content of a portal stays in its template.
  private copyPortals() {
    this.all(`[${PHX_TELEPORTED_REF}]`).forEach((el) => el.remove());
    this.copyPortalsIn(this.el);
  }

  private clonePortalSubtree(
    doc: Document,
    onPage: Node,
    portalRoot: Element,
  ): Node {
    if (
      onPage instanceof Element &&
      onPage !== portalRoot &&
      (DOM.isPhxChild(onPage) || DOM.isPhxSticky(onPage))
    ) {
      const copy = doc.importNode(onPage, false);
      this.link(copy, onPage);
      DOM.copyIgnoredCIDs(copy, onPage);
      return copy;
    }
    if (onPage instanceof HTMLTemplateElement) {
      const copy = doc.importNode(onPage, true);
      this.link(copy, onPage);
      DOM.copyIgnoredCIDs(copy, onPage);
      return copy;
    }
    const copy = doc.importNode(onPage, false);
    this.link(copy, onPage);
    if (onPage instanceof Element) {
      DOM.copyIgnoredCIDs(copy as Element, onPage);
    }
    onPage.childNodes.forEach((child) => {
      // Never pull nested teleported portals into an outer portal's template
      // copy; each portal template clones and links its own live wrapper.
      if (child instanceof Element && child.hasAttribute(PHX_TELEPORTED_REF)) {
        return;
      }
      copy.appendChild(this.clonePortalSubtree(doc, child, portalRoot));
    });
    return copy;
  }

  private copyPortalsIn(root: Element | DocumentFragment) {
    DOM.all(root, "template").forEach((template) => {
      if (!DOM.isPortalTemplate(template)) return;
      const id = template.content.firstElementChild?.id;
      const teleported =
        (id ? document.getElementById(id) : null) ||
        (id ? this.view.getPortalEntry(id)?.wrapper : null) ||
        (template.id
          ? this.view.getPortalEntryByTemplate(template.id)?.wrapper
          : null);
      if (teleported?.hasAttribute(PHX_TELEPORTED_REF)) {
        const copy = this.clonePortalSubtree(
          this.el.ownerDocument,
          teleported,
          teleported,
        ) as Element;
        this.dropFading(teleported);
        copy.removeAttribute(PHX_TELEPORTED_REF);
        copy.removeAttribute(PHX_TELEPORTED_SRC);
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
