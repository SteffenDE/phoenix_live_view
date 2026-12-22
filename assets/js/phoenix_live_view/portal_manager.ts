import { PHX_PORTAL, PHX_TELEPORTED_SRC } from "./constants";
import DOM from "./dom";
import DOMPatch from "./dom_patch";
import type View from "./view";

export type PortalEntry = {
  wrapper: Element;
  target: string;
  templateId: string;
};

/**
 * Tracks teleported portal wrappers owned by a `View` and reconciles them
 * against live sources and targets (including across temporary target removal,
 * target replacement, and parked subtrees).
 * @internal
 */
export default class PortalManager {
  readonly ids = new Set<string>();
  private wrappers = new Map<string, PortalEntry>();

  constructor(private view: View) {}

  pushId(id: string) {
    this.ids.add(id);
  }

  push(wrapper: Element, target: string, templateId: string) {
    this.ids.add(wrapper.id);
    this.wrappers.set(wrapper.id, { wrapper, target, templateId });
  }

  get(id: string): PortalEntry | undefined {
    return this.wrappers.get(id);
  }

  getByTemplate(templateId: string): PortalEntry | undefined {
    for (const entry of this.wrappers.values()) {
      if (entry.templateId === templateId) return entry;
    }
    return undefined;
  }

  drop(id: string) {
    this.ids.delete(id);
    this.wrappers.delete(id);
  }

  hasDetached(): boolean {
    for (const { wrapper } of this.wrappers.values()) {
      if (!wrapper.isConnected) return true;
    }
    return false;
  }

  detachedWrappers(): Element[] {
    const detached: Element[] = [];
    for (const { wrapper } of this.wrappers.values()) {
      if (!wrapper.isConnected) detached.push(wrapper);
    }
    return detached;
  }

  allWrappers(): Element[] {
    const wrappers: Element[] = [];
    for (const { wrapper } of this.wrappers.values()) {
      wrappers.push(wrapper);
    }
    return wrappers;
  }

  detachedElements(selector: string): Element[] {
    const detached = this.detachedWrappers();
    return detached.length > 0
      ? this.view.elementsInRoots(detached, selector)
      : [];
  }

  findDetachedComponent(cid: number): Element | null {
    const selector = this.view.cids.selector(cid);
    for (const wrapper of this.detachedWrappers()) {
      if (wrapper.matches(selector)) return wrapper;
      const found = wrapper.querySelector(selector);
      if (found) return found;
    }
    return null;
  }

  findSource(id: string): Element | null {
    const direct = document.getElementById(id);
    if (direct) return direct;
    const selector = `[id="${CSS.escape(id)}"]`;
    return (
      this.view.parkedElements(selector)[0] ||
      this.detachedElements(selector)[0] ||
      (!this.view.el.isConnected
        ? this.view.elementsInRoots([this.view.el], selector)[0]
        : null) ||
      null
    );
  }

  // Reconcile teleported portal wrappers against live sources and targets:
  // - destroy wrappers whose source `<template data-phx-portal>` is gone
  // - retire stale IDs whose wrapper no longer exists anywhere
  // - re-attach rescued wrappers when their target is replaced or returns
  removeUnused(pruneCids: boolean) {
    this.syncOwn(pruneCids);
    for (const view of this.view.liveSocket.views()) {
      if (view !== this.view && view.portals.hasDetached()) {
        view.portals.syncOwn(pruneCids);
      }
    }
  }

  private syncOwn(pruneCids: boolean) {
    if (this.ids.size === 0) return;
    // A parked root or detached portal wrapper can itself contain a portal
    // `<template>`. Loop so nested portals settle together (re-attaching an
    // outer portal can restore an inner portal's target, and removing an outer
    // portal removes any inner portal whose source lived inside it).
    const selector = `template[${PHX_PORTAL}]`;
    let changed = true;
    const reattached: Element[] = [];
    while (changed && this.ids.size > 0) {
      changed = false;
      const liveTemplates = new Map<string, Element>();
      for (const tpl of [
        ...DOM.all(document, selector).filter((tpl) =>
          this.view.ownsElement(tpl),
        ),
        ...this.view.parkedElements(selector),
        ...this.detachedElements(selector),
        ...(!this.view.el.isConnected
          ? this.view.elementsInRoots([this.view.el], selector)
          : []),
      ]) {
        if (tpl.id) liveTemplates.set(tpl.id, tpl);
      }
      const cloneTemplates = new Map<string, Element>();
      if (this.view.clone) {
        for (const tpl of this.view.clone.all(selector)) {
          if (tpl.id) cloneTemplates.set(tpl.id, tpl);
        }
      }
      for (const id of Array.from(this.ids)) {
        const entry = this.wrappers.get(id);
        const el = document.getElementById(id) || entry?.wrapper || null;
        if (!el) {
          this.drop(id);
          continue;
        }
        const templateId =
          el.getAttribute(PHX_TELEPORTED_SRC) || entry?.templateId;
        const liveSource = templateId ? liveTemplates.get(templateId) : null;
        const source =
          liveSource || (templateId ? cloneTemplates.get(templateId) : null);
        // Only retire a live portal wrapper for a root-ID change based on its
        // live (unlocked) template, never an unapplied template inside `clone`.
        const liveRootId =
          liveSource instanceof HTMLTemplateElement
            ? liveSource.content.firstElementChild?.id
            : null;
        const supersededByNewId = Boolean(liveRootId && liveRootId !== id);
        if (!source || supersededByNewId) {
          changed = true;
          el.remove();
          this.drop(id);
          DOMPatch.rescuePortals(el, this.view.liveSocket, this.view);
          // Park surviving descendants before destroying an unused portal
          // wrapper when a parent removal dropped the portal template.
          if (!this.view.clone?.park(el)) {
            this.view.destroyElements([el], pruneCids);
          }
        } else if (!el.isConnected) {
          const targetSelector =
            source.getAttribute(PHX_PORTAL) || entry?.target;
          const container = targetSelector
            ? document.querySelector(targetSelector)
            : null;
          if (container) {
            container.appendChild(el);
            this.push(el, targetSelector!, source.id);
            changed = true;
            reattached.push(el);
          }
        }
      }
    }
    if (reattached.length > 0) {
      this.onManyReattached(reattached);
    }
  }

  onReattached(el: Element) {
    this.onManyReattached([el]);
  }

  onManyReattached(reattached: Element[]) {
    reattached.forEach((el) => {
      if (!el.isConnected) return;
      this.view.maybeAddNewHook(el);
      this.view.maybeMounted(el);
      this.view.execNewMounted(el);
    });
    this.view.flushConnectedChildren();
    this.view.joinNewChildren();
    if (
      reattached.some(
        (el) => DOM.isPhxSticky(el) || DOM.findPhxSticky(el).length > 0,
      )
    ) {
      this.view.liveSocket.joinRootViews();
    }
  }

  destroyAll() {
    // We only unload the socket if we navigate away
    // (for example for a form submit or external navigation)
    // so there's no need to remove portal elements.
    // In fact, we actually need to keep the portal elements in
    // case this is an external form submission from a teleported form.
    if (!this.view.liveSocket.unloaded) {
      this.ids.forEach((id) => {
        const el =
          document.getElementById(id) || this.wrappers.get(id)?.wrapper;
        if (el) {
          el.remove();
        }
      });
      this.ids.clear();
      this.wrappers.clear();
    }
  }
}
