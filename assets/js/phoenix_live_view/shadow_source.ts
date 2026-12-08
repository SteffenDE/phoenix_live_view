import DOM from "./dom";
import type { PatchSource, PatchUpdate } from "./patch_source";
import type Shadow from "./shadow";

/**
 * Updates the page with parts of the shadow that are not inside of a locked element any
 * more. Locked elements inside of them are not updated and get their own region.
 */
export default class ShadowSource implements PatchSource {
  readonly updates: PatchUpdate[] = [];
  // the shadow contains all items of streams in the correct order
  readonly isPartial = false;

  private parents = new Map<Element, Element | null>();
  // locked elements on the page by their shadow element
  private locked = new Map<Element, Element>();
  // the shadow elements for the copies that are used to update the page
  private origins = new WeakMap<Element, Element>();
  private keys = new Map<Element, string>();

  /**
   * The page must be patched right after this, because elements are already moved to the
   * part of the page that they belong to.
   */
  constructor(
    private shadow: Shadow,
    roots: Element[],
  ) {
    roots.forEach((root) => {
      shadow.walk(root, (shadowEl, parent) => {
        this.parents.set(shadowEl, parent);
        const el = this.findPageElement(shadowEl);
        if (!el || !shadow.isLocked(el)) return true;
        this.locked.set(shadowEl, el);
        return false;
      });
    });
    this.markMissing();
    this.collectUpdates();
    this.splitRegions();
  }

  // ## PatchSource

  key(node: Element) {
    const shadowEl = this.origins.get(node) || this.shadow.originalLink(node);
    if (!shadowEl) return null;
    let key = this.keys.get(shadowEl);
    if (!key) {
      key = `shadow-${this.keys.size}`;
      this.keys.set(shadowEl, key);
    }
    return key;
  }

  needsUpdate(toEl: Element) {
    return this.isOutdated(this.origins.get(toEl)!);
  }

  copy(el: Element) {
    return this.copyShadow(this.origins.get(el)!) as Element;
  }

  elementReplaced(el: Element, sourceEl: Element) {
    this.origins.set(el, this.origins.get(sourceEl)!);
  }

  scriptNonce(script: HTMLScriptElement) {
    return script.nonce || script.getAttribute("nonce");
  }

  // private

  private findPageElement(shadowEl: Element): Element | undefined {
    const el = this.shadow.pageElement(shadowEl);
    if (el || !shadowEl.id) return el;
    // The server can remove an element and add it back, while a locked element still
    // contains the old version. Both must be treated as the same element.
    const oldEl = this.shadow.findOldVersion(shadowEl.id);
    if (oldEl) {
      this.shadow.link(oldEl, shadowEl);
      this.shadow.markRendered(shadowEl);
    }
    return oldEl;
  }

  // An element that is not at its place on the page is added by its parent.
  private markMissing() {
    this.parents.forEach((parent, shadowEl) => {
      const el = this.shadow.pageElement(shadowEl);
      if (!el) this.shadow.markRendered(shadowEl);
      if (!parent) return;
      const isMissing =
        !el ||
        // the content of a portal is somewhere else on the page
        (!DOM.isPortalTemplate(parent) &&
          el.parentElement !== this.shadow.pageElement(parent));
      if (isMissing) this.shadow.markRendered(parent);
    });
  }

  private collectUpdates() {
    this.parents.forEach((parent, shadowEl) => {
      // the update of the parent includes its children
      if (!this.isOutdated(shadowEl) || (parent && this.isOutdated(parent))) {
        return;
      }
      const el = this.shadow.pageElement(shadowEl)!;
      this.gatherElements(shadowEl, el);
      this.updates.push({ el, source: this.copyShadow(shadowEl) });
    });
  }

  // morphdom only finds elements inside of the element that is updated. Therefore we first
  // move everything there that exists somewhere else, for example in a locked element.
  private gatherElements(shadowEl: Element, target: Element) {
    this.shadow.walk(shadowEl, (child, parent) => {
      const el = this.shadow.pageElement(child);
      if (parent && DOM.isPortalTemplate(parent)) {
        // the content of a portal is updated separately
        if (el) this.gatherElements(child, el);
        return false;
      }
      if (el && !target.contains(el)) this.shadow.place(el, target);
      return this.isOutdated(child);
    });
  }

  private splitRegions() {
    this.locked.forEach((el, shadowEl) => {
      shadowEl.remove();
      this.shadow.regions.set(el, shadowEl);
    });
  }

  private copyShadow(node: Node): Node {
    if (!(node instanceof Element)) return node.cloneNode(true);

    if (!this.isOutdated(node)) {
      // only used to find the element on the page, which is not updated
      const copy = this.shadow.pageElement(node)!.cloneNode(false) as Element;
      this.origins.set(copy, node);
      return copy;
    }

    const isPortal = DOM.isPortalTemplate(node);
    const copyAll =
      !isPortal && (node.tagName === "TEMPLATE" || this.shadow.isLeaf(node));
    const copy = node.cloneNode(copyAll) as Element;
    this.origins.set(copy, node);
    if (!copyAll) {
      const from = isPortal ? node.content : node;
      const to = isPortal ? (copy as HTMLTemplateElement).content : copy;
      from.childNodes.forEach((child) =>
        to.appendChild(this.copyShadow(child)),
      );
    }
    DOM.restoreStreamRef(copy);
    return copy;
  }

  private isOutdated(shadowEl: Element): boolean {
    return this.shadow.wasRendered(shadowEl) && !this.locked.has(shadowEl);
  }
}
