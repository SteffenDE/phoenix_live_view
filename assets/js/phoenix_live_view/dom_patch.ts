import {
  PHX_COMPONENT,
  PHX_VIEW_REF,
  PHX_PRUNE,
  PHX_ROOT_ID,
  PHX_SESSION,
  PHX_SKIP,
  PHX_STICKY,
  PHX_VIEW_SELECTOR,
  PHX_MAGIC_ID,
  PHX_STATIC,
  PHX_TRIGGER_ACTION,
  PHX_UPDATE,
  PHX_PATCH_FOCUSED,
  PHX_STREAM,
  PHX_STREAM_ID,
  PHX_STREAM_REF,
  PHX_VIEWPORT_TOP,
  PHX_VIEWPORT_BOTTOM,
  PHX_PORTAL,
  PHX_TELEPORTED_REF,
  PHX_TELEPORTED_SRC,
  PHX_RUNTIME_HOOK,
} from "./constants";

import { detectDuplicateIds, detectInvalidStreamInserts } from "./utils";
import DOM from "./dom";
import DOMPostMorphRestorer from "./dom_post_morph_restorer";
import { extractStreams, simulateStream, StreamOp } from "./stream";
import morphdom from "morphdom";
import View from "./view";
import LiveSocket from "./live_socket";
import type ViewClone from "./view_clone";
import ClonePatch, { type ClonePatchCallbacks } from "./clone_patch";
import type ComponentPlaces from "./component_places";

type Stream = Set<any>;
export type StreamTransferState = {
  pendingRemoves: Element[];
  streamRestorables: Map<string, Element>;
  deferredStreamDiscards: Element[];
};
type MorphdomOptions = Parameters<typeof morphdom>[2] & {
  // morphdom's types are outdated
  onBeforeElUpdated: (fromEl: Element, toEl: Element) => boolean | Element;
};
type BeforeUpdatedCallback = (
  fromEl: Element,
  toEl: Element,
  force?: boolean,
) => void;
type AfterAddedCallback = (el: Node) => void;
type AfterUpdatedCallback = (el: Element) => void;
type AfterPhxChildAddedCallback = (el: Element) => void;
type AfterDiscardedCallback = (el: Node) => void;
type AfterTransitionsDiscardedCallback = (els: Element[]) => void;

export default class DOMPatch {
  private view: View;
  private liveSocket: LiveSocket;
  private container: Element;
  private rootID: string;
  private html: string | Node;
  private streams: Stream;
  private streamInserts: Record<string, any>;
  private targetCID: number | null;
  private pendingRemoves: Element[];
  private streamTransfer: StreamTransferState | null;
  private phxRemove: string;
  private targetContainer: Element;
  private beforeUpdatedCallbacks: BeforeUpdatedCallback[];
  private afterAddedCallbacks: AfterAddedCallback[];
  private afterUpdatedCallbacks: AfterUpdatedCallback[];
  private afterPhxChildAddedCallbacks: AfterPhxChildAddedCallback[];
  private afterDiscardedCallbacks: AfterDiscardedCallback[];
  private afterTransitionsDiscardedCallbacks: AfterTransitionsDiscardedCallback[];
  private withChildren: boolean;
  // set if this patch is applied to the copy instead of the page
  private clone: ViewClone | null;
  // whether this patch updates the page from the copy
  private isFromClone: boolean;
  private places: ComponentPlaces | null;
  /** Incoming stream items discarded without mounting (e.g. join stream limit). */
  readonly unmountedDiscarded: Element[] = [];
  /** View-owned CIDs replaced in place on an updated element during this patch. */
  readonly replacedCIDs: number[] = [];

  constructor(
    view: View,
    container: Element,
    html: string | Node,
    streams: Set<Stream>,
    targetCID: number | null,
    opts: {
      withChildren?: boolean;
      clone?: ViewClone;
      isFromClone?: boolean;
      places?: ComponentPlaces;
      streamTransfer?: StreamTransferState;
    } = {},
  ) {
    this.view = view;
    this.liveSocket = view.liveSocket;
    this.container = container;
    this.rootID = view.root.id;
    this.html = html;
    this.streams = streams;
    this.streamInserts = {};
    this.targetCID = targetCID;
    this.streamTransfer = opts.streamTransfer ?? null;
    this.pendingRemoves = this.streamTransfer?.pendingRemoves ?? [];
    this.phxRemove = this.liveSocket.binding("remove");
    // If we patch a component, we always pass a string
    this.clone = opts.clone ?? null;
    this.places = opts.places ?? null;
    this.isFromClone = opts.isFromClone || false;
    if (targetCID) {
      this.targetContainer = this.clone
        ? this.clone.findComponent(targetCID)!
        : this.view.cids.findLiveComponent(targetCID) ||
          DOM.getComponent(this.view.id, targetCID);
    } else {
      this.targetContainer = container;
    }
    this.beforeUpdatedCallbacks = [];
    this.afterAddedCallbacks = [];
    this.afterUpdatedCallbacks = [];
    this.afterPhxChildAddedCallbacks = [];
    this.afterDiscardedCallbacks = [];
    this.afterTransitionsDiscardedCallbacks = [];
    this.withChildren = opts.withChildren || false;
  }

  beforeUpdated(callback: BeforeUpdatedCallback) {
    this.beforeUpdatedCallbacks.push(callback);
  }

  afterAdded(callback: AfterAddedCallback) {
    this.afterAddedCallbacks.push(callback);
  }

  afterUpdated(callback: AfterUpdatedCallback) {
    this.afterUpdatedCallbacks.push(callback);
  }

  afterPhxChildAdded(callback: AfterPhxChildAddedCallback) {
    this.afterPhxChildAddedCallbacks.push(callback);
  }

  afterDiscarded(callback: AfterDiscardedCallback) {
    this.afterDiscardedCallbacks.push(callback);
  }

  afterTransitionsDiscarded(callback: AfterTransitionsDiscardedCallback) {
    this.afterTransitionsDiscardedCallbacks.push(callback);
  }

  markPrunableContentForRemoval() {
    const phxUpdate = this.liveSocket.binding(PHX_UPDATE);
    DOM.all(
      this.container,
      `[${phxUpdate}=append] > *, [${phxUpdate}=prepend] > *`,
      (el) => {
        el.setAttribute(PHX_PRUNE, "");
      },
    );
  }

  perform(isJoinPatch) {
    const { view, liveSocket, html, container, clone, isFromClone, targetCID } =
      this;
    const reportError = (code, message, metadata, context?) =>
      view.logError(code, message, metadata, context);
    const { targetContainer } = this;

    const isRemovingOrFading = (el: Element): boolean => {
      for (let cur: Element | null = el; cur; cur = cur.parentElement) {
        if (
          DOM.private(cur, "fading") === this.view.id ||
          DOM.private(cur, "removing") === this.view.id
        )
          return true;
      }
      return false;
    };

    const findScopedById = (id: string, skipFading = false): Element | null => {
      if (clone) return clone.byId(id);
      const isEligible = (el: Element): boolean =>
        (!el.isConnected ||
          view.ownsElement(el) ||
          (DOM.isPhxSticky(el) && view.ownsElement(el.parentNode))) &&
        (!skipFading || !isRemovingOrFading(el));
      const byId = document.getElementById(id);
      if (byId && isEligible(byId)) return byId;
      // Only fall back to scanning `view.el` / connected portal wrappers when
      // `document.getElementById(id)` actually hit an ineligible element (e.g.
      // duplicate ID in another LiveView or a fading container being replaced
      // by another tag). When `byId === null`, a connected `view.el` cannot
      // contain `id`, so check only off-DOM roots (detached portals / parked view).
      const selector = `[id="${CSS.escape(id)}"]`;
      const searchRoot = (root: Element): Element | null => {
        if (root.id === id && isEligible(root)) return root;
        if (!root.firstElementChild) return null;
        for (const el of DOM.all(root, selector)) {
          if (isEligible(el)) return el;
        }
        return null;
      };
      if (byId || !view.el.isConnected) {
        const inView = searchRoot(view.el);
        if (inView) return inView;
      }
      const portalRoots = byId
        ? view.portals.allWrappers()
        : view.portals.detachedWrappers();
      for (const wrapper of portalRoots) {
        const found = searchRoot(wrapper);
        if (found) return found;
      }
      return null;
    };

    const focused = clone ? null : liveSocket.getActiveElement();
    const { selectionStart, selectionEnd } =
      focused && DOM.hasSelectionRange(focused) ? focused : {};
    const phxUpdate = liveSocket.binding(PHX_UPDATE);
    const phxViewportTop = liveSocket.binding(PHX_VIEWPORT_TOP);
    const phxViewportBottom = liveSocket.binding(PHX_VIEWPORT_BOTTOM);
    const phxTriggerExternal = liveSocket.binding(PHX_TRIGGER_ACTION);
    const phxPatchFocused = liveSocket.binding(PHX_PATCH_FOCUSED);
    const added: Array<Node> = [];
    const updates: Array<Element> = [];
    const appendPrependUpdates: Array<DOMPostMorphRestorer> = [];
    // Elements that were reused in an added node, by that node. Like the elements that
    // morphdom moves itself, they are updated once the node is on the page. Hooks and
    // stream limits expect that.
    const reused = new Map<Element, Array<[existing: Element, to: Element]>>();
    const afterMorph: Array<() => void> = [];
    const restoredNodes = new WeakSet<Node>();
    const streamRestorables =
      this.streamTransfer?.streamRestorables ?? new Map<string, Element>();
    const deferredStreamDiscards =
      this.streamTransfer?.deferredStreamDiscards ?? [];
    const ignoredContainers = new Set<Element>();
    const enteredStreamContainers = new WeakSet<Element>();
    const claimedInPatch = new WeakSet<Element>();

    const discardUnmountedItem = (itemEl: Element) => {
      if (this.places) {
        this.places.discardUnmounted(itemEl);
      } else {
        this.unmountedDiscarded.push(itemEl);
        this.trackAfterDiscarded(itemEl);
      }
    };

    // Only elements whose `phx-remove` transition has already started (or their
    // descendants) count as fading. Elements queued earlier in THIS diff have
    // not started fading yet and can still be reclaimed and canceled.
    const isAlreadyFading = (el: Element): boolean =>
      DOM.isFading(el, this.view.id);

    const cancelPendingRemove = (el: Element) => {
      const idx = this.pendingRemoves.indexOf(el);
      if (idx !== -1) {
        this.pendingRemoves.splice(idx, 1);
        DOM.deletePrivate(el, "removing");
      }
    };

    const findIgnoredAncestor = (el: Element): Element | null => {
      if (ignoredContainers.size === 0) return null;
      for (let cur: Element | null = el; cur; cur = cur.parentElement) {
        if (ignoredContainers.has(cur)) return cur;
      }
      return null;
    };

    // as the portal target itself could be at the end of the DOM or inserted
    // by a stream in the same diff, apply teleports after morphing and defer
    // unresolved targets while streams/post-morphs can still create them
    let portalCallbacks: Array<(allowMissing: boolean) => boolean> = [];

    let externalFormTriggered: Element | null = null;

    let incomingStreams = new Map<string, StreamOp[]>();
    let incomingStreamKeys: Set<string> | null = null;
    let activeStream: {
      container: Element;
      touched: Set<string>;
      items: Map<string, Element>;
    } | null = null;

    const indexStreamRestorable = (root: Element) => {
      const indexEl = (el: Element) => {
        if (el.id) streamRestorables.set(el.id, el);
        const magic = el.getAttribute(PHX_MAGIC_ID);
        if (magic) streamRestorables.set(magic, el);
      };
      const walk = (el: Element) => {
        indexEl(el);
        // Do not index internals of nested child/sticky LiveViews or foreign
        // portals: the host element itself may move, while its internals stay
        // owned by the nested view.
        if (
          el !== container &&
          (DOM.isPhxChild(el) ||
            DOM.isPhxSticky(el) ||
            (el.hasAttribute(PHX_TELEPORTED_REF) &&
              el.getAttribute(PHX_TELEPORTED_REF) !== view.id))
        ) {
          return;
        }
        for (
          let child = el.firstElementChild;
          child;
          child = child.nextElementSibling
        ) {
          walk(child);
        }
      };
      walk(root);
    };

    const isViewOwnedOrSticky = (el: Element): boolean =>
      clone
        ? true
        : !el.isConnected ||
          view.ownsElement(el) ||
          (DOM.isPhxSticky(el) && view.ownsElement(el.parentNode));

    const containsKey = (root: Element, target: Element): boolean => {
      if (target.id) {
        if (root.id === target.id) return true;
        if (root.querySelector(`[id="${CSS.escape(target.id)}"]`)) return true;
      }
      const magic = target.getAttribute(PHX_MAGIC_ID);
      if (magic) {
        if (root.getAttribute(PHX_MAGIC_ID) === magic) return true;
        if (root.querySelector(`[${PHX_MAGIC_ID}="${CSS.escape(magic)}"]`))
          return true;
      }
      return false;
    };

    const enclosingStreamRow = (
      el: Element,
    ): { container: Element; row: Element } | null => {
      let cur: Element | null = el;
      while (cur && cur.parentElement) {
        if (cur.parentElement.getAttribute(phxUpdate) === PHX_STREAM) {
          return { container: cur.parentElement, row: cur };
        }
        cur = cur.parentElement;
      }
      return null;
    };

    // Whether `existing` sits inside a stream row that is being deleted, reset,
    // or updated without `existing`'s key in this diff — making it safe to
    // reclaim into another stream row or regular DOM before its source morphs.
    const canReclaimFromStream = (
      existing: Element,
      targetEl: Element,
    ): boolean => {
      if (
        targetEl.contains(existing) ||
        existing.hasAttribute(PHX_TELEPORTED_REF) ||
        isAlreadyFading(existing) ||
        !isViewOwnedOrSticky(existing)
      ) {
        return false;
      }
      const loc = enclosingStreamRow(existing);
      if (!loc || !loc.row.id) return false;
      const { container: srcContainer, row: srcRow } = loc;
      // If `srcRow` was queued for `phx-remove` in this diff (marked
      // `"removing"`, not yet `"fading"`), its keyed children can be reclaimed
      // into another row or regular DOM before the fade starts.
      if (DOM.private(srcRow, "removing") === view.id) return true;
      if (activeStream && activeStream.container === srcContainer) {
        if (!activeStream.touched.has(srcRow.id)) return false;
        const incomingRow = activeStream.items.get(srcRow.id);
        return !incomingRow || !containsKey(incomingRow, existing);
      }
      const pendingOps = srcContainer.id
        ? incomingStreams.get(srcContainer.id)
        : undefined;
      if (!pendingOps) return false;
      let incomingRow: Element | undefined;
      for (const op of pendingOps) {
        const item = op.items.get(srcRow.id);
        if (item) incomingRow = item;
      }
      if (incomingRow) {
        return !containsKey(incomingRow, existing);
      }
      const rowRef = srcRow.getAttribute(PHX_STREAM_REF);
      return pendingOps.some(
        (op) =>
          op.deleteIds.includes(srcRow.id) ||
          (op.reset && (op.ref === "" || op.ref === rowRef)),
      );
    };

    const takeStagedRestorable = (
      el: Element,
      allowTagMismatch = false,
    ): Element | null => {
      if (streamRestorables.size === 0) return null;
      const magic = el.getAttribute(PHX_MAGIC_ID);
      const staged =
        (el.id && streamRestorables.get(el.id)) ||
        (magic && streamRestorables.get(magic)) ||
        null;
      // Allow reclaiming descendants inside a detached row (e.g. a nested
      // LiveView inside a removed section), while skipping anything already
      // reattached to the live document, copy root, or copy portal templates.
      const isDetachedFromRoot = staged
        ? clone
          ? !clone.isAttached(staged)
          : !staged.isConnected
        : false;
      if (
        staged &&
        isDetachedFromRoot &&
        (allowTagMismatch || staged.nodeName === el.nodeName)
      ) {
        if (staged.id) streamRestorables.delete(staged.id);
        const stagedMagic = staged.getAttribute(PHX_MAGIC_ID);
        if (stagedMagic) streamRestorables.delete(stagedMagic);
        return staged;
      }
      return null;
    };

    const takeStreamRestorable = (
      el: Element,
      targetEl: Element,
      containerEl: Element = targetEl,
      allowTagMismatch = false,
    ): Element | null => {
      const fromPlaces = this.places?.take(el, targetEl) ?? null;
      if (fromPlaces) return fromPlaces;
      const staged = takeStagedRestorable(el, allowTagMismatch);
      if (staged) return staged;
      if (el.id) {
        const existing = findScopedById(el.id);
        if (
          existing &&
          !targetEl.contains(existing) &&
          (allowTagMismatch || existing.nodeName === el.nodeName) &&
          (!containerEl.contains(existing) ||
            isRemovingOrFading(existing) ||
            canReclaimFromStream(existing, targetEl)) &&
          !isAlreadyFading(existing)
        ) {
          if (clone && existing.parentElement) {
            clone.markVisited(existing.parentElement);
          }
          return existing;
        }
      }
      const cid = el.getAttribute(PHX_COMPONENT);
      // When `this.places` is active, `places.take` above already checked its
      // O(1) CID index; only fall back to `findComponent` when `places` is absent.
      if (!this.places && cid && el.getAttribute(PHX_VIEW_REF) === view.id) {
        const existing = clone
          ? clone.findComponent(parseInt(cid, 10))
          : DOM.findComponent(view.id, parseInt(cid, 10));
        if (
          existing &&
          !targetEl.contains(existing) &&
          !isAlreadyFading(existing)
        )
          return existing;
      }
      return null;
    };

    const notifyAddedEl = (el: Node) => {
      if (restoredNodes.has(el)) return;
      if (!(el instanceof Element)) {
        if (!clone) added.push(el);
        return;
      }

      this.keepStreamRef(el, el);

      // phx-portal handling
      if (DOM.isPortalTemplate(el) && !isFromClone) {
        clone?.invalidatePortals();
        portalCallbacks.push((allowMissing) => {
          if (clone) {
            this.patchPortal(el, el, morph);
            return true;
          }
          return this.teleport(el, morph, allowMissing);
        });
      } else if (
        !isFromClone &&
        (el instanceof HTMLTemplateElement || DOM.isIgnored(el, phxUpdate))
      ) {
        this.view.cids.noteIgnoredContent(el, el, isJoinPatch);
      }
      if (clone) return;

      // hack to fix Safari handling of img srcset and video tags
      if (el instanceof HTMLImageElement && el.srcset) {
        // eslint-disable-next-line no-self-assign
        el.srcset = el.srcset;
      } else if (el instanceof HTMLVideoElement && el.autoplay) {
        el.play();
      }
      if (DOM.isNowTriggerFormExternal(el, phxTriggerExternal)) {
        externalFormTriggered = el;
      }

      // nested view handling
      if (
        (DOM.isPhxChild(el) && view.ownsElement(el)) ||
        (DOM.isPhxSticky(el) && view.ownsElement(el.parentNode))
      ) {
        this.trackAfterPhxChildAdded(el);
      }

      // data-phx-runtime-hook
      if (el.nodeName === "SCRIPT" && el.hasAttribute(PHX_RUNTIME_HOOK)) {
        const script = this.handleRuntimeHook(el as HTMLScriptElement, html);
        view.clone?.replaceLink(el, script);
        el = script;
      }

      added.push(el);
    };

    const notifyAddedTree = (root: Node) => {
      if (restoredNodes.has(root)) return;
      notifyAddedEl(root);
      let child = root.firstChild;
      while (child) {
        const next = child.nextSibling;
        notifyAddedTree(child);
        child = next;
      }
    };

    const restoreStreamDescendants = (
      el: Element,
      targetRow: Element,
      containerEl: Element,
      doMorph: (target: Element, source: Node, withChildren?: boolean) => void,
    ) => {
      const hasStaged = streamRestorables.size > 0;
      let child = el.firstElementChild;
      while (child) {
        const current = child;
        const next = current.nextElementSibling;
        if (hasStaged || current.id || current.hasAttribute(PHX_COMPONENT)) {
          const restored = takeStreamRestorable(
            current,
            targetRow,
            containerEl,
          );
          if (restored && restored.nodeName === current.nodeName) {
            cancelPendingRemove(restored);
            current.replaceWith(restored);
            restoredNodes.add(restored);
            afterMorph.push(() => doMorph(restored, current, true));
            child = next;
            continue;
          }
        }
        if (current.firstElementChild) {
          restoreStreamDescendants(current, targetRow, containerEl, doMorph);
        }
        child = next;
      }
    };

    const callbacksFor = (targetContainer, withChildren): MorphdomOptions => {
      // An element in the patched element itself is found by morphdom.
      const findExisting = (el: Element): Element | null => {
        const fromPlaces = this.places?.take(el, targetContainer) ?? null;
        if (fromPlaces) return fromPlaces;
        const staged = takeStagedRestorable(el, false);
        if (staged) return staged;
        if (
          el.id &&
          (activeStream !== null ||
            incomingStreams.size > 0 ||
            this.pendingRemoves.length > 0)
        ) {
          const existing = findScopedById(el.id);
          if (
            existing &&
            existing.nodeName === el.nodeName &&
            canReclaimFromStream(existing, targetContainer)
          ) {
            if (clone && existing.parentElement) {
              clone.markVisited(existing.parentElement);
            }
            return existing;
          }
        }
        return null;
      };

      // Each recursive morph has its own callbacks. The outer morphdom walk
      // still visits the children of a reused component after we patch it.
      const reusedSubtrees = new WeakSet<Node>();
      const morphCallbacks: MorphdomOptions = {
        // normally, we are running with childrenOnly, as the patch HTML for a LV
        // does not include the LV attrs (data-phx-session, etc.)
        // when we are patching a live component, we do want to patch the root element as well
        childrenOnly:
          targetContainer.getAttribute(PHX_COMPONENT) === null && !withChildren,
        keyedRoot: targetContainer.getAttribute(PHX_COMPONENT) != null,
        getNodeKey: (node) => {
          if (!(node instanceof Element)) return null;
          if (DOM.isPhxDestroyed(node)) {
            return null;
          }
          // Give actively fading elements a unique non-matching key instead of
          // `null`: returning `null` would let morphdom match a fading element
          // to an unkeyed same-tag sibling and later delete that sibling.
          if (node !== targetContainer && DOM.isFading(node, view.id)) {
            return DOM.fadingKey(node);
          }
          // If we have a join patch, then by definition there was no PHX_MAGIC_ID.
          // This is important to reduce the amount of elements morphdom discards.
          if (isJoinPatch) {
            return node.id;
          }

          // If ID was touched by JavaScript hook, use PHX_MAGIC_ID for matching.
          // This ensures morphdom can match elements even when JS modifies their IDs.
          if (
            DOM.private(clone?.onPage(node) ?? node, "clientsideIdAttribute")
          ) {
            return node.getAttribute(PHX_MAGIC_ID);
          }

          return node.id || node.getAttribute(PHX_MAGIC_ID);
        },
        // skip indexing from children when container is stream
        skipFromChildren: (from) => {
          return !isFromClone && from.getAttribute(phxUpdate) === PHX_STREAM;
        },
        onBeforeElChildrenUpdated: (fromEl, toEl) => {
          // Stream items are reconciled by `applyStream` (and in `isFromClone`
          // mode by `ClonePatch.patchStream`); skip walking existing stream
          // children when `toEl` has no non-stream children (unless `fromEl`
          // just switched from a regular list into `phx-update="stream"`).
          if (
            !isFromClone &&
            fromEl.getAttribute(phxUpdate) === PHX_STREAM &&
            !enteredStreamContainers.has(fromEl) &&
            toEl.children.length === 0
          ) {
            return false;
          }
          return true;
        },
        onBeforeNodeAdded: (el) => {
          if (!(el instanceof Element)) {
            return el;
          }
          if (el.hasAttribute(PHX_STREAM_ID)) {
            return false;
          }

          DOM.maintainPrivateHooks(el, el, phxViewportTop, phxViewportBottom);

          // reuse elements that already exist in another place
          const existing = findExisting(el);
          if (existing) {
            cancelPendingRemove(existing);
            if (
              !clone &&
              existing.getAttribute(PHX_TELEPORTED_REF) === view.id &&
              !el.hasAttribute(PHX_TELEPORTED_REF)
            ) {
              existing.removeAttribute(PHX_TELEPORTED_REF);
              existing.removeAttribute(PHX_TELEPORTED_SRC);
              if (existing.id) view.dropPortalElementId(existing.id);
            }
            reused.set(existing, [[existing, el]]);
            return existing;
          }
          const inside: Array<[Element, Element]> = [];
          DOM.all(el, `[id], [${PHX_MAGIC_ID}]`, (child) => {
            const existing = el.contains(child) && findExisting(child);
            if (!existing) return;
            cancelPendingRemove(existing);
            child.replaceWith(existing);
            inside.push([existing, child]);
          });
          if (inside.length > 0) reused.set(el, inside);

          return el;
        },
        onNodeAdded: (el) => {
          if (
            reusedSubtrees.has(el) ||
            (el.parentNode && reusedSubtrees.has(el.parentNode))
          ) {
            reusedSubtrees.add(el);
            return;
          }
          if (!(el instanceof Element)) {
            if (!clone) added.push(el);
            return;
          }

          const waiting = reused.get(el);
          if (waiting) {
            reused.delete(el);
            waiting.forEach(([existing, to]) => {
              claimedInPatch.add(existing);
              if (
                existing.parentElement?.getAttribute(phxUpdate) !==
                  PHX_STREAM &&
                existing.hasAttribute(PHX_STREAM_REF) &&
                !to.hasAttribute(PHX_STREAM_REF)
              ) {
                existing.removeAttribute(PHX_STREAM_REF);
                DOM.deleteSticky(existing, PHX_STREAM_REF);
              }
              morph(existing, to, true);
              reusedSubtrees.add(existing);
            });
            if (reusedSubtrees.has(el)) return;
          }

          notifyAddedEl(el);
        },
        onNodeDiscarded: (el) => this.onNodeDiscarded(el),
        onBeforeNodeDiscarded: (el) => {
          // Non-element nodes can always be discarded
          if (!(el instanceof Element)) {
            return true;
          }

          if (el.getAttribute(PHX_PRUNE) !== null) {
            return true;
          }
          if (
            !isFromClone &&
            el.parentElement !== null &&
            el.id &&
            !enteredStreamContainers.has(el.parentElement) &&
            DOM.isPhxUpdate(el.parentElement, phxUpdate, [
              PHX_STREAM,
              "append",
              "prepend",
            ])
          ) {
            return false;
          }
          // don't remove teleported elements
          if (el.getAttribute(PHX_TELEPORTED_REF)) {
            return false;
          }
          // Keep portal wrappers alive when their target container is replaced
          // or temporarily removed; leave them inside a `phx-remove` ancestor
          // while it fades (`runPendingRemoves` rescues them when it ends).
          const willFade =
            !this.clone &&
            !(
              isFromClone &&
              !DOM.isFading(el, this.view.id) &&
              this.view.clone!.has(el)
            ) &&
            el.getAttribute(this.phxRemove) !== null;
          if (!this.clone && !willFade) {
            DOMPatch.rescuePortals(el, this.liveSocket, this.view);
          }
          if (isFromClone && this.view.clone!.park(el)) {
            el.remove();
            return false;
          }
          if (this.maybePendingRemove(el)) {
            return false;
          }
          if (this.skipCIDSibling(el)) {
            return false;
          }
          if (this.places?.detach(el)) {
            return false;
          }
          // Stage keyed elements (hooks, nested LiveViews, nested stream
          // containers) that are wanted by an incoming stream row so moving
          // them across retained stream rows or from regular DOM into an
          // updated row preserves their live instance instead of destroying it.
          if (
            !isFromClone &&
            incomingStreamKeys &&
            !isAlreadyFading(el) &&
            isViewOwnedOrSticky(el)
          ) {
            const matchesIncoming = (candidate: Element): boolean => {
              if (candidate.id && incomingStreamKeys!.has(candidate.id))
                return true;
              const magic = candidate.getAttribute(PHX_MAGIC_ID);
              return !!(magic && incomingStreamKeys!.has(magic));
            };
            if (matchesIncoming(el)) {
              el.remove();
              indexStreamRestorable(el);
              deferredStreamDiscards.push(el);
              return false;
            }
            if (el.firstElementChild) {
              DOM.all(el, `[id], [${PHX_MAGIC_ID}]`, (child) => {
                if (
                  el.contains(child) &&
                  !child.hasAttribute(PHX_TELEPORTED_REF) &&
                  !isAlreadyFading(child) &&
                  isViewOwnedOrSticky(child) &&
                  matchesIncoming(child) &&
                  !this.maybePendingRemove(child)
                ) {
                  if (!this.clone) {
                    DOMPatch.rescuePortals(child, this.liveSocket, this.view);
                  }
                  child.remove();
                  indexStreamRestorable(child);
                  deferredStreamDiscards.push(child);
                }
              });
            }
          }

          if (
            clone &&
            (DOM.isPortalTemplate(el) ||
              (el.firstElementChild !== null &&
                el.getElementsByTagName("template").length > 0))
          ) {
            clone.invalidatePortals();
          }

          return true;
        },
        onElUpdated: (el) => {
          if (DOM.isNowTriggerFormExternal(el, phxTriggerExternal)) {
            externalFormTriggered = el;
          }
          updates.push(el);
        },
        onBeforeElUpdated: (fromEl, toEl) => {
          // morphdom finds an element again after it was reused in an added element
          if (fromEl === toEl) return false;
          claimedInPatch.add(fromEl);
          if (
            !isFromClone &&
            fromEl.hasAttribute(PHX_STREAM_REF) &&
            !toEl.hasAttribute(PHX_STREAM_REF) &&
            fromEl.parentElement?.getAttribute(phxUpdate) !== PHX_STREAM
          ) {
            fromEl.removeAttribute(PHX_STREAM_REF);
            DOM.deleteSticky(fromEl, PHX_STREAM_REF);
          }
          this.keepStreamRef(fromEl, toEl);
          DOM.syncPendingAttrs(fromEl, toEl);
          DOM.maintainPrivateHooks(
            fromEl,
            toEl,
            phxViewportTop,
            phxViewportBottom,
          );
          DOM.cleanChildNodes(toEl, phxUpdate, reportError);
          const isFocusedFormEl =
            focused &&
            fromEl.isSameNode(focused) &&
            DOM.isEditableInput(fromEl);
          const focusedSelectChanged =
            isFocusedFormEl && this.isChangedSelect(fromEl, toEl);
          if (this.skipCIDSibling(toEl)) {
            return false;
          }
          // Capture a view-owned CID retired in place (same tag + DOM ID,
          // different component or replaced by plain HTML) so the server can
          // still destroy it once no placement or Rendered reference remains.
          if (!isJoinPatch && fromEl.getAttribute(PHX_VIEW_REF) === view.id) {
            const fromCID = view.componentID(fromEl);
            if (fromCID !== null) {
              const toCID =
                toEl.getAttribute(PHX_VIEW_REF) === view.id
                  ? view.componentID(toEl)
                  : null;
              if (toCID !== fromCID) {
                this.replacedCIDs.push(fromCID);
                if (!clone) view.maybePushComponentsDestroyed([fromCID]);
              }
            }
          }
          clone?.markVisited(fromEl);
          if (DOM.isPhxSticky(fromEl)) {
            [PHX_SESSION, PHX_STATIC, PHX_ROOT_ID]
              .map((attr) => [
                attr,
                fromEl.getAttribute(attr),
                toEl.getAttribute(attr),
              ])
              .forEach(([attr, fromVal, toVal]) => {
                if (toVal && fromVal !== toVal) {
                  fromEl.setAttribute(attr, toVal);
                }
              });

            return false;
          }
          if (
            DOM.isIgnored(fromEl, phxUpdate) ||
            (fromEl.form && fromEl.form.isSameNode(externalFormTriggered))
          ) {
            const isIgnored = DOM.isIgnored(fromEl, phxUpdate);
            if (isIgnored) {
              ignoredContainers.add(fromEl);
              if (!isFromClone)
                this.view.cids.noteIgnoredContent(fromEl, toEl, isJoinPatch);
            }
            this.trackBeforeUpdated(fromEl, toEl);
            DOM.mergeAttrs(fromEl, toEl, {
              isIgnored,
            });
            updates.push(fromEl);
            DOM.applyStickyOperations(fromEl);
            return false;
          }
          if (
            fromEl.type === "number" &&
            fromEl.validity &&
            fromEl.validity.badInput
          ) {
            return false;
          }
          // nested view handling
          if (DOM.isPhxChild(toEl)) {
            const prevSession = fromEl.getAttribute(PHX_SESSION);
            DOM.mergeAttrs(fromEl, toEl, { exclude: [PHX_STATIC] });
            if (prevSession !== "") {
              fromEl.setAttribute(PHX_SESSION, prevSession);
            }
            fromEl.setAttribute(PHX_ROOT_ID, this.rootID);
            DOM.applyStickyOperations(fromEl);
            return false;
          }

          // now copy regular DOM.private data
          DOM.copyPrivates(toEl, fromEl);

          // phx-portal handling
          if (DOM.isPortalTemplate(toEl)) {
            DOM.mergeAttrs(fromEl, toEl);
            if (clone) {
              portalCallbacks.push(() => {
                this.patchPortal(fromEl, toEl, morph);
                return true;
              });
              return false;
            }
            portalCallbacks.push((allowMissing) =>
              this.teleport(toEl, morph, allowMissing),
            );
            // for the magicId optimization we need to ensure that the template contents
            // are properly updated as they are used when restoring a cloned tree
            // Note: we can't write fromEl.innerHTML = toEl.innerHTML because in Chrome
            // the HTML parser would drop nested forms, even when it should not.
            // https://issues.chromium.org/issues/490290430
            fromEl.content.replaceChildren(toEl.content.cloneNode(true));
            return false;
          }

          if (!isFromClone && toEl instanceof HTMLTemplateElement) {
            this.view.cids.noteIgnoredContent(fromEl, toEl, isJoinPatch);
          }

          // skip patching focused inputs unless explicitly opted in or focus is
          // a select that has changed options
          if (
            isFocusedFormEl &&
            fromEl.type !== "hidden" &&
            !focusedSelectChanged &&
            !toEl.hasAttribute(phxPatchFocused)
          ) {
            this.trackBeforeUpdated(fromEl, toEl);
            DOM.mergeFocusedInput(fromEl, toEl);
            DOM.syncAttrsToProps(fromEl);
            updates.push(fromEl);
            DOM.applyStickyOperations(fromEl);
            return false;
          } else {
            // blur focused select if it changed so native UI is updated (ie safari won't update visible options)
            if (focusedSelectChanged) {
              fromEl.blur();
            }
            if (
              !isFromClone &&
              fromEl.getAttribute(phxUpdate) !== PHX_STREAM &&
              toEl.getAttribute(phxUpdate) === PHX_STREAM
            ) {
              enteredStreamContainers.add(fromEl);
            }
            if (
              !isFromClone &&
              DOM.isPhxUpdate(toEl, phxUpdate, ["append", "prepend"])
            ) {
              appendPrependUpdates.push(
                new DOMPostMorphRestorer(
                  fromEl,
                  toEl,
                  toEl.getAttribute(phxUpdate),
                ),
              );
            }

            DOM.syncAttrsToProps(toEl);
            DOM.applyStickyOperations(toEl);
            const hasStreamOps =
              !isFromClone &&
              !clone &&
              !!fromEl.id &&
              incomingStreams.has(fromEl.id) &&
              incomingStreams
                .get(fromEl.id)!
                .some(
                  (op) =>
                    op.inserts.length > 0 ||
                    op.deleteIds.length > 0 ||
                    op.reset,
                );
            if (
              hasStreamOps &&
              (this.view.getHook(fromEl) || this.liveSocket.hasUpdateCallback())
            ) {
              // Temporarily attach extracted incoming stream rows to `toEl` so
              // `beforeUpdate(toEl)` and `dom.onBeforeElUpdated(fromEl, toEl)`
              // can inspect/modify incoming rows just as on `main`.
              const attached: Element[] = [];
              for (const op of incomingStreams.get(fromEl.id)!) {
                op.items.forEach((itemEl) => {
                  toEl.appendChild(itemEl);
                  attached.push(itemEl);
                });
              }
              try {
                this.trackBeforeUpdated(fromEl, toEl, hasStreamOps);
              } finally {
                for (const itemEl of attached) {
                  if (itemEl.parentNode === toEl) itemEl.remove();
                }
              }
            } else {
              this.trackBeforeUpdated(fromEl, toEl, hasStreamOps);
            }
            // Returning `true` (instead of `fromEl`) avoids morphdom's
            // redundant per-element `indexTree(fromEl)` re-indexing.
            return true;
          }
        },
      };

      return morphCallbacks;
    };
    const morph = (targetContainer, source, withChildren = this.withChildren) =>
      morphdom(
        targetContainer,
        source,
        callbacksFor(targetContainer, withChildren),
      );

    const applyStream = (liveContainer: Element, ops: StreamOp[]) => {
      const ignoredAncestor = findIgnoredAncestor(liveContainer);
      if (ignoredAncestor) {
        // Track the simulated row membership and CIDs of stream operations
        // blocked by an existing `phx-update="ignore"` ancestor so updates,
        // deletes, resets, and limit evictions neither prematurely destroy nor
        // permanently leak LiveComponents.
        if (!isFromClone) {
          const evictedItems = this.view.cids.updateIgnoredStream(
            ignoredAncestor,
            liveContainer,
            ops,
            isJoinPatch,
          );
          evictedItems.forEach((itemEl) => discardUnmountedItem(itemEl));
        }
        // An existing `phx-update="ignore"` ancestor blocks stream inserts and
        // resets into its subtree (preserving ignored content), while explicit
        // `stream_delete` operations still remove matching items.
        ops = ops
          .filter((op) => op.deleteIds.length > 0)
          .map((op) => ({
            ...op,
            inserts: [],
            reset: false,
            items: new Map(),
          }));
        if (ops.length === 0) return;
      }

      const incomingInsertIds = new Set<string>();
      for (const op of ops) {
        for (const ins of op.inserts) incomingInsertIds.add(ins.id);
      }

      const liveMap = new Map<string, Element>();
      const promotedPlaceholders = new Map<string, Element>();
      const initialIds: string[] = [];
      const initialRefById = new Map<string, string>();
      let nonStreamAnchor: Element | null = null;
      for (
        let child = liveContainer.firstElementChild;
        child;
        child = child.nextElementSibling
      ) {
        const ref = child.getAttribute(PHX_STREAM_REF);
        if (ref !== null) {
          if (!isAlreadyFading(child)) {
            initialIds.push(child.id);
            liveMap.set(child.id, child);
            initialRefById.set(child.id, ref);
          }
          // Only trailing non-stream children (e.g. an empty-state row after
          // all stream items) anchor appends; client-inserted nodes between
          // stream rows must not pull appended rows ahead of later rows.
          nonStreamAnchor = null;
        } else if (
          child.id &&
          incomingInsertIds.has(child.id) &&
          !isAlreadyFading(child)
        ) {
          // A direct non-stream placeholder with the same ID is being promoted
          // into a stream row; reuse/replace it instead of duplicating its ID.
          promotedPlaceholders.set(child.id, child);
          nonStreamAnchor = null;
        } else if (!nonStreamAnchor) {
          nonStreamAnchor = child;
        }
      }

      const { ids, touched, repositioned, refById, items } = simulateStream(
        initialIds,
        ops,
        initialRefById,
      );
      const finalSet = new Set(ids);
      let containerChanged = false;

      const removeStreamChild = (child: Element) => {
        if (!this.maybePendingRemove(child)) {
          if (!this.clone) {
            DOMPatch.rescuePortals(child, this.liveSocket, this.view);
          }
          const detachedSelf = this.places?.detach(child) ?? false;
          if (!detachedSelf) {
            child.remove();
            indexStreamRestorable(child);
            deferredStreamDiscards.push(child);
          }
        }
      };

      // 1. Remove deleted or evicted live stream items, detaching any
      //    LiveComponents for `ComponentPlaces` and deferring discard so
      //    cross-stream moves can reuse them.
      for (const [id, child] of liveMap) {
        if (!finalSet.has(id)) {
          containerChanged = true;
          removeStreamChild(child);
        }
      }
      // Also reach rows that client JS (e.g. Sortable) moved out of this
      // stream container when the server deletes or resets them, without
      // touching rows claimed by this patch or another filtered container of
      // the same stream ref.
      if (!ignoredAncestor) {
        const seenMoved = new Set<Element>();
        const removeMoved = (moved: Element, opRef?: string) => {
          if (
            seenMoved.has(moved) ||
            claimedInPatch.has(moved) ||
            moved.parentElement === liveContainer ||
            liveContainer.contains(moved) ||
            finalSet.has(moved.id) ||
            isAlreadyFading(moved) ||
            (!clone && moved.isConnected && !this.view.ownsElement(moved))
          ) {
            return;
          }
          if (
            opRef &&
            moved.parentElement?.id &&
            incomingStreams
              .get(moved.parentElement.id)
              ?.some((o) => o.ref === opRef)
          ) {
            return;
          }
          seenMoved.add(moved);
          if (clone && moved.parentElement) {
            clone.markVisited(moved.parentElement);
          }
          removeStreamChild(moved);
        };
        for (const op of ops) {
          for (const delId of op.deleteIds) {
            if (liveMap.has(delId) || finalSet.has(delId)) continue;
            const moved = findScopedById(delId, true);
            if (
              moved &&
              moved.hasAttribute(PHX_STREAM_REF) &&
              (op.ref === "" || moved.getAttribute(PHX_STREAM_REF) === op.ref)
            ) {
              removeMoved(moved);
            }
          }
          if (op.reset && op.ref !== "") {
            const roots = clone
              ? clone.roots()
              : [this.container, ...this.view.portals.allWrappers()];
            const sel = `[${PHX_STREAM_REF}="${CSS.escape(op.ref)}"]`;
            for (const root of roots) {
              DOM.all(root, sel, (el) => removeMoved(el, op.ref));
            }
          }
        }
      }
      // Report any incoming stream items evicted before reaching the DOM
      // without mounting or keeping them around.
      for (const [id, itemEl] of items) {
        if (!finalSet.has(id)) {
          discardUnmountedItem(itemEl);
        }
      }

      // 2. Insert, update and position surviving stream items before trailing
      //    non-stream children. Only newly inserted, transferred, tag-replaced,
      //    or explicitly repositioned items (re-entered after delete/reset/limit)
      //    are moved, so untouched siblings, fading phx-remove rows, and
      //    client-added nodes stay in place.
      let anchor: Element | null = nonStreamAnchor;
      let frag: DocumentFragment | null = null;
      let fragAdded: Element[] = [];
      const flushFrag = () => {
        if (!frag) return;
        const firstInserted = frag.firstElementChild;
        liveContainer.insertBefore(frag, anchor);
        for (let j = fragAdded.length - 1; j >= 0; j--) {
          notifyAddedTree(fragAdded[j]);
        }
        if (firstInserted) anchor = firstInserted;
        frag = null;
        fragAdded = [];
      };

      const prevActiveStream = activeStream;
      activeStream = { container: liveContainer, touched, items };
      try {
        for (let i = ids.length - 1; i >= 0; i--) {
          const id = ids[i];
          const existing = liveMap.get(id);
          const itemEl = items.get(id);
          let node: Element | undefined = existing;
          let isNewDetached = false;
          let tagChanged = false;

          if (existing) {
            if (touched.has(id) && itemEl) {
              const ref = refById.get(id);
              if (ref) {
                if (existing.getAttribute(PHX_STREAM_REF) !== ref) {
                  containerChanged = true;
                }
                this.setStreamRef(existing, ref);
                this.setStreamRef(itemEl, ref);
              }
              // If the server changed the row's HTML tag (e.g. <li> -> <div>),
              // morphdom replaces `existing` in the DOM and returns the new
              // element. Track the returned node so we don't re-insert the old
              // discarded element alongside it, and mark it moved for ClonePatch.
              const morphed = morph(existing, itemEl, true) as Element;
              if (morphed && morphed !== existing) {
                node = morphed;
                tagChanged = true;
              }
            }
          } else if (itemEl) {
            containerChanged = true;
            const ref = refById.get(id);
            if (ref) this.setStreamRef(itemEl, ref);
            const promoted = promotedPlaceholders.get(id) || null;
            const restorable =
              promoted ||
              takeStreamRestorable(itemEl, liveContainer, liveContainer, true);
            if (restorable && restorable.nodeName === itemEl.nodeName) {
              cancelPendingRemove(restorable);
              if (ref) this.setStreamRef(restorable, ref);
              clone?.moved.add(restorable);
              afterMorph.push(() => morph(restorable, itemEl, true));
              node = restorable;
            } else {
              DOM.maintainPrivateHooks(
                itemEl,
                itemEl,
                phxViewportTop,
                phxViewportBottom,
              );
              restoreStreamDescendants(itemEl, itemEl, liveContainer, morph);
              // If an existing row with the same identity still sits in another
              // container (e.g. a filtered row switching containers while also
              // changing its tag from <li> to <div>), discard the old element so
              // we don't leave duplicate IDs across containers.
              if (restorable && restorable.parentElement) {
                clone?.markVisited(restorable.parentElement);
                if (!this.maybePendingRemove(restorable)) {
                  if (!this.clone) {
                    DOMPatch.rescuePortals(
                      restorable,
                      this.liveSocket,
                      this.view,
                    );
                  }
                  const detachedSelf = this.places?.detach(restorable) ?? false;
                  if (!detachedSelf) {
                    restorable.remove();
                    deferredStreamDiscards.push(restorable);
                  }
                }
              }
              clone?.moved.add(itemEl);
              node = itemEl;
              isNewDetached = true;
            }
          }

          if (node) {
            claimedInPatch.add(node);
            if (isNewDetached) {
              if (!frag)
                frag = liveContainer.ownerDocument.createDocumentFragment();
              frag.insertBefore(node, frag.firstChild);
              fragAdded.push(node);
            } else {
              flushFrag();
              const wrongParent = node.parentElement !== liveContainer;
              if (
                !existing ||
                repositioned.has(id) ||
                tagChanged ||
                wrongParent
              ) {
                if (clone) {
                  clone.moved.add(node);
                  containerChanged = true;
                }
                // Skip fading siblings when checking whether `node` is already
                // right before `anchor`, so reset/reposition does not shift
                // surviving rows behind them.
                let next = node.nextElementSibling;
                while (next && DOM.private(next, "removing") === this.view.id) {
                  next = next.nextElementSibling;
                }
                if (wrongParent || next !== anchor) {
                  DOM.moveOrInsertBefore(liveContainer, node, anchor);
                }
              }
              anchor = node;
            }
          }
        }
        flushFrag();
      } finally {
        activeStream = prevActiveStream;
      }

      if (containerChanged) {
        clone?.markVisited(liveContainer);
      }
    };

    this.trackBeforeUpdated(container, container);

    liveSocket.time("morphdom", () => {
      if (isFromClone) {
        new ClonePatch(
          view,
          view.clone!,
          callbacksFor(targetContainer, true) as ClonePatchCallbacks,
          liveSocket.hasUpdateCallback(),
        ).perform();
        return;
      }

      const source = typeof html === "string" ? this.parse(html) : html;
      // Prepare unchanged components BEFORE `extractStreams` peels stream items
      // out of `source` so unchanged LiveComponents inside reset/reinserted
      // stream items get `data-phx-skip` and keep their live DOM untouched.
      if (this.places && source instanceof Element) {
        this.places.prepare(source);
      }

      incomingStreams =
        source instanceof Element
          ? extractStreams(source, this.streams, reportError)
          : new Map<string, StreamOp[]>();
      if (incomingStreams.size > 0) {
        const keys = new Set<string>();
        const collectKeys = (el: Element) => {
          if (el.id) keys.add(el.id);
          const magic = el.getAttribute(PHX_MAGIC_ID);
          if (magic) keys.add(magic);
        };
        incomingStreams.forEach((ops) => {
          ops.forEach((op) => {
            op.inserts.forEach((ins) => {
              this.streamInserts[ins.id] = ins;
            });
            op.items.forEach((itemEl) => {
              collectKeys(itemEl);
              if (itemEl.firstElementChild) {
                DOM.all(itemEl, `[id], [${PHX_MAGIC_ID}]`, collectKeys);
              }
            });
          });
        });
        if (keys.size > 0) incomingStreamKeys = keys;
      }

      // On join, remove dead-rendered stream items so connected mount limits
      // apply cleanly, while staging reinserted items for DOM reuse.
      if (isJoinPatch) {
        const nonStreamIds = new Set<string>();
        if (source instanceof Element) {
          DOM.portalRoots(source).forEach((root) => {
            DOM.all(root, `[${phxUpdate}="${PHX_STREAM}"]`, (s) => {
              for (let c = s.firstElementChild; c; c = c.nextElementSibling) {
                if (c.id) nonStreamIds.add(c.id);
              }
            });
          });
        }
        const joinRoots = this.clone
          ? this.clone.roots()
          : [this.container, ...this.view.portals.allWrappers()];
        const joinStreams = joinRoots.flatMap((root) => {
          const matches = DOM.all(root, `[${phxUpdate}=${PHX_STREAM}]`);
          if (
            root instanceof Element &&
            root.getAttribute(phxUpdate) === PHX_STREAM
          ) {
            matches.unshift(root);
          }
          return matches;
        });
        const ignoreSelector = `[${phxUpdate}="ignore"], [data-phx-update="ignore"]`;
        joinStreams
          .filter(
            (el) =>
              (this.clone
                ? true
                : !el.isConnected || this.view.ownsElement(el)) &&
              !el.parentElement?.closest(ignoreSelector),
          )
          .forEach((el) => {
            Array.from(el.children).forEach((child) => {
              if (child.id && nonStreamIds.has(child.id)) return;
              if (child.id && this.streamInserts[child.id]) {
                if (!this.clone) {
                  DOMPatch.rescuePortals(child, this.liveSocket, this.view);
                }
                child.remove();
                indexStreamRestorable(child);
                deferredStreamDiscards.push(child);
              } else if (!this.maybePendingRemove(child)) {
                if (!this.clone) {
                  DOMPatch.rescuePortals(child, this.liveSocket, this.view);
                  DOMPatch.destroyChildViews(child, this.liveSocket);
                }
                child.remove();
                this.onNodeDiscarded(child);
              }
            });
          });
      }

      // the callbacks don't run for the container of the view itself
      if (targetCID === null) clone?.markVisited(targetContainer);
      const parent = targetContainer.parentNode;
      const prevStreamRef =
        targetCID !== null
          ? targetContainer.getAttribute(PHX_STREAM_REF)
          : null;
      const morphedRoot = morph(targetContainer, source);
      // If a component-only patch replaced the root element's tag (e.g. <p> ->
      // <article>) while the component is itself a direct stream child, transfer
      // its stream membership so subsequent deletes/resets/limits still find it.
      if (
        prevStreamRef !== null &&
        morphedRoot instanceof Element &&
        morphedRoot !== targetContainer
      ) {
        this.setStreamRef(morphedRoot, prevStreamRef);
        clone?.moved.add(morphedRoot);
      }
      // a component can have a new root element
      if (parent && targetContainer.parentNode !== parent)
        clone?.markVisited(parent);

      // Drain portals, incoming stream ops, and deferred post-restore morphs
      // in a fixed-point loop. Run ready portals first (deferring any portal
      // whose target is not yet in the DOM while streams/post-morphs remain)
      // so a portal replacing a stream container (e.g. <ul> -> <ol>) morphs
      // before stream ops target it, while portals targeting newly inserted
      // stream rows still succeed on the next pass.
      let pass = 0;
      const maxPasses = Math.max(8, incomingStreams.size + 4);
      let progressed = true;
      while (progressed && pass < maxPasses) {
        progressed = false;
        pass++;
        if (portalCallbacks.length > 0) {
          const copy = portalCallbacks.slice();
          portalCallbacks = [];
          const deferredPortals: Array<(allowMissing: boolean) => boolean> = [];
          const hasMoreWork = incomingStreams.size > 0 || afterMorph.length > 0;
          for (const callback of copy) {
            if (callback(hasMoreWork)) {
              progressed = true;
            } else {
              deferredPortals.push(callback);
            }
          }
          if (deferredPortals.length > 0) {
            portalCallbacks.unshift(...deferredPortals);
          }
        }
        const appliedInPass = new Set<string>();
        for (const [containerId, ops] of Array.from(incomingStreams)) {
          // Wait for any enclosing stream container in this diff (and its
          // deferred morphs / portals) before applying nested stream ops so
          // inner tag replacements and `phx-update="ignore"` boundaries settle.
          if (
            ops.some(
              (op) =>
                op.parentContainerId &&
                (incomingStreams.has(op.parentContainerId) ||
                  appliedInPass.has(op.parentContainerId) ||
                  afterMorph.length > 0),
            )
          ) {
            continue;
          }
          const liveContainer = findScopedById(containerId, true);
          if (!liveContainer) continue;
          incomingStreams.delete(containerId);
          appliedInPass.add(containerId);
          applyStream(liveContainer, ops);
          progressed = true;
        }
        if (afterMorph.length > 0) {
          const pendingAfter = afterMorph.splice(0);
          pendingAfter.forEach((fn) => fn());
          progressed = true;
        }
      }
      // Any portal still waiting once all streams and post-morphs have settled
      // genuinely has a missing target — run once more so it reports the error.
      if (portalCallbacks.length > 0) {
        const remaining = portalCallbacks.slice();
        portalCallbacks = [];
        remaining.forEach((callback) => callback(false));
      }

      // Report LiveComponents inside any unconsumed nested stream items (e.g.
      // when an outer stream row containing a nested stream was evicted before
      // reaching the DOM).
      incomingStreams.forEach((ops) => {
        ops.forEach((op) => {
          op.items.forEach((itemEl) => discardUnmountedItem(itemEl));
        });
      });

      if (!this.streamTransfer) {
        for (const el of deferredStreamDiscards) {
          if (!el.parentElement) {
            if (!this.clone) DOMPatch.destroyChildViews(el, this.liveSocket);
            this.trackAfterDiscarded(el);
          }
        }
      }
      // Standalone DOMPatch callers (such as unit tests without `places` or
      // `isFromClone`) sweep unused portals immediately; `view.update()` and
      // `patchFromClone()` sweep after all sibling patches and claims finish.
      if (!this.clone && !this.places && !this.isFromClone) {
        this.view.removeUnusedPortals(false);
      }
    });

    if (liveSocket.isDebugEnabled() && !clone) {
      detectDuplicateIds(reportError);
      detectInvalidStreamInserts(this.streamInserts, reportError);
      // warn if there are any inputs named "id"
      Array.from(document.querySelectorAll("input[name=id]")).forEach(
        (node) => {
          if (node instanceof HTMLInputElement && node.form) {
            reportError(
              "dom.form-input-name-id",
              'Detected an input with name="id" inside a form! This will cause problems when patching the DOM.\n',
              { el: node },
              { attribution: "app" },
            );
          }
        },
      );
    }

    if (appendPrependUpdates.length > 0) {
      liveSocket.time("post-morph append/prepend restoration", () => {
        appendPrependUpdates.forEach((update) =>
          update.perform(clone ? (id) => clone.byId(id) : undefined),
        );
      });
    }
    if (clone) return true;

    liveSocket.silenceEvents(() =>
      DOM.restoreFocus(focused, selectionStart, selectionEnd),
    );
    DOM.dispatchEvent(document, "phx:update");
    added.forEach((el) => this.trackAfterAdded(el));
    updates.forEach((el) => this.trackAfterUpdated(el));

    if (!this.streamTransfer) {
      this.transitionPendingRemoves();
    }

    if (externalFormTriggered) {
      liveSocket.unload();
      // check for submitter and inject it as hidden input for external submit;
      // In theory, it could happen that the stored submitter is outdated and doesn't
      // exist in the DOM any more, but this is unlikely, so we just accept it for now.
      const submitter = DOM.private(externalFormTriggered, "submitter");
      if (submitter && submitter.name && targetContainer.contains(submitter)) {
        const input = document.createElement("input");
        input.type = "hidden";
        const formId = submitter.getAttribute("form");
        if (formId) {
          input.setAttribute("form", formId);
        }
        input.name = submitter.name;
        input.value = submitter.value;
        submitter.parentElement.insertBefore(input, submitter);
      }
      // use prototype's submit in case there's a form control with name or id of "submit"
      // https://developer.mozilla.org/en-US/docs/Web/API/HTMLFormElement/submit
      Object.getPrototypeOf(externalFormTriggered).submit.call(
        externalFormTriggered,
      );
    }
    return true;
  }

  private parse(html: string): Element {
    // Mirror morphdom's HTML/BODY parsing: <template>.innerHTML strips
    // <body> and <html> start/end tags per HTML5 fragment parsing rules.
    if (this.targetCID === null) {
      const name = this.targetContainer.nodeName;
      if (name === "HTML" || name === "BODY") {
        const docEl = document.createElement("html");
        docEl.innerHTML = html;
        return name === "BODY" ? docEl.querySelector("body") || docEl : docEl;
      }
    }
    const template = document.createElement("template");
    template.innerHTML = html;
    return template.content.firstElementChild!;
  }

  private trackBeforeUpdated(fromEl: Element, toEl: Element, force = false) {
    this.beforeUpdatedCallbacks.forEach((cb) => cb(fromEl, toEl, force));
  }

  private trackAfterAdded(el: Node) {
    this.afterAddedCallbacks.forEach((cb) => cb(el));
  }

  private trackAfterUpdated(el: Element) {
    this.afterUpdatedCallbacks.forEach((cb) => cb(el));
  }

  private trackAfterPhxChildAdded(el: Element) {
    this.afterPhxChildAddedCallbacks.forEach((cb) => cb(el));
  }

  private trackAfterDiscarded(el: Node) {
    this.afterDiscardedCallbacks.forEach((cb) => cb(el));
  }

  private trackAfterTransitionsDiscarded(els: Element[]) {
    this.afterTransitionsDiscardedCallbacks.forEach((cb) => cb(els));
  }

  private onNodeDiscarded(el) {
    if (!this.clone && el instanceof Element) {
      DOMPatch.rescuePortals(el, this.liveSocket, this.view);
    }
    // nested view handling
    if (!this.clone && (DOM.isPhxChild(el) || DOM.isPhxSticky(el))) {
      this.liveSocket.destroyViewByEl(el);
    }
    this.trackAfterDiscarded(el);
  }

  private maybePendingRemove(node) {
    if (
      !this.clone &&
      node.getAttribute &&
      node.getAttribute(this.phxRemove) !== null
    ) {
      if (DOM.private(node, "removing") !== this.view.id) {
        DOM.putPrivate(node, "removing", this.view.id);
        this.pendingRemoves.push(node);
      }
      return true;
    } else {
      return false;
    }
  }

  private setStreamRef(el, ref) {
    DOM.putSticky(el, PHX_STREAM_REF, (el) =>
      el.setAttribute(PHX_STREAM_REF, ref),
    );
  }

  static rescuePortals(root: Element, liveSocket: LiveSocket, view?: View) {
    if (!root.firstElementChild) return;
    DOM.all(root, `[${PHX_TELEPORTED_REF}]`, (wrapper) => {
      const ownerId = wrapper.getAttribute(PHX_TELEPORTED_REF);
      if (!ownerId) return;
      const owner =
        view && ownerId === view.id
          ? view
          : liveSocket.views().find((v) => v.id === ownerId);
      if (owner?.portalElementIds.has(wrapper.id)) {
        wrapper.remove();
      }
    });
  }

  static destroyChildViews(el: Element, liveSocket: LiveSocket) {
    if (DOM.isPhxChild(el) || DOM.isPhxSticky(el)) {
      liveSocket.destroyViewByEl(el);
    }
    if (el.firstElementChild) {
      DOM.all(el, `${PHX_VIEW_SELECTOR}, [${PHX_STICKY}]`, (child) => {
        if (DOM.isPhxChild(child) || DOM.isPhxSticky(child)) {
          liveSocket.destroyViewByEl(child);
        }
      });
    }
  }

  static runPendingRemoves(
    pendingRemoves: Element[],
    view: View,
    onDone: (els: Element[]) => void,
  ) {
    if (pendingRemoves.length === 0) return;
    // Mark rows as actively fading and reset change-tracking for components
    // inside them: because already-fading elements are not reused, a re-insert
    // before the fade ends must render full HTML rather than a `data-phx-skip`
    // shell.
    pendingRemoves.forEach((el) => DOM.markFading(el, view.id));
    view.resetComponentRenders(pendingRemoves);
    const { liveSocket } = view;
    liveSocket.transitionRemoves(pendingRemoves, view, () => {
      const stillRemoving = pendingRemoves.filter(
        (el) => DOM.private(el, "removing") === view.id,
      );
      pendingRemoves.forEach((el) => DOM.unmarkFading(el, view.id));
      stillRemoving.forEach((el) => {
        DOMPatch.rescuePortals(el, liveSocket, view);
        DOMPatch.destroyChildViews(el, liveSocket);
        el.remove();
      });
      if (stillRemoving.length > 0) {
        onDone(stillRemoving);
      }
    });
  }

  private transitionPendingRemoves() {
    DOMPatch.runPendingRemoves(this.pendingRemoves, this.view, (els) =>
      this.trackAfterTransitionsDiscarded(els),
    );
  }

  private isChangedSelect(fromEl, toEl) {
    if (!(fromEl instanceof HTMLSelectElement) || fromEl.multiple) {
      return false;
    }
    if (fromEl.options.length !== toEl.options.length) {
      return true;
    }

    // keep the current value
    toEl.value = fromEl.value;

    // in general we have to be very careful with using isEqualNode as it does not a reliable
    // DOM tree equality check, but for selection attributes and options it works fine
    return !fromEl.isEqualNode(toEl);
  }

  private skipCIDSibling(el) {
    return el.nodeType === Node.ELEMENT_NODE && el.hasAttribute(PHX_SKIP);
  }

  // A patch from the copy has no stream operations, only the items with their ref.
  private keepStreamRef(el, toEl) {
    const ref = this.isFromClone && toEl.getAttribute(PHX_STREAM_REF);
    if (ref) this.setStreamRef(el, ref);
  }

  // In the copy, the content of a portal stays in its template.
  private patchPortal(template, toTemplate, morph) {
    this.clone?.invalidatePortals();
    const source = toTemplate.content.firstElementChild;
    if (!source) return;
    let target =
      template === toTemplate ? null : template.content.firstElementChild;
    if (this.skipCIDSibling(source)) {
      const taken = this.places?.take(source, template) || null;
      if (taken) {
        if (target && target !== taken) {
          if (!this.places?.detach(target)) {
            this.onNodeDiscarded(target);
          }
        }
        this.clone?.markVisited(template);
        template.content.replaceChildren(taken);
      }
      return;
    }
    if (
      !target ||
      target.localName !== source.localName ||
      target.id !== source.id
    ) {
      const previous = target;
      target = template.ownerDocument.createElementNS(
        source.namespaceURI,
        source.localName,
      );
      // Changing only the wrapper tag (same ID) must retain children omitted
      // from the diff, including existing stream items.
      if (previous?.id === source.id) {
        target.append(...previous.childNodes);
      } else if (previous) {
        this.clone?.markVisited(template);
        if (!this.places?.detach(previous)) {
          this.onNodeDiscarded(previous);
        }
      }
      template.content.replaceChildren(target);
    }
    morph(target, source, true);
  }

  private retirePortalWrapper(prev: Element) {
    this.view.dropPortalElementId(prev.id);
    DOMPatch.rescuePortals(prev, this.liveSocket, this.view);
    if (!this.places?.detach(prev)) {
      prev.remove();
      this.onNodeDiscarded(prev);
    }
  }

  private teleport(el, morph, allowMissing = false): boolean {
    const targetSelector = el.getAttribute(PHX_PORTAL);
    const portalContainer = document.querySelector(targetSelector);
    // phx-portal templates must have a single root element, so we assume this to be
    // the case here
    const toTeleport = el.content.firstElementChild;
    if (!toTeleport) return true;
    const isSkipped = this.skipCIDSibling(toTeleport);
    const prevForTemplate = el.id
      ? this.view.portals.getByTemplate(el.id)
      : undefined;

    if (isSkipped) {
      const existing =
        (toTeleport.id
          ? document.getElementById(toTeleport.id) ||
            this.view.portals.get(toTeleport.id)?.wrapper
          : null) ||
        this.places?.take(toTeleport, portalContainer || el) ||
        prevForTemplate?.wrapper ||
        null;
      if (!existing) return true;
      const entry = this.view.portals.get(existing.id);
      if (!portalContainer && !(entry && entry.target === targetSelector)) {
        if (allowMissing) return false;
        throw new Error(
          "portal target with selector " + targetSelector + " not found",
        );
      }
      if (prevForTemplate && prevForTemplate.wrapper !== existing) {
        this.retirePortalWrapper(prevForTemplate.wrapper);
      }
      if (portalContainer && !portalContainer.contains(existing)) {
        const wasDetached = !existing.isConnected && !!entry;
        portalContainer.appendChild(existing);
        if (wasDetached) {
          this.view.portals.onReattached(existing);
        }
      }
      existing.setAttribute(PHX_TELEPORTED_REF, this.view.id);
      existing.setAttribute(PHX_TELEPORTED_SRC, el.id);
      this.view.portals.push(existing, targetSelector, el.id);
      return true;
    }

    if (!toTeleport.id) {
      throw new Error(
        "phx-portal template must have a single root element with ID!",
      );
    }
    const entry = this.view.portals.get(toTeleport.id);
    if (!portalContainer && !(entry && entry.target === targetSelector)) {
      if (allowMissing) return false;
      throw new Error(
        "portal target with selector " + targetSelector + " not found",
      );
    }
    const existing =
      document.getElementById(toTeleport.id) ||
      entry?.wrapper ||
      this.places?.take(toTeleport, portalContainer || el) ||
      null;
    if (prevForTemplate && prevForTemplate.wrapper !== existing) {
      this.retirePortalWrapper(prevForTemplate.wrapper);
    }
    let portalTarget;
    let reattached = false;
    if (existing) {
      // check if the element needs to be moved to another target
      if (portalContainer && !portalContainer.contains(existing)) {
        const wasDetached = !existing.isConnected && !!entry;
        portalContainer.appendChild(existing);
        if (wasDetached) {
          reattached = true;
        }
      }
      // we already teleported in a previous patch
      portalTarget = existing;
    } else {
      // create empty target and morph it recursively
      portalTarget = document.createElementNS(
        toTeleport.namespaceURI,
        toTeleport.localName,
      );
      portalContainer!.appendChild(portalTarget);
    }
    // mark the target as teleported;
    // to prevent unnecessary attribute modifications, we set the attribute
    // on the source and remove it after morphing (we could also just keep it)
    // otherwise morphdom would remove it, as the ref is not present in the source
    // and we'd need to set it back after each morph
    toTeleport.setAttribute(PHX_TELEPORTED_REF, this.view.id);
    toTeleport.setAttribute(PHX_TELEPORTED_SRC, el.id);
    // We need to clone the element, because in some cases morphdom might
    // morph the same element multiple times and morphdom modifies the source
    // element.
    const updated =
      (morph(portalTarget, toTeleport.cloneNode(true), true) as Element) ||
      portalTarget;
    toTeleport.removeAttribute(PHX_TELEPORTED_REF);
    toTeleport.removeAttribute(PHX_TELEPORTED_SRC);
    // store a reference to the teleported element in the view
    // to cleanup when the view is destroyed and to re-attach if its target
    // container is replaced or temporarily removed
    this.view.portals.push(updated, targetSelector, el.id);
    if (reattached) {
      this.view.portals.onReattached(updated);
    }
    return true;
  }

  private handleRuntimeHook(el: HTMLScriptElement, source: string | Node) {
    // usually, scripts are not executed when morphdom adds them to the DOM
    // we special case runtime colocated hooks
    const name = el.getAttribute(PHX_RUNTIME_HOOK)!;
    let nonce =
      el.nonce ||
      (el.hasAttribute("nonce") ? el.getAttribute("nonce") : null) ||
      (this.view.clone?.inCopy(el) as Element | undefined)?.getAttribute(
        "nonce",
      ) ||
      null;
    if (el.hasAttribute("nonce") && typeof source === "string") {
      const template = document.createElement("template");
      template.innerHTML = source;
      nonce =
        template.content
          .querySelector(`script[${PHX_RUNTIME_HOOK}="${CSS.escape(name)}"]`)
          ?.getAttribute("nonce") ?? nonce;
    }
    const script = document.createElement("script");
    script.textContent = el.textContent;
    DOM.mergeAttrs(script, el, { isIgnored: false });
    if (nonce) {
      script.nonce = nonce;
    }
    el.replaceWith(script);
    return script;
  }
}
