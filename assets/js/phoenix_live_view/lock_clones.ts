import { PHX_REF_LOCK, PHX_REF_SRC } from "./constants";
import DOM from "./dom";
import type View from "./view";

/**
 * Updates for locked elements.
 *
 * An element is locked while it waits for the server to acknowledge an event. Until then,
 * the user must not see updates to it. The first update creates a clone of the element.
 * This and all later updates are applied to the clone, and the ack morphs the clone into the
 * element.
 *
 * A clone can contain locked elements that have their own clone. Updates always go to the
 * outermost clone first, and then to the clones inside of it.
 *
 * See assets/test/locks/LAWS.md for the rules.
 */

/** Returns the clone with the updates for a locked element, if there were any. */
export const cloneOf = (el: Element): Element | null =>
  DOM.private(el, PHX_REF_LOCK) || null;

export const deleteClone = (el: Element) => DOM.deletePrivate(el, PHX_REF_LOCK);

/** Returns the existing clone of a locked element or creates it. */
export const ensureClone = (lockedEl: Element): Element => {
  DOM.applyStickyOperations(lockedEl);
  const clone = cloneOf(lockedEl) || (lockedEl.cloneNode(true) as Element);
  DOM.putPrivate(lockedEl, PHX_REF_LOCK, clone);
  return clone;
};

/**
 * Whether the element is locked. While an ack is applied, `undoRef` is its ref, and the locks
 * that it releases don't count.
 */
export const isLocked = (el: Element, undoRef: number | null): boolean => {
  const lock = el.getAttribute(PHX_REF_LOCK);
  return (
    lock !== null &&
    el.hasAttribute(PHX_REF_SRC) &&
    // the first ref is 0
    (undoRef === null || parseInt(lock, 10) > undoRef)
  );
};

/**
 * Moves the clone of a nested lock to the element on the page, while the clone around it is
 * morphed into the page. Returns false if there is none.
 *
 * The element must not be morphed then. Its state in the outer clone is outdated and could
 * overwrite client state, for example because of phx-patch-focused. If its lock is still
 * pending, it must not change before its own ack.
 */
export const transferNestedClone = (
  fromEl: Element,
  toEl: Element,
): boolean => {
  const clone = cloneOf(toEl);
  if (!clone) return false;

  DOM.putPrivate(fromEl, PHX_REF_LOCK, clone);
  // The element may already have been unlocked on the page while the element around it
  // remained locked. We lock it again, so that undoElRef applies the nested clone.
  if (!fromEl.hasAttribute(PHX_REF_LOCK)) {
    fromEl.setAttribute(PHX_REF_LOCK, toEl.getAttribute(PHX_REF_LOCK)!);
    fromEl.setAttribute(PHX_REF_SRC, toEl.getAttribute(PHX_REF_SRC)!);
  }
  return true;
};

/**
 * Returns the outermost locked element around an element. For elements in a clone, `clone`
 * must be its root.
 */
export const outermostLock = (
  view: View,
  el: Element,
  clone: Element | null = null,
): Element | null => {
  const selector = `[${PHX_REF_LOCK}]`;
  let outermost: Element | null = null;
  for (
    let lock = el.parentElement?.closest(selector);
    lock && lock !== clone;
    lock = lock.parentElement?.closest(selector)
  ) {
    // Locks owned by a parent LiveView must not capture this view's patches:
    // ancestor unlocks don't morph nested LiveViews (#4444).
    if (clone === null && !view.ownsElement(lock)) break;
    outermost = lock;
  }
  return outermost;
};

/**
 * Returns the element to patch for a component. This is the component itself if there is no
 * lock around it, otherwise the same component in the innermost clone. Missing clones are
 * created. Returns null if the component was already removed from a clone.
 */
export const componentPatchTarget = (
  view: View,
  component: Element,
  cid: number,
  clone: Element | null = null,
): Element | null => {
  const lock = outermostLock(view, component, clone);
  if (!lock) return component;
  const nextClone = ensureClone(lock);
  const next = DOM.findComponent(view.id, cid, nextClone);
  return next && componentPatchTarget(view, next, cid, nextClone);
};
