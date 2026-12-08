import { PHX_REF_LOCK, PHX_REF_SRC, PHX_STREAM_REF } from "./constants";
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

// private data for fields in a clone that the server did not render since it was created
const UNCHANGED = "unchanged-since-lock";

export const markRendered = (el: Element) => DOM.deletePrivate(el, UNCHANGED);

/**
 * Whether the element in a clone is a field that the server did not render. The ack must not
 * update it then, because the user could have changed its value in the meantime.
 */
export const isUnchangedField = (el: Element): boolean =>
  el.matches("input, select, textarea") && !!DOM.private(el, UNCHANGED);

/** Returns the clone with the updates for a locked element, if there were any. */
export const cloneOf = (el: Element): Element | null =>
  DOM.private(el, PHX_REF_LOCK) || null;

export const deleteClone = (el: Element) => DOM.deletePrivate(el, PHX_REF_LOCK);

/** Returns the existing clone of a locked element or creates it. */
export const ensureClone = (lockedEl: Element): Element => {
  DOM.applyStickyOperations(lockedEl);
  const existing = cloneOf(lockedEl);
  if (existing) return existing;

  const clone = lockedEl.cloneNode(true) as Element;
  // private data is not cloned, but updates would remove the attribute without it
  DOM.all(clone, `[${PHX_STREAM_REF}]`, (item) =>
    DOM.putStreamRef(item, item.getAttribute(PHX_STREAM_REF)),
  );
  [clone, ...DOM.all(clone, "input, select, textarea")].forEach((el) =>
    DOM.putPrivate(el, UNCHANGED, true),
  );
  // Elements inside of it can already have a clone. From now on, all updates go to the new
  // clone, so it must contain theirs. Both trees still have the same structure.
  const nestedLocks = DOM.all(clone, `[${PHX_REF_LOCK}]`);
  DOM.all(lockedEl, `[${PHX_REF_LOCK}]`).forEach((el, index) => {
    const nestedClone = cloneOf(el);
    if (!nestedClone) return;
    DOM.putPrivate(nestedLocks[index], PHX_REF_LOCK, nestedClone);
    deleteClone(el);
  });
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
 * Must be called before the clone of an unlocked element is applied. If an element around it
 * is still locked, the update must wait for that lock and becomes part of its clone. Returns
 * false if there is none.
 */
export const deferToOuterLock = (
  view: View,
  el: Element,
  undoRef: number,
): boolean => {
  const lock = outermostLock(view, el);
  if (!lock || !isLocked(lock, undoRef)) return false;
  ensureClone(lock);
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

/**
 * Returns the current versions of the elements on the page that match the selector. Inside
 * of a locked element, these are the elements in its clone. Missing clones are created, so
 * the result can be modified.
 */
const allCurrent = (
  view: View,
  selector: string,
  matches: (el: Element) => boolean,
): Element[] => {
  const find = (root: Document | Element, clone: Element | null): Element[] => {
    const isOwned = (el: Element) =>
      clone ? isOwnedInClone(view, el) : view.ownsElement(el);
    const found: Element[] = [];
    const locks = new Set<Element>();
    DOM.all(root, selector)
      .filter((el) => matches(el) && isOwned(el))
      .forEach((el) => {
        const lock = outermostLock(view, el, clone);
        lock ? locks.add(lock) : found.push(el);
      });
    // the element can also be in a clone only
    DOM.all(root, `[${PHX_REF_LOCK}]`)
      .filter((lock) => cloneOf(lock) && isOwned(lock))
      .forEach((lock) => locks.add(outermostLock(view, lock, clone) || lock));
    locks.forEach((lock) => {
      const next = ensureClone(lock);
      found.push(...find(next, next));
    });
    return found;
  };
  return find(document, null);
};

// A clone doesn't include the LiveView around it.
const isOwnedInClone = (view: View, el: Element): boolean => {
  const viewEl = DOM.closestViewEl(el);
  return !viewEl || viewEl.id === view.id;
};

const hasLocks = () => document.querySelector(`[${PHX_REF_LOCK}]`) !== null;

/** Returns the current items of a stream, see allCurrent. */
export const currentStreamItems = (view: View, ref: string): Element[] => {
  const selector = `[${PHX_STREAM_REF}="${ref}"]`;
  return hasLocks()
    ? allCurrent(view, selector, () => true)
    : DOM.all(document, selector);
};

/** Returns the current elements with the given IDs, see allCurrent. */
export const currentByIds = (view: View, ids: string[]): Element[] => {
  if (ids.length > 0 && hasLocks()) {
    const isIncluded = new Set(ids);
    return allCurrent(view, "[id]", (el) => isIncluded.has(el.id));
  }
  return ids.flatMap((id) => document.getElementById(id) || []);
};

/** Whether the LiveView owns the element, which can be on the page or in a clone. */
export const ownsCurrent = (view: View, el: Element): boolean =>
  el.isConnected ? !!view.ownsElement(el) : isOwnedInClone(view, el);
