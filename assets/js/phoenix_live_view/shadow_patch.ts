import {
  PHX_COMPONENT,
  PHX_MAGIC_ID,
  PHX_PRUNE,
  PHX_STREAM,
  PHX_STREAM_REF,
  PHX_UPDATE,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";
import DOMPostMorphRestorer from "./dom_post_morph_restorer";
import morphdom from "morphdom";
import {
  type MorphdomOptions,
  htmlKey,
  isKeptByContainer,
  isSkipped,
  mergeChildViewAttrs,
  mergeStickyAttrs,
  rootOptions,
} from "./morph_rules";
import ShadowSource from "./shadow_source";
import StreamPatch from "./stream_patch";
import type Shadow from "./shadow";
import type View from "./view";

type PatchPage = (source: ShadowSource) => void;

/**
 * The part of a patch that affects locked elements. DOMPatch calls it for each element that
 * is locked, or that was inside of a locked element until now.
 *
 * Updating a region has no effect on the page, so there are no hooks, transitions,
 * teleported or focused elements to consider.
 */
export default class ShadowPatch {
  private phxUpdate: string;
  private streams: StreamPatch;
  private restorers: DOMPostMorphRestorer[] = [];
  // elements from the shadow that were added to the page
  private shown: Element[] = [];
  private shadowIndex: Map<string, Element> | null = null;

  constructor(
    private view: View,
    private shadow: Shadow,
    private streamOps: Set<any>,
    private isJoinPatch: boolean,
    // elements that were removed from the page by this patch
    private discarded: Element[],
    private patchPage: PatchPage,
  ) {
    this.phxUpdate = view.binding(PHX_UPDATE);
    this.streams = new StreamPatch(streamOps, {
      all: (selector) => this.withoutRegions(shadow.all(selector)),
      byId: (id) =>
        this.withoutRegions(shadow.all(`[id="${CSS.escape(id)}"]`))[0] || null,
      ownsItem: () => true,
      keepItem: (item) => shadow.removed.add(item),
      discardItem: (item) => {
        if (item.parentElement) shadow.markRendered(item.parentElement);
        item.remove();
        shadow.removed.add(item);
      },
    });
  }

  /** Must be called before the page is updated. */
  start() {
    this.streamOps.forEach(([ref, _inserts, deleteIds, reset]) => {
      if (reset !== undefined) {
        DOM.all(document, `[${PHX_STREAM_REF}="${ref}"]`)
          .filter((item) => this.view.ownsElement(item))
          .forEach((item) => this.addRegionAround(item));
      }
      deleteIds.forEach((id) => {
        const item = document.getElementById(id);
        if (item && this.view.ownsElement(item)) this.addRegionAround(item);
      });
    });
    const containers = `[${this.phxUpdate}=${PHX_STREAM}]`;
    if (this.isJoinPatch) {
      DOM.all(this.view.el, containers)
        .filter((el) => this.view.ownsElement(el))
        .forEach((el) => {
          const lock = this.shadow.outermostLock(el);
          if (lock && !this.shadow.regions.has(lock)) {
            this.addRegion(lock);
          }
        });
    }
    this.streams.start();
    if (this.isJoinPatch) {
      this.streams.clear(this.shadow.all(containers));
    }
  }

  /** Whether an element on the page is not updated immediately. */
  isFrozen(el: Element): boolean {
    const lock = this.shadow.outermostLock(el);
    return lock !== null && lock !== el;
  }

  /** Returns the region element to patch, or null if the component is on the page. */
  findComponentInRegion(component: Element): Element | null {
    if (this.shadow.contains(component)) {
      return component;
    }
    const lock = this.shadow.outermostLock(component);
    if (!lock || lock === component) return null;
    // the streams of this patch can already have created the region
    if (!this.shadow.regions.has(lock)) this.addRegion(lock);
    return this.shadow.linkOf(component)!;
  }

  handles(el: Element, toEl: Element): boolean {
    return (
      this.shadow.isLocked(el) ||
      this.shadow.linkOf(el) !== undefined ||
      this.linkNewVersion(el, toEl)
    );
  }

  /** Whether the element was added to the page as a part of an element from the shadow. */
  isPartOfShown(el: Element): boolean {
    return this.shown.some((root) => root !== el && root.contains(el));
  }

  /** Updates an element that is at its current place on the page. */
  updateElement(el: Element, toEl: Element) {
    const { shadow } = this;
    let shadowEl = shadow.linkOf(el);
    if (!isSkipped(toEl)) {
      shadowEl ||= this.addRegion(el);
      this.updateShadow(shadowEl, toEl);
    }
    if (!shadowEl) return;

    // it isn't part of another region any more
    shadowEl.remove();
    shadow.removed.delete(shadowEl);
    shadow.parked.delete(el);
    if (shadow.isLocked(el)) {
      shadow.regions.set(el, shadowEl);
    } else {
      shadow.regions.delete(el);
      this.patchPage(new ShadowSource(shadow, [shadowEl]));
    }
  }

  /**
   * Returns the element to add to the page instead of a new one. The HTML of elements that
   * were inside of a locked element can be incomplete, as unchanged content is skipped.
   */
  resolveAdded(toEl: Element): Element {
    const shadowEl = this.findInShadow(toEl);
    if (shadowEl) return this.showElement(shadowEl, toEl);
    if (DOM.isPortalTemplate(toEl)) return toEl;
    Array.from(toEl.children).forEach((child) => {
      const childShadowEl = this.findInShadow(child);
      const el = childShadowEl && this.shadow.pageElement(childShadowEl);
      // morphdom finds elements that are on the page
      if (el && el.isConnected) return;
      const resolved = this.resolveAdded(child);
      if (resolved !== child) child.replaceWith(resolved);
    });
    return toEl;
  }

  updateShadow(target: Element, html: string | Element) {
    let source = html;
    if (typeof source === "string") {
      const template = document.createElement("template");
      template.innerHTML = source;
      source = template.content.firstElementChild!;
    }
    this.gatherElements(target, source);
    this.morph(target, source);
  }

  /** Returns the components that the server removed. */
  finish(): number[] {
    this.restorers.forEach((restorer) =>
      restorer.perform(
        (id) => this.shadow.all(`[id="${CSS.escape(id)}"]`)[0] || null,
      ),
    );
    const selector = `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
    const removed = this.shadow.patchFinished();
    const cids = removed
      .flatMap((el) => this.shadow.allWithin(el, selector))
      .map((el) => parseInt(el.getAttribute(PHX_COMPONENT)!));
    return Array.from(new Set(cids)).filter(
      (cid) => !this.shadow.findComponent(cid),
    );
  }

  // private

  // A locked stream item that is not inside of another lock is handled on the page.
  private withoutRegions(shadowEls: Element[]): Element[] {
    const regions = new Set(this.shadow.regions.values());
    return shadowEls.filter((el) => !regions.has(el));
  }

  private addRegionAround(item: Element) {
    const lock = this.shadow.outermostLock(item);
    if (lock && lock !== item && !this.shadow.regions.has(lock)) {
      this.addRegion(lock);
    }
  }

  private showElement(shadowEl: Element, toEl: Element): Element {
    let el = this.shadow.pageElement(shadowEl);
    if (!el) {
      el = shadowEl.cloneNode(false) as Element;
      this.shadow.link(el, shadowEl);
      this.shadow.markRendered(shadowEl);
    }
    this.updateElement(el, toEl);
    this.shown.push(el);
    return el;
  }

  // The server can remove an element and add it back, while it stays visible in a locked
  // element. Only the version in the shadow is up to date then.
  private linkNewVersion(el: Element, toEl: Element): boolean {
    const shadowEl = this.findInShadow(toEl);
    if (!shadowEl || this.shadow.pageElement(shadowEl)) return false;
    this.shadow.link(el, shadowEl);
    this.shadow.markRendered(shadowEl);
    return true;
  }

  private addRegion(lockedEl: Element): Element {
    const region = this.shadow.addRegion(lockedEl);
    this.addToIndex(region);
    return region;
  }

  private get index(): Map<string, Element> {
    if (!this.shadowIndex) {
      this.shadowIndex = new Map();
      this.shadow.regions.forEach((region) => this.addToIndex(region));
      this.shadow.removed.forEach((el) => this.addToIndex(el));
    }
    return this.shadowIndex;
  }

  private addToIndex(shadowEl: Element) {
    // created when it is needed for the first time
    if (!this.shadowIndex) return;
    this.shadow.allWithin(shadowEl, `[id],[${PHX_MAGIC_ID}]`).forEach((el) => {
      const key = htmlKey(el, this.isJoinPatch);
      if (key) this.shadowIndex!.set(key, el);
    });
  }

  private findInShadow(toEl: Element): Element | null {
    const key = htmlKey(toEl, this.isJoinPatch);
    const shadowEl = key && this.index.get(key);
    return shadowEl && this.shadow.contains(shadowEl) ? shadowEl : null;
  }

  // morphdom only finds elements inside of the element that is updated. Therefore we first
  // add everything that the server moved there from the page or from another region.
  private gatherElements(target: Element, toEl: Element) {
    const { shadow } = this;
    this.findMoved(target, toEl).forEach((child) => {
      let shadowEl = this.findInShadow(child);
      if (shadowEl && target.contains(shadowEl)) return;
      if (!shadowEl) {
        shadowEl = this.copyFromPage(child, target);
        if (!shadowEl) return;
      }
      if (shadowEl.contains(target)) return;
      const el = shadow.pageElement(shadowEl);
      if (el && shadow.regions.get(el) === shadowEl) shadow.regions.delete(el);
      shadow.removed.delete(shadowEl);
      target.append(shadowEl);
    });
  }

  // Returns elements that are possibly not inside of the target yet. Usually nothing was
  // moved, so comparing both trees is a lot faster than to search for each element.
  private findMoved(target: Element, toEl: Element): Element[] {
    const moved: Element[] = [];
    const key = (el: Element | null) => el && htmlKey(el, this.isJoinPatch);
    const compare = (from: Element, to: Element) => {
      let fromChild = from.firstElementChild;
      let toChild = to.firstElementChild;
      while (toChild) {
        const toKey = key(toChild);
        if (fromChild && key(fromChild) !== toKey) {
          const next = fromChild.nextElementSibling;
          // a single element was removed
          if (toKey && key(next) === toKey) fromChild = next;
        }
        if (fromChild && key(fromChild) === toKey) {
          if (!isSkipped(toChild)) compare(fromChild, toChild);
          fromChild = fromChild.nextElementSibling;
        } else {
          if (toKey) moved.push(toChild);
          moved.push(...DOM.all(toChild, `[id],[${PHX_MAGIC_ID}]`));
          // a single element was added, otherwise both are different
          if (key(toChild.nextElementSibling) !== key(fromChild)) {
            fromChild = fromChild && fromChild.nextElementSibling;
          }
        }
        toChild = toChild.nextElementSibling;
      }
    };
    compare(target, toEl);
    return moved;
  }

  private copyFromPage(toEl: Element, target: Element): Element | null {
    const { shadow } = this;
    const el = this.findOnPage(toEl);
    if (!el) return null;
    // the region would contain the element if the server had not removed it
    if (shadow.isOutdated(el)) return null;
    const lock = shadow.outermostLock(el);
    if (lock && lock !== el) {
      this.addRegion(lock);
      return shadow.linkOf(el)!;
    }
    const targetEl = shadow.pageElement(target);
    if (targetEl && el.contains(targetEl)) return null;
    const copy = shadow.copyPage(el);
    this.addToIndex(copy);
    return copy;
  }

  private findOnPage(toEl: Element): Element | null {
    // Without an ID, it only matters if the content is missing in the HTML.
    if (!toEl.id && !isSkipped(toEl)) return null;
    const selector = toEl.id
      ? `[id="${CSS.escape(toEl.id)}"]`
      : `[${PHX_MAGIC_ID}="${toEl.getAttribute(PHX_MAGIC_ID)}"]`;
    const el = toEl.id
      ? document.getElementById(toEl.id)
      : document.querySelector(selector);
    if (el) return this.view.ownsElement(el) ? el : null;
    for (const root of this.discarded) {
      const found = root.matches(selector)
        ? root
        : root.querySelector(selector);
      // discarded elements are only inside of a LiveView if it was discarded as well
      if (
        found &&
        (!DOM.closestViewEl(found) || this.view.ownsElement(found))
      ) {
        return found;
      }
    }
    return null;
  }

  private morph(target: Element, source: Element) {
    const { phxUpdate, streams } = this;
    const options: MorphdomOptions = {
      ...rootOptions(target, true),
      getNodeKey: (node) =>
        node instanceof Element ? htmlKey(node, this.isJoinPatch) : null,
      // skip indexing from children when container is stream
      skipFromChildren: (from) => from.getAttribute(phxUpdate) === PHX_STREAM,
      addChild: (parent: Element, child: Element) =>
        streams.addChild(parent, child),
      onBeforeNodeAdded: (el) =>
        el instanceof Element
          ? streams.beforeAdded(el, (item, source) => this.morph(item, source))
          : el,
      onNodeAdded: (el) => {
        if (!(el instanceof Element)) return;
        if (DOM.isPortalTemplate(el)) this.shadow.registerPortal(el);
        streams.maybeReorder(el, true);
      },
      onBeforeNodeDiscarded: (el) =>
        !(el instanceof Element) ||
        el.hasAttribute(PHX_PRUNE) ||
        !isKeptByContainer(el, phxUpdate),
      onNodeDiscarded: (el) => {
        if (el instanceof Element) this.shadow.removed.add(el);
      },
      onElUpdated: (el) => streams.maybeReorder(el),
      onBeforeElUpdated: (fromEl, toEl): any =>
        this.beforeElUpdated(fromEl, toEl),
    };
    morphdom(target, source, options);
  }

  private beforeElUpdated(fromEl: Element, toEl: Element): Element | false {
    const { phxUpdate } = this;
    DOM.cleanChildNodes(toEl, phxUpdate, this.reportError);
    if (isSkipped(toEl)) {
      this.streams.maybeReorder(fromEl);
      return false;
    }

    this.shadow.markRendered(fromEl);
    if (DOM.isPhxSticky(fromEl)) {
      mergeStickyAttrs(fromEl, toEl);
      return false;
    }
    if (DOM.isIgnored(fromEl, phxUpdate)) {
      DOM.mergeAttrs(fromEl, toEl, { isIgnored: true });
      return false;
    }
    if (DOM.isPhxChild(toEl)) {
      mergeChildViewAttrs(fromEl, toEl, this.view.root.id);
      return false;
    }

    // keep the stream ref
    DOM.copyPrivates(toEl, fromEl);
    DOM.applyStickyOperations(toEl);
    if (DOM.isPortalTemplate(fromEl) && DOM.isPortalTemplate(toEl)) {
      this.updatePortal(fromEl, toEl);
      return false;
    }
    if (DOM.isPhxUpdate(toEl, phxUpdate, ["append", "prepend"])) {
      this.restorers.push(
        new DOMPostMorphRestorer(
          fromEl,
          toEl,
          toEl.getAttribute(phxUpdate) as "append" | "prepend",
        ),
      );
    }
    DOM.syncAttrsToProps(toEl);
    return fromEl;
  }

  // In the shadow, the content of a portal stays in its template.
  private updatePortal(fromEl: HTMLTemplateElement, toEl: HTMLTemplateElement) {
    DOM.mergeAttrs(fromEl, toEl);
    const from = fromEl.content.firstElementChild;
    const to = toEl.content.firstElementChild;
    if (to && isSkipped(to)) {
      return;
    }
    if (from && to && from.id === to.id && from.tagName === to.tagName) {
      this.updateShadow(from, to);
    } else {
      Array.from(fromEl.content.children).forEach((el) => {
        el.remove();
        this.shadow.removed.add(el);
      });
      fromEl.content.replaceChildren(...toEl.content.childNodes);
    }
  }

  private reportError = (code, message, metadata, context?) =>
    this.view.logError(code, message, metadata, context);
}
