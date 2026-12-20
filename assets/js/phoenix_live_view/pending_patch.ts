import {
  PHX_COMPONENT,
  PHX_EVENT_CLASSES,
  PHX_MAGIC_ID,
  PHX_PENDING_ATTRS,
  PHX_PORTAL,
  PHX_REF_LOCK,
  PHX_SKIP,
  PHX_STREAM,
  PHX_STREAM_ID,
  PHX_TELEPORTED_SRC,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";
import type View from "./view";

type Root = Element | DocumentFragment;

export type StreamInsertOp = {
  id: string;
  at: number;
  limit: number | null;
  updateOnly: boolean;
};

export type StreamOp = {
  ref: string;
  inserts: StreamInsertOp[];
  deleteIds: string[];
  reset: boolean;
  items: Map<string, Element>;
};

export type PendingStream = {
  ops: StreamOp[];
  items: Map<string, Element>;
  /** Tracks which stream `ref` each queued item belongs to (for multi-stream containers). */
  itemRefs: Map<string, string>;
};

export type StreamSimulation = {
  ids: string[];
  touched: Set<string>;
  refById: Map<string, string>;
  items: Map<string, Element>;
};

/**
 * Holds back server updates for locked elements without cloning the live DOM.
 *
 * ## Why this exists
 *
 * When a user clicks a button or submits a form, LiveView places
 * `data-phx-ref-lock` on the element (or a `phx-lock` target) until the server
 * replies. While that lock is active, server diffs may still arrive — updating
 * other parts of the page, mutating streams, or moving components into or out
 * of the locked subtree.
 *
 * Instead of maintaining a full shadow clone of the view (which doubles patch
 * cost on large pages and requires a second DOM patcher), `PendingPatch` stores
 * only the pieces blocked by active locks:
 *
 * 1. `patches` (`liveEl -> toEl`):
 *    When morphdom reaches a locked element `fromEl`, it stops descending and
 *    stores the server's `toEl` right here. Because `toEl` was built directly
 *    from `Rendered`, it already carries `data-phx-skip` on unchanged
 *    components and omits unchanged stream rows. When the lock is released,
 *    the exact same `DOMPatch` morphdom pass replays `toEl` onto `fromEl`.
 *
 * 2. `streams` (`containerId -> {ops, items}`):
 *    LiveView only sends stream *deltas* (inserted items, deleted IDs, reset),
 *    never the existing untouched rows. Holding a locked stream container's
 *    `toEl` alone would lose earlier stream ops when a second diff overwrites
 *    `toEl`. So stream ops are extracted from `toEl` (via `<template
 *    data-phx-stream-id>` markers emitted by `Rendered`), queued in order, and
 *    replayed on unlock via a pure ID-array simulation (`simulateStream`).
 *
 * 3. `parked` (`key -> liveEl`):
 *    Imagine an element or LiveComponent with a hook / client state moves from
 *    an unlocked container `A` into a locked container `B` in a single diff:
 *      - `A` is unlocked, so morphdom removes the element from `A` *now*.
 *      - `B` is locked, so `B`'s new `toEl` (which references the element's ID)
 *        is held in `patches` until `B` unlocks later.
 *    If morphdom destroyed the element when leaving `A`, its hook state, input
 *    values, or nested LiveView would be lost by the time `B` unlocks. Instead,
 *    `View.withDiscardBatch` checks `referencedKeys()` after the morph and
 *    parks any removed keyed element that is still referenced by a pending
 *    patch or queued stream item. When `B` unlocks, `DOMPatch` restores the
 *    parked live node and morphs `toEl` into it.
 */
export default class PendingPatch {
  readonly patches = new Map<Element, Element>();
  readonly streams = new Map<string, PendingStream>();
  readonly parked = new Map<string, Element>();
  /**
   * Lazy index of non-skipped `PHX_MAGIC_ID`s currently held in `patches` or
   * `streams`. Avoids scanning pending trees on every `data-phx-skip` node
   * during a diff (e.g., 3,000 unchanged function-component rows while an
   * unrelated button is locked). Invalidated on any mutation to `patches` or
   * `streams`.
   */
  private magicIds: Set<string> | null = null;
  private phxUpdate: string;
  private streamSelector: string;

  constructor(
    private view: View,
    phxUpdate: string,
  ) {
    this.phxUpdate = phxUpdate;
    this.streamSelector = `[${phxUpdate}="${PHX_STREAM}"]`;
  }

  // Read `this.view.el` dynamically rather than caching it: when a child
  // LiveView joins or reconnects, `View` can replace `this.el` in place.
  private get viewEl(): Element {
    return this.view.el;
  }

  isEmpty(): boolean {
    return (
      this.patches.size === 0 &&
      this.streams.size === 0 &&
      this.parked.size === 0
    );
  }

  clear() {
    this.patches.clear();
    this.streams.clear();
    this.parked.clear();
    this.magicIds = null;
  }

  deleteStream(containerId: string) {
    if (this.streams.delete(containerId)) {
      this.magicIds = null;
    }
  }

  get(el: Element): Element | undefined {
    return this.patches.get(el);
  }

  take(el: Element): Element | undefined {
    const pending = this.patches.get(el);
    if (pending) {
      this.patches.delete(el);
      this.magicIds = null;
    }
    return pending;
  }

  /**
   * Stores `toEl` as the pending server update for `fromEl`, preserving any
   * previously held non-skipped `PHX_MAGIC_ID` subtrees that `toEl` now skips.
   *
   * Returns any previously held trees that were replaced or subsumed so callers
   * can (a) still steal skipped component updates from them during the same
   * morph and (b) report components that were created and removed inside a lock
   * without ever reaching the live DOM.
   *
   * ## Why subsumption is selective
   *
   * Imagine the following DOM and sequence of events:
   *   `<div id="outer"><div id="inner"><span data-phx-m="1">v0</span></div></div>`
   *   1. `#inner` is locked. Diff 1 changes `m="1"` to `v1` -> held on `#inner`.
   *   2. `#outer` is ALSO locked later.
   *   3. Diff 2 changes `#outer` and updates `#inner`'s `m="1"` to `v2` (or
   *      leaves `m="1"` skipped with `data-phx-skip`).
   *      `toEl` for `#outer` now contains `#inner`:
   *      - `mergeSkipped(descPending, toEl)` folds `#inner`'s unapplied `v1`
   *        into `#outer`'s `toEl` if Diff 2 skipped `m="1"`.
   *      - We delete `#inner`'s separate entry from `patches` so that if
   *        `#inner` unlocks *before* `#outer`, `#inner` does not keep an older
   *        copy or fight `#outer`'s newer `toEl` when `#outer` unlocks.
   *   4. Conversely, what if Diff 2 *removed* `#inner` from `#outer`, OR `#inner`
   *      lives inside a `phx-update="stream"`, `phx-update="ignore"`, or
   *      `data-phx-skip` ancestor inside `#outer`?
   *      Then `#outer`'s `toEl` does NOT contain `#inner`'s full markup! If we
   *      deleted `#inner`'s pending patch, we would lose `#inner`'s `v1` update
   *      (which `#inner` still needs if it lives in an existing stream item or
   *      moves out with `data-phx-skip` before `#outer` unlocks). So we only
   *      subsume descendants that are actually present in `toEl` and not
   *      shielded by a stream / ignore / skipped ancestor.
   */
  hold(
    fromEl: Element,
    toEl: Element,
    fullRoot?: Element,
    extraRoots: Iterable<Element> = [],
    replacedPending: Element[] = [],
  ): Element[] {
    const prev = this.take(fromEl);
    const replaced: Element[] = prev ? [prev] : [];
    replaced.push(
      ...this.markRemovedStreams(prev || fromEl, toEl, fullRoot || toEl, extraRoots),
    );
    this.mergeSkipped(prev, toEl);
    toEl = this.fillSkipped(toEl, replacedPending);
    const skippedMagicIds = new Set(
      this.all(toEl, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`).map(
        (el) => el.getAttribute(PHX_MAGIC_ID)!,
      ),
    );
    const toElKeys = new Set<string>();
    this.all(toEl, `[id], [${PHX_MAGIC_ID}]`).forEach((el) => {
      if (el.id) toElKeys.add(el.id);
      const magic = el.getAttribute(PHX_MAGIC_ID);
      if (magic) toElKeys.add(magic);
    });
    for (const [descEl, descPending] of Array.from(this.patches)) {
      if (descEl === fromEl || !fromEl.contains(descEl)) continue;
      if (this.isProtectedFromSubsumption(descEl, fromEl, skippedMagicIds)) {
        continue;
      }
      const key = this.keyOf(descEl);
      const magic = descEl.getAttribute(PHX_MAGIC_ID);
      if (!((key && toElKeys.has(key)) || (magic && toElKeys.has(magic)))) {
        continue;
      }
      this.mergeSkipped(descPending, toEl);
      this.patches.delete(descEl);
      replaced.push(descPending);
    }
    // Pending attrs (`data-phx-ref-*`) and loading classes (`phx-*-loading`)
    // belong to the live DOM's in-flight interaction state, never to the held
    // server snapshot.
    PHX_PENDING_ATTRS.forEach((attr) => toEl.removeAttribute(attr));
    PHX_EVENT_CLASSES.forEach((name) => DOM.removeClass(toEl, name));
    this.patches.set(fromEl, toEl);
    this.magicIds = null;
    return replaced;
  }

  /**
   * Resolves any `data-phx-skip` placeholders in `toEl` whose `PHX_MAGIC_ID`
   * still has an unapplied update in another pending patch, queued stream item,
   * or `replacedPending` tree. Fast-paths in O(1) via `getMagicIds()` when no
   * non-skipped magic IDs are pending.
   */
  private fillSkipped(
    toEl: Element,
    replacedPending: Element[] = [],
  ): Element {
    const hasPendingMagic =
      (this.patches.size > 0 || this.streams.size > 0) &&
      this.getMagicIds().size > 0;
    if (!hasPendingMagic && replacedPending.length === 0) {
      return toEl;
    }
    const skipped = this.all(toEl, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`);
    for (const placeholder of skipped) {
      const magicId = placeholder.getAttribute(PHX_MAGIC_ID)!;
      const stolen = this.takeSkippedUpdate(magicId, replacedPending, true);
      if (!stolen) continue;
      if (placeholder === toEl) {
        toEl = stolen;
      } else {
        placeholder.replaceWith(stolen);
      }
    }
    return toEl;
  }

  private isProtectedFromSubsumption(
    el: Element,
    ancestor: Element,
    skippedMagicIds: Set<string>,
  ): boolean {
    // Check strict ancestors between `el` and `ancestor` (if `el` itself is
    // skipped in `toEl`, `mergeSkipped(descPending, toEl)` already folded it in).
    for (let node: Element | null = this.parentOnPage(el); node && node !== ancestor; ) {
      if (node.matches(this.streamSelector)) return true;
      if (DOM.isIgnored(node, this.phxUpdate)) return true;
      const magic = node.getAttribute(PHX_MAGIC_ID);
      if (magic && skippedMagicIds.has(magic)) return true;
      node = this.parentOnPage(node);
    }
    return false;
  }

  componentCIDsIn(root: Element): number[] {
    const cids: number[] = [];
    this.all(
      root,
      `[${PHX_VIEW_REF}="${this.viewEl.id}"][${PHX_COMPONENT}]`,
    ).forEach((el) => {
      const cid = parseInt(el.getAttribute(PHX_COMPONENT)!, 10);
      if (!Number.isNaN(cid) && !cids.includes(cid)) cids.push(cid);
    });
    return cids;
  }

  /**
   * Whether `el` itself has an active lock.
   *
   * Note: `View.releaseRefs` always strips `PHX_REF_LOCK` from resolved
   * elements before flushing pending patches, so we never match against a bare
   * numeric `undoRef` (which would falsely bypass partial `onlyEls` unlocks or
   * another LiveView's lock sharing the same numeric ref).
   */
  isLocked(el: Element): boolean {
    return el.hasAttribute(PHX_REF_LOCK);
  }

  /**
   * Returns the nearest locked element within this view (following portal
   * templates), or null if none.
   */
  lockedAncestor(el: Element, includeSelf = false): Element | null {
    let node: Element | null = includeSelf ? el : this.parentOnPage(el);
    while (node) {
      if (this.isLocked(node)) return node;
      if (node === this.viewEl) break;
      node = this.parentOnPage(node);
    }
    return null;
  }

  isHeld(el: Element): boolean {
    return this.lockedAncestor(el, false) !== null;
  }

  /**
   * Returns all elements matching `selector` in `root`, including inside
   * `<template phx-portal>` fragments.
   */
  all(root: Root, selector: string): Element[] {
    const matches: Element[] = [];
    if (root instanceof Element && root.matches(selector)) {
      matches.push(root);
    }
    DOM.all(root, selector, (el) => matches.push(el));
    DOM.all(root, `template[${PHX_PORTAL}]`, (tpl) => {
      if (DOM.isPortalTemplate(tpl)) {
        matches.push(...this.all(tpl.content, selector));
      }
    });
    return matches;
  }

  /**
   * Copies non-skipped `PHX_MAGIC_ID` elements from `prev` into any matching
   * `PHX_SKIP` placeholders in `next`.
   *
   * Imagine the following DOM and sequence of events:
   *   `<div id="box" data-phx-ref-lock="1"><div data-phx-m="5">v0</div></div>`
   *   1. Diff 1 updates component `m="5"` to `v1`. `Rendered` emits the full
   *      `v1` markup and clears `rendered.newRender = false`. Because `#box` is
   *      locked, `v1` is held in `patches.get(#box)` — never applied to the DOM.
   *   2. Diff 2 changes a sibling inside `#box` but does NOT change `m="5"`.
   *      `Rendered` assumes the DOM already has `v1`, so it emits
   *      `<div data-phx-m="5" data-phx-skip></div>`.
   *   3. If we simply replaced `patches.get(#box)` with Diff 2's `toEl`, `v1`
   *      would be lost forever and `#box` would still show `v0` on unlock.
   *      `mergeSkipped` splices `v1` from `prev` into `next`'s placeholder.
   */
  mergeSkipped(prev: Element | undefined, next: Element) {
    if (!prev) return;
    const skipped = this.all(next, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`);
    if (skipped.length === 0) return;
    const held = new Map<string, Element>();
    this.all(prev, `[${PHX_MAGIC_ID}]:not([${PHX_SKIP}])`).forEach((el) => {
      held.set(el.getAttribute(PHX_MAGIC_ID)!, el);
    });
    if (held.size === 0) return;
    skipped.forEach((el) => {
      const content = held.get(el.getAttribute(PHX_MAGIC_ID)!);
      if (content) {
        if (el === next) return;
        el.replaceWith(content);
      }
    });
  }

  private getMagicIds(): Set<string> {
    if (!this.magicIds) {
      const ids = new Set<string>();
      const selector = `[${PHX_MAGIC_ID}]:not([${PHX_SKIP}])`;
      for (const root of this.pendingRoots()) {
        this.all(root, selector).forEach((el) => {
          ids.add(el.getAttribute(PHX_MAGIC_ID)!);
        });
      }
      this.magicIds = ids;
    }
    return this.magicIds;
  }

  /**
   * Steals an unapplied non-skipped `PHX_MAGIC_ID` subtree out of a pending
   * patch, queued stream item, or `extraRoots` (trees replaced earlier in the
   * same morph) when that component shows up with `data-phx-skip` on an
   * unlocked branch.
   *
   * Imagine the following DOM and sequence of events:
   *   `<div id="locked" data-phx-ref-lock="1"><div id="c" data-phx-m="7">v0</div></div>`
   *   `<div id="open"></div>`
   *   1. Diff 1 updates `#c` (`m="7"`) to `v1` while `#c` is inside `#locked`.
   *      `Rendered` marks `m="7"` as up-to-date and `#locked` holds `v1`.
   *   2. Diff 2 moves `#c` from `#locked` into `#open` without changing `#c`'s
   *      assigns, so `#open`'s `toEl` contains `<div id="c" data-phx-m="7" data-phx-skip>`.
   *   3. Morphdom moves the live `#c` (still showing `v0`!) into `#open` and
   *      sees `data-phx-skip`. Without `takeSkippedUpdate`, `#c` would stay
   *      stuck at `v0` even though it is now unlocked. Stealing `v1` from
   *      `#locked`'s pending patch (or from `replacedPending`, if `#locked`
   *      was already overwritten earlier in Diff 2) lets `#open` morph `#c` to
   *      `v1` immediately, leaving a `data-phx-skip` placeholder behind.
   */
  takeSkippedUpdate(
    magicId: string,
    extraRoots: Element[] = [],
    cloneRootMatch = false,
  ): Element | null {
    const hasPending = this.patches.size > 0 || this.streams.size > 0;
    if (!hasPending && extraRoots.length === 0) {
      return null;
    }
    const inPending = hasPending && this.getMagicIds().has(magicId);
    if (!inPending && extraRoots.length === 0) {
      return null;
    }
    const selector = `[${PHX_MAGIC_ID}="${CSS.escape(magicId)}"]:not([${PHX_SKIP}])`;
    const search = (root: Element, canCloneRoot: boolean): Element | null => {
      const found = this.all(root, selector)[0];
      if (!found) return null;
      if (found !== root) {
        const placeholder = found.cloneNode(false) as Element;
        placeholder.setAttribute(PHX_SKIP, "");
        found.replaceWith(placeholder);
        return found;
      }
      return canCloneRoot ? (found.cloneNode(true) as Element) : found;
    };
    if (inPending) {
      for (const root of this.pendingRoots()) {
        const found = search(root, cloneRootMatch);
        if (found) {
          this.magicIds = null;
          return found;
        }
      }
    }
    for (const root of extraRoots) {
      const found = search(root, false);
      if (found) return found;
    }
    return null;
  }

  /**
   * Extracts stream operations from `root` using `<template data-phx-stream-id>`
   * markers emitted by `Rendered.comprehensionToBuffer`.
   *
   * Why markers? LiveView's wire format sends stream ops separately from HTML
   * (keyed by an opaque stream `ref` string, NOT the container's DOM ID), and
   * a delete-only or reset-only stream emits zero `<li>` elements in the HTML.
   * Emitting a tiny `<template data-phx-stream-id="ref">` inside the stream's
   * comprehension tells us *which* container element owns *which* stream op
   * even when there are no inserted children — with zero server changes.
   *
   * Strips the markers and any matched stream item children from `root`,
   * leaving only non-stream children (such as CSS `:only-child` empty-state
   * rows) for normal morphdom reconciliation.
   */
  extractStreams(
    root: Root,
    rawStreams: Set<any>,
  ): { byContainer: Map<string, StreamOp[]>; unattached: any[] } {
    const byContainer = new Map<string, StreamOp[]>();
    if (rawStreams.size === 0) return { byContainer, unattached: [] };

    const rawByRef = new Map<string, any>();
    rawStreams.forEach((stream) => rawByRef.set(String(stream[0]), stream));
    const usedRefs = new Set<string>();

    const markers = this.all(root, `[${PHX_STREAM_ID}]`);
    // Deduplicate `(container, ref)` pairs: two disjoint comprehensions of the
    // same stream inside one container emit two markers with the same `ref`.
    // The first pass already extracts all matching children from `container`;
    // emitting a second op for the same `(container, ref)` would run a second
    // empty `reset` that wipes out the items just extracted by the first.
    const seenByContainer = new Map<Element, Set<string>>();
    for (const marker of markers) {
      const ref = decodeURIComponent(marker.getAttribute(PHX_STREAM_ID)!);
      const container = marker.parentElement;
      marker.remove();
      const raw = rawByRef.get(ref);
      if (!raw || !container || !container.id) continue;
      let seenRefs = seenByContainer.get(container);
      if (!seenRefs) {
        seenRefs = new Set();
        seenByContainer.set(container, seenRefs);
      }
      if (seenRefs.has(ref)) continue;
      seenRefs.add(ref);
      usedRefs.add(ref);

      const [_ref, rawInserts, rawDeletes, rawReset] = raw;
      // rawInserts is newest-first; iterating in order lets the earliest insert's
      // placement/limit options win when the same ID was inserted twice.
      const optsById = new Map<string, StreamInsertOp>();
      for (const [id, at, limit, updateOnly] of rawInserts) {
        optsById.set(id, {
          id,
          at,
          limit: limit ?? null,
          updateOnly: !!updateOnly,
        });
      }

      const inserts: StreamInsertOp[] = [];
      const items = new Map<string, Element>();
      for (const child of Array.from(container.children)) {
        const opt = child.id ? optsById.get(child.id) : undefined;
        if (opt) {
          inserts.push(opt);
          // A deletion on the source stream in this same diff may discard the
          // only pending copy of a deferred edit. Resolve skipped components
          // before queueing either stream.
          items.set(child.id, this.fillSkipped(child));
          child.remove();
        }
      }

      const op: StreamOp = {
        ref,
        inserts,
        deleteIds: Array.from(rawDeletes),
        reset: rawReset !== undefined,
        items,
      };
      const list = byContainer.get(container.id) || [];
      list.push(op);
      byContainer.set(container.id, list);
    }

    const unattached: any[] = [];
    rawStreams.forEach((stream) => {
      if (!usedRefs.has(String(stream[0]))) unattached.push(stream);
    });

    return { byContainer, unattached };
  }

  /**
   * Appends a stream operation to the pending queue for `containerId`,
   * returning any previously queued item elements that were overwritten,
   * deleted, or cleared by a reset so callers can report never-shown removed
   * LiveComponents to the server.
   *
   * Two subtle rules for `reset`:
   * 1. Multi-stream containers: a real server reset (`op.ref !== ""`) only
   *    clears previously queued ops/items belonging to `op.ref`, leaving other
   *    streams sharing the same container intact. A synthetic reset from
   *    `markRemovedStreams` (`op.ref === ""`) clears all refs.
   * 2. `update_only: true` on reset: in LiveView, `stream_insert(...,
   *    update_only: true)` after `reset: true` keeps an item only if it existed
   *    *before* the reset (e.g. via prior queued inserts). In that case we keep
   *    earlier ops in `pending.ops` so `simulateStream` knows the pre-reset ID
   *    set when replaying.
   */
  queueStream(containerId: string, op: StreamOp): Element[] {
    this.magicIds = null;
    const dropped: Element[] = [];
    let pending = this.streams.get(containerId);
    if (!pending) {
      pending = { ops: [], items: new Map(), itemRefs: new Map() };
      this.streams.set(containerId, pending);
    }

    if (op.reset) {
      const hasUpdateOnly = op.inserts.some((ins) => ins.updateOnly);
      if (op.ref === "") {
        // Synthetic whole-container reset: clear all refs.
        pending.items.forEach((prevEl, id) => {
          const nextEl = op.items.get(id);
          if (nextEl) this.mergeSkipped(prevEl, nextEl);
          dropped.push(prevEl);
        });
        pending.ops = hasUpdateOnly ? [...pending.ops, op] : [op];
        pending.items = new Map(op.items);
        pending.itemRefs = new Map();
        op.items.forEach((_el, id) => pending!.itemRefs.set(id, op.ref));
      } else {
        // Keep the full operation history until the locked container replays:
        // a limit's effect on a shared container can depend on earlier inserts
        // and updates across stream refs, even ops without their own limit.
        pending.ops.push(op);
        for (const [id, prevEl] of Array.from(pending.items)) {
          if (pending.itemRefs.get(id) === op.ref) {
            const nextEl = op.items.get(id);
            if (nextEl) this.mergeSkipped(prevEl, nextEl);
            pending.items.delete(id);
            pending.itemRefs.delete(id);
            dropped.push(prevEl);
          }
        }
        op.items.forEach((el, id) => {
          const prevEl = pending!.items.get(id);
          if (prevEl) {
            this.mergeSkipped(prevEl, el);
            dropped.push(prevEl);
          }
          pending!.items.set(id, el);
          pending!.itemRefs.set(id, op.ref);
        });
      }
    } else {
      pending.ops.push(op);
      for (const id of op.deleteIds) {
        if (!op.items.has(id)) {
          const prevEl = pending.items.get(id);
          if (prevEl) {
            dropped.push(prevEl);
            pending.items.delete(id);
            pending.itemRefs.delete(id);
          }
        }
      }
      op.items.forEach((el, id) => {
        const prevEl = pending!.items.get(id);
        if (prevEl) {
          this.mergeSkipped(prevEl, el);
          dropped.push(prevEl);
        }
        pending!.items.set(id, el);
        pending!.itemRefs.set(id, op.ref);
      });
    }

    return dropped;
  }

  /**
   * Simulates a sequence of stream operations on an ordered list of existing
   * stream item IDs (excluding non-stream children like empty-state rows).
   *
   * Why a pure ID-array simulation instead of mutating DOM nodes directly?
   * 1. When a stream is locked across multiple diffs (e.g. insert at 0, update
   *    an item, delete another, apply a negative limit, then reset), replaying
   *    the queued `StreamOp[]` against the container's *current* live stream IDs
   *    computes the exact final order, survivors, and `touched` set in one pass.
   * 2. Untouched rows (not in `touched`) are never re-morphed or destroyed, so
   *    their client state and hooks stay intact.
   * 3. The exact same simulator handles normal unlocked stream updates too (a
   *    1-op list), eliminating duplicate stream ordering/limiting logic.
   *
   * Uses a companion `idSet` for O(1) membership checks and a reversed `front`
   * buffer for O(1) batch `at: 0` prepends so bulk inserts (e.g. 8,000 rows)
   * stay O(N) rather than O(N^2).
   */
  static simulateStream(
    initialIds: string[],
    ops: StreamOp[],
    mergedItems?: Map<string, Element>,
    initialRefById?: Map<string, string>,
  ): StreamSimulation {
    let ids = initialIds.slice();
    const idSet = new Set<string>(ids);
    const touched = new Set<string>();
    const refById = new Map<string, string>(initialRefById || []);
    const items = new Map<string, Element>(mergedItems || []);

    // Reversed buffer of consecutive `at === 0` prepends (flushed before any
    // non-0 insertion, limit, delete, reset, or end of simulation).
    let front: string[] = [];
    const flushFront = () => {
      if (front.length > 0) {
        front.reverse();
        ids = front.concat(ids);
        front = [];
      }
    };

    for (const op of ops) {
      let prevIds: Set<string> | null = null;
      if (op.reset) {
        flushFront();
        if (op.ref === "") {
          prevIds = new Set(ids);
          ids = [];
          idSet.clear();
          touched.clear();
          refById.clear();
        } else {
          // Only reset items belonging to `op.ref` so independent streams
          // sharing one container do not wipe each other.
          prevIds = new Set<string>();
          const kept: string[] = [];
          for (const id of ids) {
            if (refById.get(id) === op.ref) {
              prevIds.add(id);
              idSet.delete(id);
              touched.delete(id);
              refById.delete(id);
            } else {
              kept.push(id);
            }
          }
          ids = kept;
        }
      }
      if (op.deleteIds.length > 0) {
        flushFront();
        const del = new Set(op.deleteIds);
        ids = ids.filter((id) => !del.has(id));
        del.forEach((id) => {
          idSet.delete(id);
          touched.delete(id);
          refById.delete(id);
        });
      }
      if (!mergedItems) {
        op.items.forEach((el, id) => items.set(id, el));
      }
      for (const { id, at, limit, updateOnly } of op.inserts) {
        if (idSet.has(id)) {
          touched.add(id);
          refById.set(id, op.ref);
        } else if (!updateOnly || prevIds?.has(id)) {
          if (at === 0 && limit === null) {
            front.push(id);
          } else {
            flushFront();
            if (at === 0) {
              ids.unshift(id);
            } else if (at === -1 || at >= ids.length) {
              ids.push(id);
            } else {
              ids.splice(at, 0, id);
            }
          }
          idSet.add(id);
          touched.add(id);
          refById.set(id, op.ref);
          if (limit !== null) {
            if (limit < 0 && ids.length > -limit) {
              const evicted = ids.slice(0, ids.length + limit);
              ids = ids.slice(ids.length + limit);
              for (const evId of evicted) {
                idSet.delete(evId);
                touched.delete(evId);
                refById.delete(evId);
              }
            } else if (limit >= 0 && ids.length > limit) {
              const evicted = ids.slice(limit);
              ids = ids.slice(0, limit);
              for (const evId of evicted) {
                idSet.delete(evId);
                touched.delete(evId);
                refById.delete(evId);
              }
            }
          }
        }
      }
    }

    flushFront();
    return { ids, touched, refById, items };
  }

  /**
   * Returns the pending element(s) for a LiveComponent CID if it currently
   * lives inside any pending patch or queued stream item.
   *
   * Why update *every* matching occurrence instead of stopping at the first?
   * Imagine the following DOM and sequence of events:
   *   `<div id="outer"><div id="inner"><div data-phx-component="1">v0</div></div></div>`
   *   1. `#inner` is locked. Diff 1 changes CID 1 to `v1` -> held in
   *      `patches.get(#inner)`.
   *   2. `#outer` is also locked, and a full diff updates `#outer` while
   *      `#inner` stays protected (e.g., `#inner` is inside a stream item or
   *      a separate locked branch). Both pending trees can reference CID 1.
   *   3. A targeted component-only diff updates CID 1 to `v2`.
   *   If `replace` only updated the first match (`#inner`) and left the outer
   *   pending tree at `v1`, then unlocking `#outer` later would overwrite `v2`
   *   with stale `v1`. Updating every occurrence keeps all pending trees in sync.
   */
  findComponent(cid: number): {
    el: Element;
    replace: (next: Element) => void;
  } | null {
    if (this.patches.size === 0 && this.streams.size === 0) return null;
    const selector = `[${PHX_VIEW_REF}="${this.viewEl.id}"][${PHX_COMPONENT}="${cid}"]`;
    const matches: Array<{
      el: Element;
      apply: (next: Element) => void;
    }> = [];
    for (const [liveEl, root] of this.patches) {
      const found = this.all(root, selector)[0];
      if (found) {
        matches.push({
          el: found,
          apply: (next: Element) => {
            if (found === root) {
              this.patches.set(liveEl, next);
            } else {
              found.replaceWith(next);
            }
          },
        });
      }
    }
    for (const pending of this.streams.values()) {
      for (const [id, item] of pending.items) {
        const found = this.all(item, selector)[0];
        if (found) {
          matches.push({
            el: found,
            apply: (next: Element) => {
              if (found === item) {
                pending.items.set(id, next);
              } else {
                found.replaceWith(next);
              }
            },
          });
        }
      }
    }
    if (matches.length === 0) return null;
    return {
      el: matches[0].el,
      replace: (next: Element) => {
        for (const m of matches) {
          this.mergeSkipped(m.el, next);
        }
        matches.forEach((m, i) => {
          m.apply(i === 0 ? next : (next.cloneNode(true) as Element));
        });
        this.magicIds = null;
      },
    };
  }

  /**
   * Finds a LiveComponent CID living inside a parked subtree (for example, a
   * nested card inside an unchanged wrapper component that was parked while
   * waiting for a locked destination — the pending tree only has a skipped
   * placeholder for the wrapper, while the card itself is inside `parked`).
   */
  findComponentInParked(cid: number): Element | null {
    if (this.parked.size === 0) return null;
    const selector = `[${PHX_VIEW_REF}="${this.viewEl.id}"][${PHX_COMPONENT}="${cid}"]`;
    return this.findInParked(selector)[0] || null;
  }

  hasComponent(cid: number): boolean {
    return (
      this.findComponent(cid) !== null ||
      this.findComponentInParked(cid) !== null
    );
  }

  /**
   * Checks whether a live element `liveEl` inside a locked ancestor `lock` is
   * still alive on the server even though it does not appear directly in
   * `patches.get(lock)`.
   *
   * Imagine the following DOM and sequence of events:
   *   `<div id="locked" data-phx-ref-lock="1">`
   *     `<ul id="items" phx-update="stream">`
   *       `<li id="item-1"><div data-phx-component="2">v0</div></li>`
   *     `</ul>`
   *   `</div>`
   *   1. Diff 1 updates an unrelated header inside `#locked`. Because `#items`
   *      is a stream, the server's `toEl` for `#locked` renders an *empty*
   *      `<ul id="items" phx-update="stream"></ul>` (existing stream rows are
   *      never re-sent).
   *   2. Diff 2 is a component-only diff for CID 2 (`v1`).
   *   3. `View.patchPendingComponent` looks for CID 2 inside `patches.get(#locked)`
   *      and doesn't find it! Normally, absence from `patches.get(#locked)` means
   *      Diff 1 removed CID 2 from `#locked` (so we should drop Diff 2 and call
   *      `rendered.resetRender(2)`).
   *   4. Here, however, CID 2 is still alive because it sits inside `#items` (a
   *      stream container that *is* still present in `patches.get(#locked)`).
   *      The same holds if an ancestor between `liveEl` and `lock` has
   *      `phx-update="ignore"` or is represented as `data-phx-skip` in
   *      `patches.get(#locked)`.
   */
  isProtectedInLockedAncestor(liveEl: Element, lock: Element): boolean {
    const pending = this.patches.get(lock);
    if (!pending) return true;
    for (let node: Element | null = liveEl; node && node !== lock; ) {
      if (node.matches(this.streamSelector)) {
        // Alive unless the stream container itself was removed from pending(lock)
        if (node.id && this.all(pending, `#${CSS.escape(node.id)}`).length > 0) {
          return true;
        }
      }
      if (DOM.isIgnored(node, this.phxUpdate)) {
        return true;
      }
      const magicId = node.getAttribute(PHX_MAGIC_ID);
      if (
        magicId &&
        this.all(
          pending,
          `[${PHX_MAGIC_ID}="${CSS.escape(magicId)}"][${PHX_SKIP}]`,
        ).length > 0
      ) {
        return true;
      }
      node = this.parentOnPage(node);
    }
    return false;
  }

  /** Key used for parking/restoring elements across pending boundaries. */
  keyOf(el: Element): string | null {
    if (DOM.private(el, "clientsideIdAttribute")) {
      return el.getAttribute(PHX_MAGIC_ID);
    }
    return el.id || el.getAttribute(PHX_MAGIC_ID);
  }

  /**
   * Collects all element IDs and `PHX_MAGIC_ID`s currently referenced by
   * *reachable* pending patches and queued stream items, and drops any
   * unreachable detached pending patches.
   *
   * ## Why fixed-point reachability is needed
   *
   * Imagine two different scenarios where a locked element `#box` becomes
   * detached (`!box.isConnected`) during a diff:
   *
   * Scenario A — Genuinely removed while locked:
   *   `<div id="wrap"><div id="box" data-phx-ref-lock="1">v0</div></div>`
   *   1. Diff 1 updates `#box` to `v1` -> `patches.set(#box, toEl_v1)`.
   *   2. Diff 2 removes `#box` from `#wrap` (`#wrap` is unlocked, so morphdom
   *      detaches `#box`).
   *   Notice that `toEl_v1` in `patches.get(#box)` STILL has `id="box"`! If we
   *   blindly treated every entry in `this.patches` as a root of `refs`, `#box`
   *   would keep *itself* alive in `parked` forever — a self-referential leak!
   *
   * Scenario B — Detached locked element that moved into *another* lock:
   *   `<div id="a"><div id="box" data-phx-ref-lock="1">v0</div></div>`
   *   `<div id="b" data-phx-ref-lock="2"></div>`
   *   1. Diff 1 updates `#box` to `v1` -> `patches.set(#box, toEl_v1)`.
   *   2. Diff 2 moves `#box` from unlocked `#a` into locked `#b`.
   *      Morphdom detaches `#box` from `#a`, while `#b` (still connected!)
   *      holds a `toEl` that references `id="box"`.
   *
   * Starting from *connected* patches/streams and expanding to detached patches
   * only when the detached element (or one of its parked ancestors) is already
   * in `refs` keeps Scenario B alive (along with anything `toEl_v1` references)
   * while cleanly dropping and discarding Scenario A.
   */
  reachablePending(pendingRemoved: Iterable<Element> = []): {
    refs: Set<string>;
    dropped: Element[];
  } {
    const refs = new Set<string>();
    const addKeysFrom = (root: Element) => {
      this.all(root, `[id], [${PHX_MAGIC_ID}]`).forEach((el) => {
        if (el.id) refs.add(el.id);
        const magic = el.getAttribute(PHX_MAGIC_ID);
        if (magic) refs.add(magic);
      });
    };

    const visitedPatches = new Set<Element>();
    const detachedPatches: [Element, Element][] = [];
    for (const [liveEl, root] of this.patches) {
      if (liveEl.isConnected) {
        visitedPatches.add(liveEl);
        addKeysFrom(root);
      } else {
        detachedPatches.push([liveEl, root]);
      }
    }

    const visitedStreams = new Set<string>();
    const detachedStreams: [string, PendingStream][] = [];
    for (const [containerId, pending] of this.streams) {
      const byId = document.getElementById(containerId);
      const live =
        (byId && this.view.ownsElement(byId) ? byId : null) ||
        (!this.viewEl.isConnected
          ? this.viewEl.querySelector(`#${CSS.escape(containerId)}`)
          : null);
      if (live) {
        visitedStreams.add(containerId);
        for (const item of pending.items.values()) addKeysFrom(item);
      } else {
        detachedStreams.push([containerId, pending]);
      }
    }

    // Collect candidate detached containers (already parked or about to be
    // parked in the current discard batch) so a stream container living inside
    // a parked `data-phx-skip` subtree stays reachable as long as its parked
    // ancestor is referenced.
    const parkedRoots = new Set<Element>();
    for (const el of this.parked.values()) parkedRoots.add(el);
    for (const el of pendingRemoved) {
      if (!el.isConnected) parkedRoots.add(el);
    }

    // Fixed-point: a detached locked element (or stream container inside a
    // parked subtree) that moved into another locked element stays reachable
    // while its ancestor is in `refs`.
    const isReferencedOrNested = (el: Element): boolean => {
      for (let node: Element | null = el; node; node = node.parentElement) {
        const key = this.keyOf(node);
        const magic = node.getAttribute(PHX_MAGIC_ID);
        if ((key && refs.has(key)) || (magic && refs.has(magic))) return true;
      }
      return false;
    };
    const isContainerInReachableDetached = (containerId: string): boolean => {
      if (refs.has(containerId)) return true;
      if (parkedRoots.size === 0) return false;
      const selector = `#${CSS.escape(containerId)}`;
      for (const root of parkedRoots) {
        const match =
          root.id === containerId ? root : this.all(root, selector)[0];
        if (match && isReferencedOrNested(match)) return true;
      }
      return false;
    };

    let grew = true;
    while (grew && (detachedPatches.length > 0 || detachedStreams.length > 0)) {
      grew = false;
      for (const [liveEl, root] of detachedPatches) {
        if (visitedPatches.has(liveEl)) continue;
        if (isReferencedOrNested(liveEl)) {
          visitedPatches.add(liveEl);
          addKeysFrom(root);
          grew = true;
        }
      }
      for (const [containerId, pending] of detachedStreams) {
        if (visitedStreams.has(containerId)) continue;
        if (isContainerInReachableDetached(containerId)) {
          visitedStreams.add(containerId);
          for (const item of pending.items.values()) addKeysFrom(item);
          grew = true;
        }
      }
    }

    const dropped: Element[] = [];
    for (const [liveEl, root] of detachedPatches) {
      if (!visitedPatches.has(liveEl)) {
        this.patches.delete(liveEl);
        this.magicIds = null;
        dropped.push(root);
      }
    }
    // Prune any queued stream whose container disappeared from both the live
    // DOM and all reachable pending/parked subtrees, so recreating an empty
    // container with the same ID later cannot resurrect stale rows and any
    // LiveComponents queued inside those rows are reported destroyed.
    for (const [containerId, pending] of detachedStreams) {
      if (!visitedStreams.has(containerId)) {
        this.streams.delete(containerId);
        this.magicIds = null;
        for (const item of pending.items.values()) dropped.push(item);
      }
    }
    return { refs, dropped };
  }

  /** Collects all keys currently referenced in pending patches and stream items. */
  referencedKeys(): Set<string> {
    return this.reachablePending().refs;
  }

  park(el: Element) {
    const key = this.keyOf(el);
    if (!key) return;
    el.remove();
    this.parked.set(key, el);
    const magic = el.getAttribute(PHX_MAGIC_ID);
    if (magic && magic !== key) this.parked.set(magic, el);
  }

  /**
   * Restores a previously parked live element matching `el`'s ID or magic ID.
   *
   * Checks both top-level parked entries and descendants of parked subtrees:
   * imagine a parent `#p` and its child `#c` both moved into a locked region
   * (so `#p` was parked as a whole subtree, carrying `#c` inside it), and then
   * a later diff moves `#c` out to an unlocked parent while `#p` stays parked.
   * Finding `#c` inside `#p` and detaching it lets `#c` keep its live DOM node
   * and hook state on the unlocked branch.
   */
  takeParked(el: Element): Element | null {
    if (this.parked.size === 0) return null;
    const key = this.keyOf(el);
    const magic = el.getAttribute(PHX_MAGIC_ID);
    const direct =
      (key && this.parked.get(key)) || (magic && this.parked.get(magic)) || null;
    if (direct) {
      this.deleteParked(direct);
      return direct;
    }
    // Also check descendants of parked subtrees in case a child moved out of a
    // parked parent independently.
    const selectors: string[] = [];
    if (el.id) selectors.push(`#${CSS.escape(el.id)}`);
    if (magic) selectors.push(`[${PHX_MAGIC_ID}="${CSS.escape(magic)}"]`);
    if (selectors.length === 0) return null;
    const found = this.findInParked(selectors.join(","))[0] || null;
    if (found) found.remove();
    return found;
  }

  private deleteParked(el: Element) {
    for (const [k, v] of this.parked) {
      if (v === el) this.parked.delete(k);
    }
  }

  /**
   * Finds `el` or its outermost descendants whose keys are in `refs`, detaching
   * and parking them so they survive removal of an unreferenced wrapper.
   */
  parkReferenced(el: Element, refs: Set<string>): boolean {
    if (refs.size === 0) return false;
    const key = this.keyOf(el);
    const magic = el.getAttribute(PHX_MAGIC_ID);
    if ((key && refs.has(key)) || (magic && refs.has(magic))) {
      this.park(el);
      return true;
    }
    for (const child of Array.from(el.children)) {
      this.parkReferenced(child, refs);
    }
    return false;
  }

  /**
   * Discards any parked elements whose keys are no longer referenced by any
   * pending patch or queued stream item.
   */
  gcParked(onDiscard: (el: Element) => void, knownRefs?: Set<string>) {
    if (this.parked.size === 0) return;
    const refs = knownRefs ?? this.referencedKeys();
    const seen = new Set<Element>();
    for (const el of this.parked.values()) {
      if (seen.has(el)) continue;
      seen.add(el);
      const key = this.keyOf(el);
      const magic = el.getAttribute(PHX_MAGIC_ID);
      if ((key && refs.has(key)) || (magic && refs.has(magic))) continue;
      this.deleteParked(el);
      onDiscard(el);
    }
  }

  /**
   * Returns live elements with pending patches that are no longer held by any
   * lock, ordered outermost-first so an outer patch subsumes inner ones.
   */
  readyPatches(): Element[] {
    if (this.patches.size === 0) return [];
    const ready: Element[] = [];
    for (const el of this.patches.keys()) {
      if (!el.isConnected) continue;
      if (!this.lockedAncestor(el, true)) {
        ready.push(el);
      }
    }
    ready.sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
    return ready;
  }

  /** Finds elements matching `selector` inside all parked subtrees. */
  findInParked(selector: string): Element[] {
    if (this.parked.size === 0) return [];
    const seen = new Set<Element>();
    const results: Element[] = [];
    for (const el of this.parked.values()) {
      if (seen.has(el)) continue;
      seen.add(el);
      results.push(...this.all(el, selector));
    }
    return results;
  }

  /**
   * Injects a synthetic `reset: true` into a stream's pending queue when that
   * stream container existed in `prev` (the frozen DOM or previous pending
   * `toEl`) and is absent from `next`.
   *
   * Imagine the following DOM and sequence of events:
   *   `<div id="locked" data-phx-ref-lock="1">`
   *     `<ul id="feed" phx-update="stream"><li id="feed-1">old</li></ul>`
   *   `</div>`
   *   1. Diff 1 hides `#feed` (`:if={@show}` becomes `false`). Because `#locked`
   *      is frozen, `#feed` and `#feed-1` remain on the live DOM.
   *   2. Diff 2 shows `#feed` again (`:if={@show}` becomes `true`) and streams
   *      a single new item `#feed-2` (no explicit `reset: true` on the wire
   *      because on the server `#feed` was freshly mounted!).
   *   3. `#locked` unlocks. Morphdom matches the live `<ul id="feed">` (which
   *      still contains `#feed-1`!) against Diff 2's `<ul id="feed">`.
   *      Without the synthetic `reset: true` queued in step 1, `applyStream`
   *      would append `#feed-2` next to stale `#feed-1`.
   *
   * Three cases where absence from `next` does NOT mean the stream was removed:
   * - The stream moved out of `#locked` to another part of the same diff
   *   (`fullRoot` still contains `#feed`).
   * - The stream moved inside a newly inserted stream row in the same diff
   *   (`extraRoots` — because `extractStreams` already pulled those stream rows
   *   out of `fullRoot` before morphdom ran!).
   * - The stream lives inside a `data-phx-skip` component or `phx-update="ignore"`
   *   ancestor in `next`, `fullRoot`, or `extraRoots`.
   */
  private markRemovedStreams(
    prev: Element,
    next: Element,
    fullRoot: Element,
    extraRoots: Iterable<Element> = [],
  ): Element[] {
    const prevStreams = this.all(prev, this.streamSelector);
    if (prevStreams.length === 0) return [];
    const searchRoots: Element[] = [next];
    if (fullRoot !== next) searchRoots.push(fullRoot);
    for (const extra of extraRoots) searchRoots.push(extra);

    const nextIds = new Set<string>();
    const skippedMagicIds = new Set<string>();
    for (const root of searchRoots) {
      for (const el of this.all(root, this.streamSelector)) {
        if (el.id) nextIds.add(el.id);
      }
      for (const el of this.all(root, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`)) {
        skippedMagicIds.add(el.getAttribute(PHX_MAGIC_ID)!);
      }
    }
    const isSkippedInNext = (el: Element): boolean => {
      for (let node: Element | null = el; node && node !== prev; ) {
        if (
          node !== el &&
          node.matches(this.streamSelector) &&
          node.id &&
          nextIds.has(node.id)
        ) {
          return true;
        }
        const magic = node.getAttribute(PHX_MAGIC_ID);
        if (magic && skippedMagicIds.has(magic)) return true;
        if (DOM.isIgnored(node, this.phxUpdate)) return true;
        node = node.parentElement;
      }
      return false;
    };
    const dropped: Element[] = [];
    for (const s of prevStreams) {
      if (s.id && !nextIds.has(s.id) && !isSkippedInNext(s)) {
        dropped.push(
          ...this.queueStream(s.id, {
            ref: "",
            inserts: [],
            deleteIds: [],
            reset: true,
            items: new Map(),
          }),
        );
      }
    }
    return dropped;
  }

  isInsideParked(el: Element): boolean {
    for (const parkedEl of this.parked.values()) {
      if (parkedEl === el || parkedEl.contains(el)) return true;
    }
    return false;
  }

  private *pendingRoots(): Iterable<Element> {
    for (const root of this.patches.values()) yield root;
    for (const pending of this.streams.values()) {
      for (const item of pending.items.values()) yield item;
    }
  }

  private parentOnPage(el: Element): Element | null {
    const portal = el.getAttribute(PHX_TELEPORTED_SRC);
    return portal ? document.getElementById(portal) : el.parentElement;
  }
}
