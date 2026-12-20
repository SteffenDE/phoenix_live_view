import {
  PHX_COMPONENT,
  PHX_VIEW_REF,
  PHX_PRUNE,
  PHX_ROOT_ID,
  PHX_SESSION,
  PHX_SKIP,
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
import PendingPatch, { PendingStream } from "./pending_patch";
import morphdom from "morphdom";
import View from "./view";
import LiveSocket from "./live_socket";

type Stream = Set<any>;
type MorphdomOptions = Parameters<typeof morphdom>[2] & {
  // morphdom's types are outdated
  onBeforeElUpdated: (fromEl: Element, toEl: Element) => boolean | Element;
};
type BeforeUpdatedCallback = (fromEl: Element, toEl: Element) => void;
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
  private pendingRemoves: any[];
  private phxRemove: string;
  private targetContainer: Element;
  private beforeUpdatedCallbacks: BeforeUpdatedCallback[];
  private afterAddedCallbacks: AfterAddedCallback[];
  private afterUpdatedCallbacks: AfterUpdatedCallback[];
  private afterPhxChildAddedCallbacks: AfterPhxChildAddedCallback[];
  private afterDiscardedCallbacks: AfterDiscardedCallback[];
  private afterTransitionsDiscardedCallbacks: AfterTransitionsDiscardedCallback[];
  private withChildren: boolean;
  private streamsOnly: boolean;

  constructor(
    view: View,
    container: Element,
    html: string | Node,
    streams: Set<Stream>,
    targetCID: number | null,
    opts: {
      withChildren?: boolean;
      streamsOnly?: boolean;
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
    this.pendingRemoves = [];
    this.phxRemove = this.liveSocket.binding("remove");
    // If we patch a component, we always pass a string
    this.targetContainer = targetCID
      ? view.getComponent(targetCID)
      : container;
    this.beforeUpdatedCallbacks = [];
    this.afterAddedCallbacks = [];
    this.afterUpdatedCallbacks = [];
    this.afterPhxChildAddedCallbacks = [];
    this.afterDiscardedCallbacks = [];
    this.afterTransitionsDiscardedCallbacks = [];
    this.withChildren = opts.withChildren ?? false;
    this.streamsOnly = opts.streamsOnly ?? false;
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
    const { view, liveSocket, html, container } = this;
    const reportError = (code, message, metadata, context?) =>
      view.logError(code, message, metadata, context);
    const targetContainer = this.targetContainer;
    const pending = view.pendingPatch;

    const rawHtml = typeof html === "string" ? html : "";
    const toRoot = this.streamsOnly ? null : this.parseRoot(html);
    if (!this.streamsOnly && !toRoot) return true;

    const { byContainer: incomingStreams } =
      toRoot instanceof Element
        ? pending.extractStreams(toRoot, this.streams)
        : { byContainer: new Map() };
    // Snapshot every extracted stream item from this diff before any locked
    // subtree moves ops into `pending.streams`. Passed to `pending.hold` so
    // `markRemovedStreams` sees cards/streams that moved into another stream
    // row in this same diff instead of manufacturing a bogus reset.
    const allIncomingStreamItems: Element[] = [];
    incomingStreams.forEach((ops) => {
      ops.forEach((op) => {
        op.inserts.forEach((ins) => {
          this.streamInserts[ins.id] = ins;
        });
        op.items.forEach((el) => allIncomingStreamItems.push(el));
      });
    });

    // When the LiveView root itself is locked and patched with childrenOnly,
    // morphdom never calls onBeforeElUpdated on targetContainer, so hold here.
    if (
      targetContainer === view.el &&
      !this.withChildren &&
      toRoot instanceof Element &&
      pending.isLocked(targetContainer)
    ) {
      incomingStreams.forEach((ops, containerId) => {
        ops.forEach((op) => {
          pending
            .queueStream(containerId, op)
            .forEach((prev) => view.trackReplacedPending(prev));
        });
      });
      pending
        .hold(targetContainer, toRoot, toRoot, allIncomingStreamItems)
        .forEach((prev) => view.trackReplacedPending(prev));
      return true;
    }

    const focused = liveSocket.getActiveElement();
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
    // `afterMorph` defers follow-up morphs until the outer morphdom pass has
    // inserted restored nodes into the live DOM. Why? If a parked live node is
    // restored inside `onBeforeNodeAdded`, it is NOT yet connected to
    // `document` until morphdom actually inserts it; running `morph(restored,
    // el, true)` immediately would fire hook `updated()` callbacks while
    // `this.el.isConnected === false`. Deferring to `afterMorph` guarantees
    // hooks always see connected elements.
    const afterMorph: Array<() => void> = [];
    // Tracks pending trees replaced or subsumed earlier in *this* patch so a
    // sibling/unlocked branch encountering `data-phx-skip` later in the same
    // morph can still steal unapplied component updates from them.
    const replacedPending: Array<Element> = [];
    const restoredNodes = new WeakSet<Node>();

    // as the portal target itself could be at the end of the DOM,
    // it may not be present while morphing previous parts;
    // therefore we apply all teleports after the morphing is done
    let portalCallbacks: Array<() => void> = [];

    let externalFormTriggered: Element | null = null;

    const notifyAddedEl = (el: Node) => {
      if (restoredNodes.has(el)) return;
      if (!(el instanceof Element)) {
        added.push(el);
        return;
      }

      // phx-portal handling
      if (DOM.isPortalTemplate(el)) {
        portalCallbacks.push(() => this.teleport(el, morph));
      }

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
        el = this.handleRuntimeHook(el as HTMLScriptElement, rawHtml);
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

    const restoreDescendants = (
      el: Element,
      morphRoot: Element,
      doMorph: (target: Element, source: Node, withChildren?: boolean) => void,
    ) => {
      const hasRestorables = view.hasRestorables();
      if (!hasRestorables && morphRoot === view.el) return;
      let child = el.firstElementChild;
      while (child) {
        const current = child;
        const next = current.nextElementSibling;
        if (
          hasRestorables ||
          current.id ||
          current.hasAttribute(PHX_COMPONENT)
        ) {
          const restored = this.takeRestorable(
            current,
            morphRoot,
            restoredNodes,
          );
          if (restored && restored.nodeName === current.nodeName) {
            current.replaceWith(restored);
            restoredNodes.add(restored);
            afterMorph.push(() => doMorph(restored, current, true));
            child = next;
            continue;
          }
        }
        if (current.firstElementChild && hasRestorables) {
          // A locked parent will hold its incoming `toEl` instead of morphing
          // immediately. Do not restore parked descendants into a locked
          // parent's target tree prematurely (which would mix live DOM into
          // the held target and risk replacing the descendant with a skip
          // placeholder on a subsequent morph).
          let live: Element | null = current.id
            ? this.findLiveElement(current.id)
            : null;
          if (!live) {
            const magic = current.getAttribute(PHX_MAGIC_ID);
            if (magic) {
              const found = document.querySelector(
                `[${PHX_MAGIC_ID}="${CSS.escape(magic)}"]`,
              );
              if (found && this.view.ownsElement(found)) live = found;
            }
          }
          if (live && pending.isLocked(live)) {
            child = next;
            continue;
          }
        }
        if (current.firstElementChild) {
          restoreDescendants(current, morphRoot, doMorph);
        }
        child = next;
      }
    };

    const morph = (
      morphTarget: Element,
      source: Node | string,
      withChildren = this.withChildren,
    ) => {
      const morphCallbacks: MorphdomOptions = {
        // normally, we are running with childrenOnly, as the patch HTML for a LV
        // does not include the LV attrs (data-phx-session, etc.)
        // when we are patching a live component, we do want to patch the root element as well
        childrenOnly:
          morphTarget.getAttribute(PHX_COMPONENT) === null && !withChildren,
        keyedRoot: morphTarget.getAttribute(PHX_COMPONENT) != null,
        getNodeKey: (node) => {
          if (!(node instanceof Element)) return null;
          if (DOM.isPhxDestroyed(node)) {
            return null;
          }
          // If we have a join patch, then by definition there was no PHX_MAGIC_ID.
          // This is important to reduce the amount of elements morphdom discards.
          if (isJoinPatch) {
            return node.id;
          }

          // If ID was touched by JavaScript hook, use PHX_MAGIC_ID for matching.
          // This ensures morphdom can match elements even when JS modifies their IDs.
          if (DOM.private(node, "clientsideIdAttribute")) {
            return node.getAttribute(PHX_MAGIC_ID);
          }

          return node.id || node.getAttribute(PHX_MAGIC_ID);
        },
        // skip indexing from children when container is stream
        skipFromChildren: (from) => {
          return from.getAttribute(phxUpdate) === PHX_STREAM;
        },
        onBeforeElChildrenUpdated: (fromEl, toEl) => {
          // Stream items are reconciled by `applyStream`, not morphdom.
          // Returning false when `toEl` has no non-stream children (like an
          // empty-state row) prevents morphdom from walking or pruning existing
          // stream rows or dead-render whitespace text nodes inside the stream.
          if (
            fromEl.getAttribute(phxUpdate) === PHX_STREAM &&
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

          const restored = this.takeRestorable(el, morphTarget, restoredNodes);
          if (restored && restored.nodeName === el.nodeName) {
            restoredNodes.add(restored);
            afterMorph.push(() => morph(restored, el, true));
            return restored;
          }

          let addedEl: Element = el;
          if (this.skipCIDSibling(addedEl) && addedEl.hasAttribute(PHX_MAGIC_ID)) {
            const stolen = pending.takeSkippedUpdate(
              addedEl.getAttribute(PHX_MAGIC_ID)!,
              replacedPending,
            );
            if (stolen) addedEl = stolen;
          } else if (
            pending.patches.size > 0 ||
            pending.streams.size > 0 ||
            replacedPending.length > 0
          ) {
            pending
              .all(addedEl, `[${PHX_SKIP}][${PHX_MAGIC_ID}]`)
              .forEach((skipped) => {
                if (skipped === addedEl) return;
                const stolen = pending.takeSkippedUpdate(
                  skipped.getAttribute(PHX_MAGIC_ID)!,
                  replacedPending,
                );
                if (stolen) skipped.replaceWith(stolen);
              });
          }

          DOM.maintainPrivateHooks(
            addedEl,
            addedEl,
            phxViewportTop,
            phxViewportBottom,
          );
          restoreDescendants(addedEl, morphTarget, morph);
          return addedEl;
        },
        onNodeAdded: (el) => notifyAddedEl(el),
        onNodeDiscarded: (el) => this.onNodeDiscarded(el, isJoinPatch),
        onBeforeNodeDiscarded: (el) => {
          // Non-element nodes can always be discarded
          if (!(el instanceof Element)) {
            return true;
          }

          if (el.getAttribute(PHX_PRUNE) !== null) {
            return true;
          }
          if (
            el.parentElement !== null &&
            (DOM.isPhxUpdate(el.parentElement, phxUpdate, [PHX_STREAM]) ||
              (el.id &&
                DOM.isPhxUpdate(el.parentElement, phxUpdate, [
                  "append",
                  "prepend",
                ])))
          ) {
            return false;
          }
          // don't remove teleported elements
          if (el.getAttribute(PHX_TELEPORTED_REF)) {
            return false;
          }
          if (this.maybePendingRemove(el)) {
            return false;
          }
          if (this.skipCIDSibling(el)) {
            return false;
          }
          // If an ancestor was already detached into the discard batch, keep
          // nested keyed nodes inside it so moving/parking preserves nesting.
          if (
            this.afterDiscardedCallbacks.length > 0 &&
            el.parentElement &&
            !el.parentElement.isConnected
          ) {
            return false;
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
            // `toEl` has `data-phx-skip`, meaning `Rendered` believes the DOM
            // already has the latest markup for this `PHX_MAGIC_ID`. That
            // assumption breaks when the component was previously updated while
            // locked! Three cases:
            //  1. `fromEl` is still locked: if a newer update for this magicId
            //     was sitting in another pending tree (e.g., it moved from one
            //     lock to this lock), steal and hold it on `fromEl`.
            //  2. `fromEl` itself had a held pending patch: flush it now via
            //     `afterMorph` (it just became unlocked or moved out).
            //  3. Another pending tree (or `replacedPending` from earlier in
            //     this morph) still holds an unapplied update for this magicId:
            //     steal it and apply it via `afterMorph` so the unlocked branch
            //     does not render stale content.
            const magicId = toEl.getAttribute(PHX_MAGIC_ID);
            if (pending.isLocked(fromEl)) {
              if (magicId) {
                const stolen = pending.takeSkippedUpdate(
                  magicId,
                  replacedPending,
                );
                if (stolen) {
                  pending
                    .hold(
                      fromEl,
                      stolen,
                      stolen,
                      allIncomingStreamItems,
                      replacedPending,
                    )
                    .forEach((prev) => {
                      replacedPending.push(prev);
                      view.trackReplacedPending(prev);
                    });
                }
              }
              return false;
            }
            const held = pending.take(fromEl);
            if (held) {
              afterMorph.push(() => morph(fromEl, held, true));
              return false;
            }
            if (magicId) {
              const stolen = pending.takeSkippedUpdate(magicId, replacedPending);
              if (stolen) {
                afterMorph.push(() => morph(fromEl, stolen, true));
              }
            }
            return false;
          }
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
          if (pending.isLocked(fromEl)) {
            // `fromEl` is locked: stop morphdom from descending into it.
            // 1. Any incoming stream ops whose container lives inside `toEl`
            //    are queued in `pending.streams` so multiple stream diffs while
            //    locked accumulate instead of being lost when `toEl` is replaced.
            // 2. Store `toEl` on `fromEl` via `pending.hold(...)`, which merges
            //    skipped magicIds from any older held tree and subsumes covered
            //    descendant pending patches.
            pending
              .all(toEl, `[${phxUpdate}="${PHX_STREAM}"]`)
              .forEach((streamEl) => {
                if (streamEl.id && incomingStreams.has(streamEl.id)) {
                  incomingStreams.get(streamEl.id)!.forEach((op) => {
                    pending.queueStream(streamEl.id, op).forEach((prev) => {
                      replacedPending.push(prev);
                      view.trackReplacedPending(prev);
                    });
                  });
                  incomingStreams.delete(streamEl.id);
                }
              });
            pending
              .hold(
                fromEl,
                toEl,
                toRoot instanceof Element ? toRoot : toEl,
                allIncomingStreamItems,
                replacedPending,
              )
              .forEach((prev) => {
                replacedPending.push(prev);
                view.trackReplacedPending(prev);
              });
            return false;
          }
          // `fromEl` is unlocked and `toEl` is NOT skipped, so `toEl` is newer
          // than any pending patch held on `fromEl` (or any stale non-skipped
          // copy of the same magicId sitting in another pending tree). Merge
          // any skipped inner magicIds from the older copy before morphing.
          pending.mergeSkipped(pending.take(fromEl), toEl);
          const freshMagicId = toEl.getAttribute(PHX_MAGIC_ID);
          if (
            freshMagicId &&
            (pending.patches.size > 0 || pending.streams.size > 0)
          ) {
            const stale = pending.takeSkippedUpdate(freshMagicId);
            if (stale) {
              pending.mergeSkipped(stale, toEl);
              // Keep `stale` available in `replacedPending` so a child that
              // moved out of `fromEl` to a later sibling with `data-phx-skip`
              // can still steal its unapplied edit during this same morph.
              replacedPending.push(stale);
            }
          }

          if (
            DOM.isIgnored(fromEl, phxUpdate) ||
            (fromEl.form && fromEl.form.isSameNode(externalFormTriggered))
          ) {
            this.trackBeforeUpdated(fromEl, toEl);
            DOM.mergeAttrs(fromEl, toEl, {
              isIgnored: DOM.isIgnored(fromEl, phxUpdate),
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
            portalCallbacks.push(() => this.teleport(toEl, morph));
            // Note: we can't write fromEl.innerHTML = toEl.innerHTML because in Chrome
            // the HTML parser would drop nested forms, even when it should not.
            // https://issues.chromium.org/issues/490290430
            fromEl.content.replaceChildren(toEl.content.cloneNode(true));
            return false;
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
            if (DOM.isPhxUpdate(toEl, phxUpdate, ["append", "prepend"])) {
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
            this.trackBeforeUpdated(fromEl, toEl);
            return fromEl;
          }
        },
      };

      morphdom(morphTarget, source, morphCallbacks);
    };

    // Reconciles a single unlocked stream container against one or more queued
    // `StreamOp`s using `PendingPatch.simulateStream`.
    //
    // Walking `ids` from back to front with a moving `anchor` (starting at the
    // first non-stream child, e.g. an empty-state row) puts every surviving
    // item in its exact final position in one linear pass, uses `moveBefore`
    // only when an item actually needs to move, and never touches or re-morphs
    // stream rows outside `touched`.
    const applyStream = (
      liveContainer: Element,
      pendingStream: PendingStream,
    ) => {
      const liveMap = new Map<string, Element>();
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
          initialIds.push(child.id);
          liveMap.set(child.id, child);
          initialRefById.set(child.id, ref);
        } else if (!nonStreamAnchor) {
          nonStreamAnchor = child;
        }
      }

      const { ids, touched, refById, items } = PendingPatch.simulateStream(
        initialIds,
        pendingStream.ops,
        pendingStream.items,
        initialRefById,
      );
      const finalSet = new Set(ids);

      // 1. Remove deleted or evicted live stream items
      for (const [id, child] of liveMap) {
        if (!finalSet.has(id)) {
          this.removeEl(child);
        }
      }
      // Report any queued/incoming items that did not survive in `finalSet`
      // (including existing rows that received a new LiveComponent update and
      // were then evicted by a limit before that update reached the live DOM).
      for (const [id, itemEl] of items) {
        if (!finalSet.has(id)) {
          replacedPending.push(itemEl);
          view.trackReplacedPending(itemEl);
        }
      }

      // 2. Insert, update and position surviving stream items before non-stream children.
      // Batch consecutive brand-new detached rows into a DocumentFragment so
      // large bulk inserts (e.g. 8,000 rows) touch the live DOM once.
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

      for (let i = ids.length - 1; i >= 0; i--) {
        const id = ids[i];
        const existing = liveMap.get(id);
        const itemEl = items.get(id);
        let node: Element | undefined = existing;
        let isNewDetached = false;

        if (existing) {
          if (touched.has(id) && itemEl) {
            const ref = refById.get(id);
            if (ref) this.setStreamRef(existing, ref);
            morph(existing, itemEl, true);
          }
        } else if (itemEl) {
          const ref = refById.get(id);
          if (ref) this.setStreamRef(itemEl, ref);
          const restorable = this.takeRestorable(
            itemEl,
            liveContainer,
            restoredNodes,
          );
          if (restorable && restorable.nodeName === itemEl.nodeName) {
            if (ref) this.setStreamRef(restorable, ref);
            afterMorph.push(() => morph(restorable, itemEl, true));
            node = restorable;
          } else {
            DOM.maintainPrivateHooks(
              itemEl,
              itemEl,
              phxViewportTop,
              phxViewportBottom,
            );
            restoreDescendants(itemEl, liveContainer, morph);
            node = itemEl;
            isNewDetached = true;
          }
        }

        if (node) {
          if (isNewDetached) {
            if (!frag) frag = document.createDocumentFragment();
            frag.insertBefore(node, frag.firstChild);
            fragAdded.push(node);
          } else {
            flushFrag();
            if (
              node.parentElement !== liveContainer ||
              node.nextElementSibling !== anchor
            ) {
              this.moveOrInsertBefore(liveContainer, node, anchor);
            }
            anchor = node;
          }
        }
      }
      flushFrag();
    };

    this.trackBeforeUpdated(container, container);

    liveSocket.time("morphdom", () => {
      // On join, dead-rendered stream items from the initial HTML do not have
      // `data-phx-stream-ref` yet and may exceed a connected mount's `:limit`
      // (or be omitted on mount). Remove them from the container before
      // `applyStream` runs so connected mount limits apply cleanly, while
      // staging items whose IDs *are* reinserted by the join diff via
      // `stageRestorable` so `applyStream` reuses their existing DOM nodes
      // instead of recreating them.
      if (isJoinPatch) {
        const nonStreamIds = new Set<string>();
        if (toRoot instanceof Element) {
          pending
            .all(toRoot, `[${phxUpdate}="${PHX_STREAM}"]`)
            .forEach((s) => {
              Array.from(s.children).forEach((c) => {
                if (c.id) nonStreamIds.add(c.id);
              });
            });
        }
        DOM.all(this.container, `[${phxUpdate}=${PHX_STREAM}]`)
          .filter((el) => this.view.ownsElement(el))
          .forEach((el) => {
            Array.from(el.children).forEach((child) => {
              if (child.id && nonStreamIds.has(child.id)) return;
              if (child.id && this.streamInserts[child.id]) {
                child.remove();
                this.view.stageRestorable(child);
              } else {
                this.removeEl(child);
              }
            });
          });
      }

      if (!this.streamsOnly && toRoot) {
        morph(targetContainer, toRoot);
      }
      while (afterMorph.length > 0) {
        const pendingAfter = afterMorph.splice(0);
        pendingAfter.forEach((fn) => fn());
      }

      // Queue any remaining incoming stream ops, then drain all unlocked streams
      // and portals (looping so nested streams / portals inside stream items settle).
      incomingStreams.forEach((ops, containerId) => {
        ops.forEach((op) => {
          pending.queueStream(containerId, op).forEach((prev) => {
            replacedPending.push(prev);
            view.trackReplacedPending(prev);
          });
        });
      });

      // Drain unlocked portals, unlocked pending streams, and deferred
      // `afterMorph` callbacks in a small fixed-point loop. Why a loop?
      // - A stream item can contain a `<template phx-portal>` (which needs a
      //   portal pass) or a nested stream container (which needs another stream
      //   pass once its parent item is in the DOM).
      // - A portal can teleport a stream container out of a locked element into
      //   an unlocked target, or vice versa.
      // Capped at 8 passes to guard against pathological cycles.
      let pass = 0;
      let progressed = true;
      while (progressed && pass < 8) {
        progressed = false;
        pass++;
        while (portalCallbacks.length > 0) {
          const copy = portalCallbacks.slice();
          portalCallbacks = [];
          copy.forEach((callback) => callback());
          progressed = true;
        }
        for (const [containerId, pendingStream] of Array.from(pending.streams)) {
          const liveContainer = this.findLiveElement(containerId);
          if (!liveContainer) continue;
          if (pending.lockedAncestor(liveContainer, true)) {
            continue;
          }
          pending.deleteStream(containerId);
          applyStream(liveContainer, pendingStream);
          progressed = true;
        }
        if (afterMorph.length > 0) {
          const pendingAfter = afterMorph.splice(0);
          pendingAfter.forEach((fn) => fn());
          progressed = true;
        }
      }

      // check for any teleported elements whose portal template is gone
      this.view.portalElementIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
          const srcId = el.getAttribute(PHX_TELEPORTED_SRC);
          if (srcId) {
            const source =
              document.getElementById(srcId) ||
              pending.findInParked(`#${CSS.escape(srcId)}`)[0];
            if (!source) {
              el.remove();
              this.onNodeDiscarded(el);
              this.view.dropPortalElementId(id);
            }
          }
        }
      });
    });

    if (liveSocket.isDebugEnabled()) {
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
        appendPrependUpdates.forEach((update) => update.perform());
      });
    }

    liveSocket.silenceEvents(() =>
      DOM.restoreFocus(focused, selectionStart, selectionEnd),
    );
    DOM.dispatchEvent(document, "phx:update");
    added.forEach((el) => this.trackAfterAdded(el));
    updates.forEach((el) => this.trackAfterUpdated(el));

    this.transitionPendingRemoves();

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

  private trackBeforeUpdated(fromEl: Element, toEl: Element) {
    this.beforeUpdatedCallbacks.forEach((cb) => cb(fromEl, toEl));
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

  private onNodeDiscarded(el, isJoinPatch = false) {
    // Nested LiveView destruction is deferred to View's discard batch when
    // running through performPatch, so moved or parked subtrees survive.
    // On join patches (including live navigation), destroy immediately so
    // hooks on reused IDs from removed sticky views re-mount cleanly (#3496).
    if (isJoinPatch || this.afterDiscardedCallbacks.length === 0) {
      if (DOM.isPhxChild(el) || DOM.isPhxSticky(el)) {
        this.liveSocket.destroyViewByEl(el);
      }
    }
    this.trackAfterDiscarded(el);
  }

  private maybePendingRemove(node) {
    if (node.getAttribute && node.getAttribute(this.phxRemove) !== null) {
      if (!DOM.private(node, "pendingRemove")) {
        DOM.putPrivate(node, "pendingRemove", true);
        this.pendingRemoves.push(node);
      }
      return true;
    } else {
      return false;
    }
  }

  private removeEl(el: Element) {
    if (!this.maybePendingRemove(el)) {
      el.remove();
      this.onNodeDiscarded(el);
    }
  }

  private setStreamRef(el, ref) {
    DOM.putSticky(el, PHX_STREAM_REF, (el) =>
      el.setAttribute(PHX_STREAM_REF, ref),
    );
  }

  // Reorder a child within its parent. When supported, use the atomic
  // moveBefore (https://developer.mozilla.org/en-US/docs/Web/API/Node/moveBefore)
  // so connected custom elements (and other state-bearing nodes like iframes)
  // are not disconnected and reconnected by the move. Falls back to
  // insertBefore otherwise. Passing `ref === null` moves to the end.
  // See also https://github.com/phoenixframework/phoenix_live_view/issues/4212.
  private moveOrInsertBefore(parent, child, ref) {
    // Only use atomic `moveBefore` for already-connected nodes; calling it on
    // a detached element throws `HierarchyRequestError` in Chromium.
    if (child.isConnected && typeof parent.moveBefore === "function") {
      try {
        parent.moveBefore(child, ref);
        return;
      } catch {
        // moveBefore can throw (e.g. HierarchyRequestError) in cases where
        // an atomic move is not possible; fall back to insertBefore.
      }
    }
    parent.insertBefore(child, ref);
  }

  private parseRoot(input: string | Node): Node | null {
    if (typeof input === "string") {
      const tpl = document.createElement("template");
      tpl.innerHTML = input.trim();
      return tpl.content.firstChild;
    }
    if (input.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
      return (input as DocumentFragment).firstChild;
    }
    return input;
  }

  private findLiveElement(id: string): Element | null {
    const byId = document.getElementById(id);
    if (byId && this.view.ownsElement(byId)) return byId;
    if (!this.view.el.isConnected) {
      return this.view.el.querySelector(`#${CSS.escape(id)}`);
    }
    return null;
  }

  private isInsideRestored(el: Element, restoredNodes: WeakSet<Node>): boolean {
    for (let node = el.parentElement; node; node = node.parentElement) {
      if (restoredNodes.has(node)) return true;
    }
    return false;
  }

  private takeRestorable(
    el: Element,
    morphRoot: Element,
    restoredNodes: WeakSet<Node>,
  ): Element | null {
    // When morphRoot is view.el, morphdom's upfront indexTree already indexed
    // all keyed nodes currently in view.el, so only restore from parked (not
    // from batch-discarded nodes that belong to this same morphdom call).
    const restored =
      morphRoot === this.view.el
        ? this.view.pendingPatch.takeParked(el)
        : this.view.takeRestorable(el);
    if (restored) return restored;
    // For partial patches (component patches, unlock patches, stream inserts),
    // morphdom's indexTree only saw morphRoot, so check for a live element in
    // this view outside morphRoot (or inside a just-restored parked subtree).
    const canSteal = (existing: Element) =>
      !morphRoot.contains(existing) ||
      this.isInsideRestored(existing, restoredNodes);
    if (morphRoot === this.view.el && !this.view.hasRestorables()) {
      // Even in a full-view patch, a just-restored parked subtree wasn't seen
      // by morphdom's upfront indexTree.
      if (el.id) {
        const existing = this.findLiveElement(el.id);
        if (existing && this.isInsideRestored(existing, restoredNodes)) {
          return existing;
        }
      }
      return null;
    }
    if (el.id) {
      const existing = this.findLiveElement(el.id);
      if (existing && canSteal(existing)) return existing;
    }
    const cid = el.getAttribute(PHX_COMPONENT);
    if (cid && el.getAttribute(PHX_VIEW_REF) === this.view.id) {
      const existing = this.view.findComponent(parseInt(cid, 10));
      if (existing && canSteal(existing)) return existing;
    }
    return null;
  }

  private transitionPendingRemoves() {
    const { pendingRemoves, liveSocket } = this;
    if (pendingRemoves.length > 0) {
      liveSocket.transitionRemoves(pendingRemoves, this.view, () => {
        pendingRemoves.forEach((el) => {
          const child = DOM.firstPhxChild(el);
          if (child) {
            liveSocket.destroyViewByEl(child);
          }
          el.remove();
        });
        this.trackAfterTransitionsDiscarded(pendingRemoves);
      });
    }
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

  private teleport(el, morph) {
    const targetSelector = el.getAttribute(PHX_PORTAL);
    const portalContainer = document.querySelector(targetSelector);
    if (!portalContainer) {
      throw new Error(
        "portal target with selector " + targetSelector + " not found",
      );
    }
    // phx-portal templates must have a single root element, so we assume this to be
    // the case here
    const toTeleport = el.content.firstElementChild;
    // the PHX_SKIP optimization can also apply inside of the <template> elements
    if (this.skipCIDSibling(toTeleport)) {
      return;
    }
    if (!toTeleport?.id) {
      throw new Error(
        "phx-portal template must have a single root element with ID!",
      );
    }
    const existing = document.getElementById(toTeleport.id);
    let portalTarget;
    if (existing) {
      // check if the element needs to be moved to another target
      if (!portalContainer.contains(existing)) {
        portalContainer.appendChild(existing);
      }
      // we already teleported in a previous patch
      portalTarget = existing;
    } else {
      // create empty target and morph it recursively
      portalTarget = document.createElementNS(
        toTeleport.namespaceURI,
        toTeleport.localName,
      );
      portalContainer.appendChild(portalTarget);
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
    morph(portalTarget, toTeleport.cloneNode(true), true);
    toTeleport.removeAttribute(PHX_TELEPORTED_REF);
    toTeleport.removeAttribute(PHX_TELEPORTED_SRC);
    // store a reference to the teleported element in the view
    // to cleanup when the view is destroyed, in case the portal target
    // is outside the view itself
    this.view.pushPortalElementId(toTeleport.id);
  }

  private handleRuntimeHook(el: HTMLScriptElement, source: string) {
    // usually, scripts are not executed when morphdom adds them to the DOM
    // we special case runtime colocated hooks
    const name = el.getAttribute(PHX_RUNTIME_HOOK)!;
    let nonce = el.hasAttribute("nonce") ? el.getAttribute("nonce") : null;
    if (el.hasAttribute("nonce")) {
      const template = document.createElement("template");
      template.innerHTML = source;
      nonce =
        template.content
          .querySelector(`script[${PHX_RUNTIME_HOOK}="${CSS.escape(name)}"]`)
          ?.getAttribute("nonce") ?? null;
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
