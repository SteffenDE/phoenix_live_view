import {
  PHX_COMPONENT,
  PHX_MAGIC_ID,
  PHX_REF_LOCK,
  PHX_REF_SRC,
  PHX_SESSION,
  PHX_SKIP,
  PHX_STREAM_REF,
  PHX_UPDATE,
  PHX_VIEW_REF,
} from "./constants";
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

/** Calls the function for each clone in a tree, including clones inside of clones. */
export const eachClone = (
  callback: (clone: Element) => void,
  root: Document | Element = document,
) => {
  const locks: Node[] = DOM.all(root, `[${PHX_REF_LOCK}]`);
  [root, ...locks].forEach((lock) => {
    const clone = lock instanceof Element && cloneOf(lock);
    if (!clone) return;
    callback(clone);
    eachClone(callback, clone);
  });
};

/** Returns the clone with the updates for a locked element, if there were any. */
export const cloneOf = (el: Element): Element | null =>
  DOM.private(el, PHX_REF_LOCK) || null;

export const deleteClone = (el: Element) => DOM.deletePrivate(el, PHX_REF_LOCK);

// private data with the ref of a lock that is being released
const RELEASED = "released-lock";

/**
 * Must be called before the clone of an unlocked element is applied. The page is the current
 * state from then on, even though the lock is only removed afterwards.
 */
export const markReleased = (el: Element) =>
  DOM.putPrivate(el, RELEASED, el.getAttribute(PHX_REF_LOCK));

const isReleased = (el: Element): boolean =>
  DOM.private(el, RELEASED) === el.getAttribute(PHX_REF_LOCK);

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
  DOM.deletePrivate(fromEl, RELEASED);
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
  const clone = el.isConnected ? null : (el.getRootNode() as Element);
  const lock = outermostLock(view, el, clone);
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
    if (!isReleased(lock)) outermost = lock;
  }
  return outermost;
};

/**
 * Returns the current versions of the elements on the page that match the selector. Inside
 * of a locked element, these are the elements in its clone. Missing clones are created, so
 * the result can be modified.
 */
const allCurrent = (
  view: View,
  selector: string,
  matches: (el: Element) => boolean = () => true,
  root: Document | Element = document,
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
      .filter((lock) => cloneOf(lock) && !isReleased(lock) && isOwned(lock))
      .forEach((lock) => locks.add(outermostLock(view, lock, clone) || lock));
    locks.forEach((lock) => {
      const next = ensureClone(lock);
      found.push(...find(next, next));
    });
    return found;
  };
  const isInClone = root instanceof Element && !root.isConnected;
  return find(root, isInClone ? (root.getRootNode() as Element) : null);
};

// A clone doesn't include the LiveView around it.
const isOwnedInClone = (view: View, el: Element): boolean => {
  const viewEl = DOM.closestViewEl(el);
  return !viewEl || viewEl.id === view.id;
};

const hasLocks = () => document.querySelector(`[${PHX_REF_LOCK}]`) !== null;

/** Returns the current version of a component, see allCurrent. */
export const currentComponent = (view: View, cid: number): Element | null =>
  hasLocks()
    ? allCurrent(
        view,
        `[${PHX_VIEW_REF}="${view.id}"][${PHX_COMPONENT}="${cid}"]`,
      )[0] || null
    : DOM.findComponent(view.id, cid);

/**
 * Returns the components from the list that can be rendered on their own. Components that are
 * not on the page can only be added by a parent, and components inside of another one from
 * the list are rendered by it.
 */
export const outermostComponents = (view: View, cids: number[]): number[] => {
  if (!hasLocks()) {
    return Array.from(DOM.findExistingParentCIDs(view.id, cids) as Set<number>);
  }
  const selector = `[${PHX_VIEW_REF}="${view.id}"][${PHX_COMPONENT}]`;
  const components = new Map(
    cids.flatMap((cid) => {
      const el = currentComponent(view, cid);
      return el ? [[cid, el] as [number, Element]] : [];
    }),
  );
  const children = new Set(
    Array.from(components.values()).flatMap((el) =>
      allCurrent(view, selector, () => true, el).map((child) =>
        parseInt(child.getAttribute(PHX_COMPONENT)!, 10),
      ),
    ),
  );
  return Array.from(components.keys()).filter((cid) => !children.has(cid));
};

/** Returns the current items of a stream, see allCurrent. */
export const currentStreamItems = (view: View, ref: string): Element[] => {
  const selector = `[${PHX_STREAM_REF}="${ref}"]`;
  return hasLocks() ? allCurrent(view, selector) : DOM.all(document, selector);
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

type Key = (el: Element) => string | null;
type Morph = (el: Element, source: Element) => void;

/**
 * Handles elements that move into or out of a locked element during a patch.
 *
 * The visible content of a locked element is outdated and must not take part in the patch.
 * Only its clone does.
 */
export class LockedContent {
  // current elements that were moved to another place
  private taken = new Set<Element>();
  // elements that the patch removed, they can contain elements that were only moved
  private discarded: Element[] = [];
  // locked elements that were hidden in another lock before the patch
  private shownLocks = new Set<Element>();
  // elements that were updated or added by the patch, but have an old version in a lock
  private moved = new Map<Element, Element>();
  // elements with a key that were inside of a lock, see isOutdated
  private candidates = new Set<Element>();
  private currentIndex: Map<string, Element> | null = null;
  private visibleIndex: Map<string, Element> | null = null;

  private constructor(
    private root: Document | Element,
    private locks: Element[],
    private visibleLocks: Element[],
    private undoRef: number | null,
    private phxUpdate: string,
    private key: Key,
  ) {
    locks.forEach((lock) => this.addCandidates(lock));
  }

  /**
   * Returns null if there are no locked elements inside of the root. If `undoRef` is set, the
   * patch applies a clone with the latest state of the root, so other clones are not needed.
   */
  static find(
    view: View,
    root: Document | Element,
    undoRef: number | null,
    key: Key,
  ): LockedContent | null {
    const boundary = root instanceof Element && !root.isConnected ? root : null;
    const locks = DOM.all(root, `[${PHX_REF_LOCK}]`).filter(
      (el) =>
        isLocked(el, undoRef) &&
        ownsCurrent(view, el) &&
        !isInsideLock(el, undoRef, boundary),
    );
    if (locks.length === 0 && undoRef === null) return null;
    const visibleLocks = locks.filter((lock) => lock.isConnected);
    if (undoRef === null) {
      // the list grows while we visit it, because clones can contain locked elements, too
      for (const lock of locks) {
        const clone = ensureClone(lock);
        locks.push(
          ...DOM.all(clone, `[${PHX_REF_LOCK}]`).filter(
            (el) =>
              isLocked(el, null) &&
              isOwnedInClone(view, el) &&
              !isInsideLock(el, null, clone),
          ),
        );
      }
    }
    return new LockedContent(
      root,
      locks,
      visibleLocks,
      undoRef,
      view.binding(PHX_UPDATE),
      key,
    );
  }

  /** Whether the element is visible in a locked element, and not in its clone. */
  isOutdated(el: Element): boolean {
    // this is called for each element with a key, so we avoid the search if possible
    return this.candidates.has(el) && this.isInsideLock(el);
  }

  /**
   * Returns the element to add for new HTML. Content that is not part of the HTML, like
   * unchanged components and stream items, comes from the current element.
   */
  resolveAdded(el: Element, morph: Morph): Element {
    const incomplete = `[${PHX_SKIP}], [${this.phxUpdate}], [${PHX_SESSION}]`;
    if (!el.matches(incomplete) && !el.querySelector(incomplete)) return el;
    const key = this.key(el);
    const current = key && this.current.get(key);
    if (current && current.tagName === el.tagName) {
      this.current.delete(key);
      this.taken.add(current);
      morph(current, el);
      return current;
    }
    Array.from(el.children).forEach((child) => {
      const resolved = this.resolveAdded(child, morph);
      if (resolved !== child) child.replaceWith(resolved);
    });
    return el;
  }

  /** Whether the element was moved. morphdom could still want to remove it. */
  wasTaken(el: Element): boolean {
    return this.taken.has(el);
  }

  isInsideTaken(el: Element): boolean {
    return Array.from(this.taken).some(
      (root) => root !== el && root.contains(el),
    );
  }

  trackDiscarded(el: Element) {
    this.discarded.push(el);
  }

  /** Must be called for each element that is updated or added. */
  track(el: Element) {
    // this is called for each element, so the fast checks come first
    if (!el.isConnected) return;
    if (
      isLocked(el, this.undoRef) &&
      !this.visibleLocks.includes(el) &&
      !this.isOutdated(el)
    ) {
      if (!this.locks.includes(el)) {
        this.locks.push(el);
        this.addCandidates(el);
      }
      this.shownLocks.add(el);
    }
    if (this.visibleLocks.length === 0) return;
    const key = this.key(el);
    const visible = key && this.visible.get(key);
    if (
      visible &&
      visible !== el &&
      visible.tagName === el.tagName &&
      !this.isOutdated(el)
    ) {
      this.moved.set(el, visible);
    }
  }

  /**
   * Must be called after the patch. Elements that moved out of a lock are still visible there,
   * so we use the old element instead of the new one. Returns the elements that were replaced.
   */
  finish(morph: Morph): Element[] {
    const replaced: Element[] = [];
    this.shownLocks.forEach((lock) => this.trackContentOf(lock));
    // replacing an element can add others that are still visible in a lock
    while (this.moved.size > 0) {
      const moved = Array.from(this.moved).filter(
        ([el]) => el.isConnected && !this.isInsideMoved(el),
      );
      this.moved.clear();
      // elements inside of another one must leave it first
      moved.sort(([, a], [, b]) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
          ? 1
          : -1,
      );
      moved.forEach(([el, visible]) => {
        this.visible.delete(this.key(visible)!);
        DOM.moveBefore(el.parentNode, visible, el);
        el.remove();
        replaced.push(el);
        morph(visible, el);
      });
    }
    return replaced;
  }

  // private

  private addCandidates(lock: Element) {
    DOM.all(lock, `[id], [${PHX_MAGIC_ID}], [${PHX_REF_LOCK}]`).forEach((el) =>
      this.candidates.add(el),
    );
  }

  private isInsideLock(el: Element): boolean {
    return this.locks.some((lock) => lock !== el && lock.contains(el));
  }

  // The content of a locked element can have moved while the element was hidden.
  private trackContentOf(lock: Element) {
    // it is replaced by its visible version otherwise
    if (!lock.isConnected || this.moved.has(lock)) return;
    DOM.all(lock, "[id]").forEach((outdated) => {
      const current = DOM.all(
        document,
        `[id="${CSS.escape(outdated.id)}"]`,
      ).find((el) => el !== outdated && !this.isOutdated(el));
      if (current) this.moved.set(current, outdated);
    });
  }

  private isInsideMoved(el: Element): boolean {
    for (let parent = el.parentElement; parent; parent = parent.parentElement) {
      if (this.moved.has(parent)) return true;
    }
    return false;
  }

  // All elements that the HTML can refer to, on the page and in clones.
  private get current(): Map<string, Element> {
    this.currentIndex ||= new Map(
      [
        this.root,
        ...this.locks.map((lock) => cloneOf(lock)!),
        ...this.discarded,
      ]
        .flatMap((root) => this.keyedElements(root))
        .filter(([el]) => !this.isOutdated(el))
        .map(([el, key]) => [key, el]),
    );
    return this.currentIndex;
  }

  private get visible(): Map<string, Element> {
    this.visibleIndex ||= new Map(
      this.visibleLocks
        .flatMap((lock) => this.keyedElements(lock))
        .map(([el, key]) => [key, el]),
    );
    return this.visibleIndex;
  }

  private keyedElements(root: Document | Element): [Element, string][] {
    return DOM.all(root, `[id], [${PHX_MAGIC_ID}]`).flatMap((el) => {
      const key = this.key(el);
      return key ? [[el, key] as [Element, string]] : [];
    });
  }
}

const isInsideLock = (
  el: Element,
  undoRef: number | null,
  boundary: Element | null,
): boolean => {
  for (
    let parent = el.parentElement;
    parent && parent !== boundary;
    parent = parent.parentElement
  ) {
    if (isLocked(parent, undoRef)) return true;
    // locks of a parent LiveView don't affect this one
    if (parent.hasAttribute(PHX_SESSION)) return false;
  }
  return false;
};
