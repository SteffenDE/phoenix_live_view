import morphdom from "morphdom";
import {
  PHX_PORTAL,
  PHX_STREAM,
  PHX_STREAM_REF,
  PHX_TELEPORTED_REF,
  PHX_TELEPORTED_SRC,
} from "./constants";
import DOM from "./dom";
import DOMPatch from "./dom_patch";
import type View from "./view";
import type ViewClone from "./view_clone";

export type ClonePatchCallbacks = {
  onBeforeElUpdated: (fromEl: Element, toEl: Element) => boolean | Element;
  onElUpdated: (el: Element) => void;
  onNodeAdded: (node: Node) => void;
  onBeforeNodeDiscarded: (node: Node) => boolean;
  onNodeDiscarded: (node: Node) => void;
};

// morphdom handles the properties of these elements; `<select>` is reconciled
// via `patchChildren` + `syncSelect` so streamed/parked `<option>`s stay linked.
const FORM_FIELDS = ["input", "textarea"];

// Like morphdom, which keeps the namespace of attributes such as xlink:href.
const syncAttributes = (el: Element, target: Element) => {
  for (const { namespaceURI, name, localName, value } of target.attributes) {
    if (el.getAttributeNS(namespaceURI, localName) === value) continue;
    // HTML attributes such as x-bind:class have a colon but no namespace.
    if (namespaceURI) el.setAttributeNS(namespaceURI, name, value);
    else el.setAttribute(name, value);
  }
  for (const { namespaceURI, localName } of Array.from(el.attributes)) {
    if (!target.hasAttributeNS(namespaceURI, localName))
      el.removeAttributeNS(namespaceURI, localName);
  }
};

/**
 * Applies the changes in the copy of a view to the page. Elements in the copy are linked to
 * their elements on the page, so nothing has to be matched again.
 */
export default class ClonePatch {
  // Changed nodes and everything around them
  private changes = new Set<Node>();
  // What an element on the page should look like. Callbacks can change it.
  private targets = new Map<Node, Node>();
  // The nodes of the copy that the children of a target were made from
  private sources = new Map<Node, Node>();
  private withChildren = new Set<Node>();
  private added: Node[] = [];
  private returning: [node: Node, onPage: Node][] = [];
  private unused: [node: ChildNode, parent: Node][] = [];
  private portals: [template: HTMLTemplateElement, onPage: Element][] = [];
  private reattachedPortals: Element[] = [];

  constructor(
    private view: View,
    private clone: ViewClone,
    private callbacks: ClonePatchCallbacks,
    private hasUpdateCallback: boolean,
  ) {}

  perform() {
    const { clone, view } = this;
    clone.startPatch();
    this.collectChanges();
    if (clone.visited.delete(clone.el)) {
      this.patchChildren(clone.el, view.el, clone.el);
    } else {
      this.patchInside(clone.el);
    }
    this.notifyAdded();
    let pass = 0;
    let progressed = true;
    while (this.portals.length > 0 && progressed && pass < 8) {
      progressed = false;
      pass++;
      const current = this.portals.splice(0);
      const deferred: [template: HTMLTemplateElement, onPage: Element][] = [];
      for (const [template, onPage] of current) {
        if (this.patchPortal(template, onPage)) {
          progressed = true;
          this.notifyAdded();
        } else {
          deferred.push([template, onPage]);
        }
      }
      if (deferred.length > 0) {
        this.portals.unshift(...deferred);
      }
    }
    // Any portal still waiting after sibling portals settle has a target
    // behind an active lock; keep its template visited for unlock.
    for (const [template] of this.portals) {
      this.clone.markVisited(template);
    }
    // Other places had the chance to take elements out of removed ones.
    this.unused.forEach(([node, parent]) => {
      if (node.parentNode === parent) this.discard(node);
    });
    if (this.reattachedPortals.length > 0) {
      const reattached = this.reattachedPortals.filter((el) => el.isConnected);
      this.reattachedPortals = [];
      if (reattached.length > 0) this.view.onPortalsReattached(reattached);
    }
  }

  private collectChanges() {
    const templates = new Map<Node, Node>();
    this.clone.all("template").forEach((el) => {
      if (DOM.isPortalTemplate(el)) templates.set(el.content, el);
    });
    this.clone.visited.forEach((visited) => {
      let node: Node | null | undefined = visited;
      while (node && !this.changes.has(node)) {
        this.changes.add(node);
        node = node.parentNode || templates.get(node);
      }
    });
  }

  /** Updates a node on the page unless it is locked. The change waits in this case. */
  private patch(node: Node, onPage: Node) {
    if (!(node instanceof Element)) {
      if (onPage.nodeValue !== node.nodeValue)
        onPage.nodeValue = node.nodeValue;
      return;
    }
    const el = onPage as Element;
    if (!this.changes.has(node) || DOM.isLocked(el)) return;
    const isVisited = this.clone.visited.delete(node);

    if (DOM.isPortalTemplate(node)) {
      this.portals.push([node, el]);
    } else if (FORM_FIELDS.includes(node.localName)) {
      this.patchField(node, el);
    } else if (!isVisited) {
      this.patchInside(node);
      if (node.localName === "select") {
        this.syncSelect(el as HTMLSelectElement);
      }
    } else {
      const wasIgnored = DOM.isIgnored(el, this.view.binding("update"));
      const target = this.targetOf(
        node,
        node.localName === "select" || !!this.view.getHook(el),
      );
      if (this.callbacks.onBeforeElUpdated(el, target) !== false) {
        if (node instanceof HTMLTemplateElement) {
          DOM.copyIgnoredCIDs(el, node);
        }
        syncAttributes(el, target);
        this.callbacks.onElUpdated(el);
        this.patchChildren(node, el, target);
        if (node.localName === "select") {
          this.syncSelect(el as HTMLSelectElement);
        }
      } else if (wasIgnored || DOM.isIgnored(el, this.view.binding("update"))) {
        DOM.copyIgnoredCIDs(el, node);
        this.patchInside(node);
      }
    }
  }

  private patchField(node: Element, el: Element) {
    const target = this.targetOf(node, true);
    morphdom(el, target, this.callbacks as Parameters<typeof morphdom>[2]);
  }

  private syncSelect(select: HTMLSelectElement) {
    const multiple = select.hasAttribute("multiple");
    let selectedIndex = -1;
    let i = 0;
    for (const opt of Array.from(select.options)) {
      const locked = DOM.isLocked(opt);
      const hasSelected = opt.hasAttribute("selected");
      if (multiple) {
        if (!locked) opt.selected = hasSelected;
      } else if (
        selectedIndex === -1 &&
        (locked ? opt.selected : hasSelected)
      ) {
        selectedIndex = i;
      }
      i++;
    }
    if (!multiple) {
      select.selectedIndex = selectedIndex;
    }
  }

  // Nothing was added, moved or removed here.
  private patchInside(node: Element) {
    node.childNodes.forEach((child) => {
      const onPage = this.changes.has(child) && this.clone.onPage(child);
      if (onPage) this.patch(child, onPage);
    });
  }

  private patchChildren(node: Element, onPage: Element, target: Element) {
    const children = this.placeChildren(node, target);
    const isStream = DOM.isPhxUpdate(onPage, this.view.binding("update"), [
      PHX_STREAM,
    ]);
    for (const child of children) {
      if (!(child instanceof Element)) continue;
      if (child.getAttribute(PHX_TELEPORTED_REF) === this.view.id) {
        child.removeAttribute(PHX_TELEPORTED_REF);
        child.removeAttribute(PHX_TELEPORTED_SRC);
        if (child.id) this.view.dropPortalElementId(child.id);
      }
      if (!isStream && child.hasAttribute(PHX_STREAM_REF)) {
        const source = this.clone.inCopy(child);
        if (
          !(source instanceof Element) ||
          !source.hasAttribute(PHX_STREAM_REF)
        ) {
          child.removeAttribute(PHX_STREAM_REF);
          DOM.deleteSticky(child, PHX_STREAM_REF);
        }
      }
    }
    if (isStream) return this.patchStream(onPage, children);
    const isUsed = new Set<Node>(children);
    const nextUsed = (node: Node | null) => {
      while (node && !isUsed.has(node)) node = node.nextSibling;
      return node;
    };
    let next = nextUsed(onPage.firstChild);
    for (const child of children) {
      if (child === next || child === nextUsed(next && next.nextSibling)) {
        // in the second case, the element before it moves to a later position
        next = nextUsed(child.nextSibling);
      } else {
        // The new parent may still be inside its former parent.
        if (child.contains(onPage)) onPage.remove();
        onPage.insertBefore(child, next);
      }
    }
    onPage.childNodes.forEach((child) => {
      if (!isUsed.has(child)) this.unused.push([child, onPage]);
    });
  }

  // Like a regular patch, only place the items that the server inserted or moved, and only
  // remove what it deleted. Client code can reorder the other items and add elements.
  private patchStream(onPage: Element, children: Node[]) {
    const isUsed = new Set(children);
    // Anchor appends before trailing non-stream children only (e.g. an
    // empty-state row after all stream items), matching `applyStream` so
    // client-inserted nodes between stream rows do not pull appends ahead.
    let firstTrailingOther: Node | null | undefined = undefined;
    const getFirstOther = () => {
      if (firstTrailingOther === undefined) {
        firstTrailingOther = null;
        for (
          let c = onPage.lastElementChild;
          c && !c.hasAttribute(PHX_STREAM_REF);
          c = c.previousElementSibling
        ) {
          firstTrailingOther = c;
        }
      }
      return firstTrailingOther;
    };

    let next: Node | null = null;
    let frag: DocumentFragment | null = null;
    let fragAnchor: Node | null = null;
    let fragIsItem: boolean | null = null;
    const flushFrag = () => {
      if (!frag) return;
      const firstInserted = frag.firstChild;
      onPage.insertBefore(frag, fragAnchor);
      if (firstInserted) next = firstInserted;
      frag = null;
      fragAnchor = null;
      fragIsItem = null;
    };

    for (let i = children.length - 1; i >= 0; i--) {
      const child = children[i];
      const source = this.clone.inCopy(child)!;
      const isMoved = this.clone.moved.delete(source);
      // Sync stream ownership even when `PHX_SKIP` skipped `onBeforeElUpdated`
      // on an unchanged component moved between two streams.
      if (child instanceof Element && source instanceof Element) {
        const ref = source.getAttribute(PHX_STREAM_REF);
        if (ref !== null && child.getAttribute(PHX_STREAM_REF) !== ref) {
          DOM.putSticky(child, PHX_STREAM_REF, (el) =>
            el.setAttribute(PHX_STREAM_REF, ref),
          );
        }
      }
      if (!child.parentNode) {
        // Batch consecutive newly created stream items into a single
        // DocumentFragment insertion (avoids O(N) individual layout hits
        // when unlocking thousands of deferred inserts). Flush when switching
        // between stream items and non-stream children so anchors stay exact.
        const isItem = !!(child as Element).hasAttribute?.(PHX_STREAM_REF);
        if (frag && fragIsItem !== isItem) {
          flushFrag();
        }
        if (!frag) {
          frag = onPage.ownerDocument.createDocumentFragment();
          fragAnchor = next || (isItem ? getFirstOther() : null);
          fragIsItem = isItem;
        }
        frag.insertBefore(child, frag.firstChild);
        continue;
      }
      flushFrag();
      if (child.parentNode !== onPage || isMoved) {
        if (child.contains(onPage)) onPage.remove();
        const isItem = (child as Element).hasAttribute?.(PHX_STREAM_REF);
        // items are before trailing non-stream children
        const anchor = next || (isItem ? getFirstOther() : null);
        // Skip outgoing/fading siblings (not in `isUsed`) so reset/reposition
        // does not shift surviving rows behind rows about to fade out.
        let nextSibling = child.nextSibling;
        while (nextSibling && !isUsed.has(nextSibling)) {
          nextSibling = nextSibling.nextSibling;
        }
        if (child.parentNode !== onPage || nextSibling !== anchor) {
          DOM.moveOrInsertBefore(onPage, child, anchor);
        }
      }
      next = child;
    }
    flushFrag();
    onPage.childNodes.forEach((child) => {
      if (!isUsed.has(child) && this.clone.inCopy(child))
        this.unused.push([child, onPage]);
    });
  }

  // A callback can add or remove children of a target that has them.
  private placeChildren(node: Element, target: Element): Node[] {
    if (!this.withChildren.has(target))
      return Array.from(node.childNodes, (child) => this.place(child));
    return Array.from(target.childNodes, (child) => {
      const source = this.sources.get(child);
      if (source) {
        const placed = this.place(source);
        if (
          source.nodeType === Node.TEXT_NODE &&
          child.nodeValue !== source.nodeValue &&
          placed.nodeValue !== child.nodeValue
        ) {
          placed.nodeValue = child.nodeValue;
        }
        return placed;
      }
      this.pushAddedTree(child);
      return child;
    });
  }

  private pushAddedTree(node: Node) {
    this.added.push(node);
    node.childNodes.forEach((child) => this.pushAddedTree(child));
  }

  /** Returns the up-to-date node for the page. */
  private place(node: Node): Node {
    let existing = this.clone.onPage(node);
    // Do not reuse a live element that is already fading out from an earlier diff.
    if (existing instanceof Element && DOM.isFading(existing, this.view.id)) {
      existing = undefined;
    }
    existing = existing || this.clone.adopt(node) || undefined;
    if (existing) {
      // only adopted elements were visited just now
      if (this.clone.visited.has(node)) this.changes.add(node);
      // A component parked behind a lock may still be detached. Its hooks
      // should see it in the document once the destination has been placed.
      if (existing.isConnected) this.patch(node, existing);
      else this.returning.push([node, existing]);
      return existing;
    }
    return node instanceof Element
      ? this.create(node)
      : this.add(node, node.cloneNode());
  }

  private create(node: Element): Element {
    // If an element with the same identity (ID, magic ID, or component CID)
    // switched HTML tags while leaving a locked ancestor, retire the obsolete
    // live placement before publishing the new element so the document never
    // exposes duplicate IDs or duplicate `[data-phx-component]` placements.
    const stale = this.clone.findLiveStale(node);
    if (
      stale &&
      stale.localName !== node.localName &&
      !stale.hasAttribute(PHX_TELEPORTED_REF) &&
      this.view.ownsElement(stale) &&
      !DOM.isFading(stale, this.view.id)
    ) {
      const origin = this.clone.inCopy(stale);
      if (!origin || !this.clone.isAttached(origin)) {
        DOMPatch.rescuePortals(stale, this.view.liveSocket, this.view);
        this.clone.parkDescendants(stale);
        // Detach any remaining descendants whose copy origin is still
        // attached (e.g. unkeyed children moved by morphdom's moveChildren)
        // so notifyDiscarded only runs on genuinely discarded nodes.
        if (stale.firstChild) {
          const detachAttached = (parent: Node) => {
            let child = parent.firstChild;
            while (child) {
              const next = child.nextSibling;
              const childOrigin = this.clone.inCopy(child);
              if (childOrigin && this.clone.isAttached(childOrigin)) {
                child.parentNode?.removeChild(child);
              } else if (child.firstChild) {
                detachAttached(child);
              }
              child = next;
            }
          };
          detachAttached(stale);
        }
        stale.remove();
        this.notifyDiscarded(stale);
      }
    }
    const el = this.targetOf(node, false);
    this.clone.visited.delete(node);
    this.add(node, el);
    DOM.maintainPrivateHooks(
      el,
      el,
      this.view.binding("viewport-top"),
      this.view.binding("viewport-bottom"),
    );
    DOM.copyIgnoredCIDs(el, node);
    if (DOM.isPortalTemplate(node)) {
      this.portals.push([node, el]);
    } else if (node instanceof HTMLTemplateElement) {
      (el as HTMLTemplateElement).content.replaceChildren(
        node.content.cloneNode(true),
      );
    }
    el.replaceChildren(...this.placeChildren(node, el));
    return el;
  }

  private add(node: Node, onPage: Node): Node {
    this.clone.link(node, onPage);
    this.added.push(onPage);
    return onPage;
  }

  private notifyAdded() {
    // A returning component can itself contain other returning components.
    for (const [node, el] of this.returning) this.patch(node, el);
    this.returning = [];
    const added = this.added;
    this.added = [];
    added.forEach((node) => this.callbacks.onNodeAdded(node));
  }

  private discard(node: ChildNode) {
    if (this.callbacks.onBeforeNodeDiscarded(node) === false) return;
    node.remove();
    this.notifyDiscarded(node);
  }

  private notifyDiscarded(node: Node) {
    this.callbacks.onNodeDiscarded(node);
    node.childNodes.forEach((child) => this.notifyDiscarded(child));
  }

  private patchPortal(template: HTMLTemplateElement, onPage: Element): boolean {
    syncAttributes(onPage, template);
    (onPage as HTMLTemplateElement).content.replaceChildren(
      template.content.cloneNode(true),
    );
    const content = template.content.firstElementChild;
    const selector = template.getAttribute(PHX_PORTAL)!;
    const container = document.querySelector(selector);
    if (!content?.id) {
      throw new Error(
        "phx-portal template must have a single root element with ID!",
      );
    }
    const entry = this.view.getPortalEntry(content.id);
    if (!container) {
      const targetDeferredInCopy = this.clone.all(selector).length > 0;
      if (targetDeferredInCopy) {
        // The portal's target container exists in the server's latest tree
        // behind an active lock or in a sibling portal not yet mounted.
        if (!entry) return false;
        this.clone.markVisited(template);
      } else if (!(entry && entry.target === selector)) {
        throw new Error(
          "portal target with selector " + selector + " not found",
        );
      }
    }
    const prevForTemplate = template.id
      ? this.view.getPortalEntryByTemplate(template.id)
      : undefined;
    const previous = document.getElementById(content.id) || entry?.wrapper;
    // targetOf caches this element. A form field or hooked portal root needs
    // its children so morphdom/beforeUpdate sees the incoming subtree.
    const target = this.targetOf(
      content,
      FORM_FIELDS.includes(content.localName) ||
        content.localName === "select" ||
        !!(previous && this.view.getHook(previous)),
    );
    target.setAttribute(PHX_TELEPORTED_REF, this.view.id);
    target.setAttribute(PHX_TELEPORTED_SRC, template.id);
    const el = this.place(content) as Element;
    // A changed wrapper tag or changed root ID leaves the old wrapper outside
    // the patched tree. Park any surviving descendants (e.g. components moving
    // to a locked destination) before discarding the replaced wrapper.
    const replaced =
      previous &&
      previous !== el &&
      previous.getAttribute(PHX_TELEPORTED_SRC) === template.id
        ? previous
        : prevForTemplate && prevForTemplate.wrapper !== el
          ? prevForTemplate.wrapper
          : null;
    if (replaced) {
      if (replaced.id && replaced.id !== el.id) {
        this.view.dropPortalElementId(replaced.id);
      }
      DOMPatch.rescuePortals(replaced, this.view.liveSocket, this.view);
      this.clone.parkDescendants(replaced);
      if (
        replaced.isConnected &&
        (!container || container.contains(replaced))
      ) {
        replaced.replaceWith(el);
      } else {
        replaced.remove();
      }
      this.notifyDiscarded(replaced);
    }
    if (container && !container.contains(el)) {
      const wasDetached = !el.isConnected;
      container.appendChild(el);
      if (wasDetached) {
        this.reattachedPortals.push(el);
      }
    }
    this.view.pushPortalElement(el, selector, template.id);
    return true;
  }

  // A hook or callback can look at the children, too.
  private targetOf(node: Element, withChildren: boolean): Element {
    const existing = this.targets.get(node) as Element | undefined;
    if (existing && (!withChildren || this.withChildren.has(existing))) {
      return existing;
    }
    const isDeep = withChildren || this.hasUpdateCallback;
    const target = node.cloneNode(isDeep) as Element;
    if (existing) {
      syncAttributes(target, existing);
    }
    const add = (node: Node, target: Node) => {
      this.targets.set(node, target);
      if (!isDeep) return;
      this.withChildren.add(target);
      const children = target.childNodes;
      node.childNodes.forEach((child, i) => {
        this.sources.set(children[i], child);
        add(child, children[i]);
      });
    };
    add(node, target);
    return target;
  }
}
