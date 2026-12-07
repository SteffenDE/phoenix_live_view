import { PHX_REF_LOCK, PHX_TELEPORTED_SRC } from "./constants";
import DOM from "./dom";
import type { PatchSource, PatchUpdate } from "./patch_source";
import Shadow from "./shadow";

/**
 * Updates the page from the shadow once, except for locked elements.
 *
 * The steps in `prepare` are the same as in the model in assets/test/locks/Locks.lean.
 */
export default class ShadowSource implements PatchSource {
  readonly updates: PatchUpdate[] = [];
  // the shadow contains all items of streams in the correct order
  readonly isPartial = false;
  /** Elements that were parked, but are not needed any more. */
  discarded: Element[] = [];

  // elements on the page by their shadow element, including parked ones
  private pageEls: Map<Element, Element>;
  private parents: Map<Element, Element | null>;
  // the part of `pageEls` that is locked
  private locked = new Map<Element, Element>();
  // shadow elements that are not inside of a locked element
  private outside = new Set<Element>();

  /** Released elements are treated as if they were not locked. */
  constructor(
    private shadow: Shadow,
    private released: Set<Element>,
  ) {
    this.pageEls = shadow.pageElements();
    this.parents = shadow.parents();
  }

  get isLocked(): boolean {
    return this.locked.size > 0;
  }

  /**
   * Finds out what to update. The page must be patched right after this, because elements
   * are already moved to the part of the page that they belong to.
   */
  prepare() {
    this.matchReAddedElements();
    this.findLocked();
    this.findOutside();
    this.parkHidden();
    this.markMissing();
    this.collectUpdates();
  }

  /** Must be called after the page was patched. */
  finish() {
    const { dirty } = this.shadow;
    // content of locked elements is still outdated
    this.outside.forEach((el) => !this.locked.has(el) && dirty.delete(el));
    dirty.forEach((el) => !this.parents.has(el) && dirty.delete(el));
  }

  // ## PatchSource

  key(el: Element) {
    return this.shadow.key(el);
  }

  needsUpdate(toEl: Element) {
    return this.isOutdated(this.shadow.linkOf(toEl)!);
  }

  copy(el: Element) {
    return this.copyShadow(this.shadow.linkOf(el)!) as Element;
  }

  elementReplaced(el: Element, sourceEl: Element) {
    const shadowEl = this.shadow.linkOf(sourceEl);
    if (shadowEl) this.shadow.link(el, shadowEl);
  }

  scriptNonce(script: HTMLScriptElement) {
    return script.nonce || script.getAttribute("nonce");
  }

  // ## Steps

  // The server can remove an element and add it back, while a locked element still contains
  // the old version. Both have the same ID, so they must be treated as the same element.
  private matchReAddedElements() {
    const { shadow, pageEls, parents } = this;
    const removed = new Map<string, Element>();
    pageEls.forEach((el, shadowEl) => {
      if (el.id && !parents.has(shadowEl)) removed.set(el.id, el);
    });
    if (removed.size === 0) return;
    parents.forEach((_parent, shadowEl) => {
      const el = removed.get(shadowEl.id);
      if (!el || pageEls.has(shadowEl)) return;
      pageEls.delete(shadow.linkOf(el)!);
      pageEls.set(shadowEl, el);
      shadow.link(el, shadowEl);
      shadow.markRendered(shadowEl);
    });
  }

  private findLocked() {
    this.pageEls.forEach((el, shadowEl) => {
      if (
        !Shadow.isLocked(el) ||
        shadowEl === this.shadow.root ||
        this.released.has(el)
      ) {
        return;
      }
      if (this.parents.has(shadowEl)) {
        this.locked.set(shadowEl, el);
      } else {
        Shadow.endLock(el);
      }
    });
  }

  private findOutside() {
    this.shadow.walk(this.shadow.root, (el) => {
      this.outside.add(el);
      return !this.locked.has(el);
    });
  }

  private parkHidden() {
    const { shadow } = this;
    const hidden = Array.from(this.locked.values()).filter((el) =>
      this.isHidden(el),
    );
    const previous = shadow.parked;
    shadow.parked = new Set(hidden);
    hidden.forEach((el) => el.remove());
    this.discarded = Array.from(previous).filter(
      (el) => !shadow.parked.has(el),
    );
  }

  // A locked element is hidden if it is inside of another locked element in the shadow, but
  // not on the page. If its parent is hidden and locked, too, it stays there.
  private isHidden(el: Element): boolean {
    if (this.isOutside(el)) return false;
    for (let parent = pageParent(el); parent; parent = pageParent(parent)) {
      if (this.isLockedOnPage(parent)) return false;
      if (this.isOutside(parent)) return true;
    }
    return true;
  }

  // An element that is not on the page is added by its parent.
  private markMissing() {
    this.outside.forEach((el) => {
      if (this.pageEls.has(el)) return;
      const parent = this.parents.get(el);
      this.shadow.markRendered(el);
      if (parent) this.shadow.markRendered(parent);
    });
  }

  private collectUpdates() {
    this.outside.forEach((shadowEl) => {
      const parent = this.parents.get(shadowEl);
      // the update of the parent includes its children
      if (!this.isOutdated(shadowEl) || (parent && this.isOutdated(parent))) {
        return;
      }
      const el = this.pageEls.get(shadowEl)!;
      this.gatherElements(shadowEl, el);
      this.updates.push({ el, source: this.copyShadow(shadowEl) });
    });
    // the others were moved back to the page
    this.discarded = this.discarded.filter((el) => !el.isConnected);
  }

  // morphdom only finds elements inside of the element that is updated. Therefore we first
  // move everything there that exists somewhere else, for example in a locked element.
  private gatherElements(shadowEl: Element, target: Element) {
    this.shadow.walk(shadowEl, (child) => {
      const el = this.pageEls.get(child);
      const parent = this.parents.get(child);
      if (child !== shadowEl && parent && DOM.isPortalTemplate(parent)) {
        // the content of a portal is updated separately
        if (el) this.gatherElements(child, el);
        return false;
      }
      if (el && !target.contains(el)) DOM.moveBefore(target, el, null);
      return !this.locked.has(child);
    });
  }

  private copyShadow(node: Node): Node {
    if (!(node instanceof Element)) return node.cloneNode(true);

    const lockedEl = this.locked.get(node);
    if (lockedEl) {
      // only used to find the locked element, which is not updated
      const copy = lockedEl.cloneNode(false) as Element;
      this.shadow.link(copy, node);
      return copy;
    }

    const isPortal = DOM.isPortalTemplate(node);
    const copyAll =
      !isPortal && (node.tagName === "TEMPLATE" || this.shadow.isLeaf(node));
    const copy = node.cloneNode(copyAll) as Element;
    this.shadow.link(copy, node);
    if (!copyAll) {
      const from = isPortal ? node.content : node;
      const to = isPortal ? (copy as HTMLTemplateElement).content : copy;
      from.childNodes.forEach((child) => to.append(this.copyShadow(child)));
    }
    DOM.restoreStreamRef(copy);
    return copy;
  }

  // ## Helpers

  private isOutdated(shadowEl: Element): boolean {
    return this.shadow.dirty.has(shadowEl) && !this.locked.has(shadowEl);
  }

  private isOutside(el: Element): boolean {
    const shadowEl = this.shadow.linkOf(el);
    return !!shadowEl && this.outside.has(shadowEl);
  }

  private isLockedOnPage(el: Element): boolean {
    return (
      el.hasAttribute(PHX_REF_LOCK) &&
      this.locked.get(this.shadow.linkOf(el)!) === el
    );
  }
}

// The content of a portal belongs to its template.
const pageParent = (el: Element): Element | null => {
  const templateId = el.getAttribute(PHX_TELEPORTED_SRC);
  return templateId ? document.getElementById(templateId) : el.parentElement;
};
