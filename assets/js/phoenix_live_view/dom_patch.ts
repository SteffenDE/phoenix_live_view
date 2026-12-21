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
  PHX_REF_SRC,
  PHX_REF_LOCK,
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
import ElementRef from "./element_ref";
import DOM from "./dom";
import DOMPostMorphRestorer from "./dom_post_morph_restorer";
import { extractStreams, simulateStream, StreamOp } from "./stream";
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
  private undoRef: number | null;

  constructor(
    view: View,
    container: Element,
    html: string | Node,
    streams: Set<Stream>,
    targetCID: number | null,
    opts: { withChildren?: boolean; undoRef?: number } = {},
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
      ? DOM.getComponent(this.view.id, targetCID)
      : container;
    this.beforeUpdatedCallbacks = [];
    this.afterAddedCallbacks = [];
    this.afterUpdatedCallbacks = [];
    this.afterPhxChildAddedCallbacks = [];
    this.afterDiscardedCallbacks = [];
    this.afterTransitionsDiscardedCallbacks = [];
    // unlock patches pass undoRef and must morph the locked element itself, not
    // only its children. The first client ref is 0, so this must check for the
    // option's presence rather than truthiness.
    this.withChildren =
      opts.withChildren || opts.undoRef !== undefined || false;
    this.undoRef = opts.undoRef ?? null;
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
    let targetContainer = this.targetContainer;

    if (this.targetCID) {
      const componentTarget = this.componentPatchTarget(targetContainer);
      // A deferred ancestor may already have removed this component. Don't
      // apply its diff to the visible subtree that is waiting to be removed.
      if (!componentTarget) return;
      targetContainer = componentTarget;
    }

    const rawHtml = typeof html === "string" ? html : "";
    const toRoot = this.parseRoot(html);
    if (!toRoot) return true;

    const incomingStreams =
      toRoot instanceof Element
        ? extractStreams(toRoot, this.streams, reportError)
        : new Map<string, StreamOp[]>();
    const deletedStreamIds = new Set<string>();
    incomingStreams.forEach((ops) => {
      ops.forEach((op) => {
        op.inserts.forEach((ins) => {
          this.streamInserts[ins.id] = ins;
        });
        op.deleteIds.forEach((id) => deletedStreamIds.add(id));
      });
    });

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
    const afterMorph: Array<() => void> = [];
    const restoredNodes = new WeakSet<Node>();
    const streamRestorables = new Map<string, Element>();
    const deferredStreamDiscards: Array<Element> = [];
    const ignoredContainers = new Set<Element>();
    // Lazily indexed existing LiveComponents for O(1) lookups during bulk
    // component-row stream inserts (avoids O(new rows * document size) scans).
    let componentIndex: Map<number, Element> | null = null;
    const findExistingComponent = (cid: number): Element | null => {
      if (!componentIndex) {
        componentIndex = new Map();
        const root = targetContainer.isConnected ? document : targetContainer;
        const selector = `[${PHX_VIEW_REF}="${view.id}"][${PHX_COMPONENT}]`;
        for (const el of DOM.all(root, selector)) {
          const id = view.componentID(el);
          if (id !== null && !componentIndex.has(id)) {
            componentIndex.set(id, el);
          }
        }
      }
      const existing = componentIndex.get(cid) || null;
      return existing && existing.isConnected ? existing : null;
    };

    // Report LiveComponents inside never-mounted evicted/unconsumed stream
    // items, recursively entering `<template data-phx-portal>` fragments so
    // portal-only components are not leaked on the server.
    const discardUnmountedItem = (root: Element) => {
      this.trackAfterDiscarded(root);
      this.discardDeferredPortalContent(root);
    };

    // Only elements whose `phx-remove` transition has already started carry
    // the `"fading"` marker (set in `transitionPendingRemoves`). Elements
    // queued earlier in THIS diff have not started fading yet and can still be
    // reclaimed and canceled.
    const isAlreadyFading = (el: Element): boolean =>
      !!DOM.private(el, "fading");

    const cancelPendingRemove = (el: Element) => {
      const idx = this.pendingRemoves.indexOf(el);
      if (idx !== -1) {
        this.pendingRemoves.splice(idx, 1);
        DOM.deletePrivate(el, "pendingRemove");
      }
    };

    const isInsideIgnored = (el: Element): boolean => {
      if (ignoredContainers.size === 0) return false;
      for (let cur: Element | null = el; cur; cur = cur.parentElement) {
        if (ignoredContainers.has(cur)) return true;
      }
      return false;
    };

    // as the portal target itself could be at the end of the DOM,
    // it may not be present while morphing previous parts;
    // therefore we apply all teleports after the morphing is done
    let portalCallbacks: Array<() => void> = [];

    let externalFormTriggered: Element | null = null;

    const indexStreamRestorable = (root: Element) => {
      const indexEl = (el: Element) => {
        if (el.id) streamRestorables.set(el.id, el);
        const magic = el.getAttribute(PHX_MAGIC_ID);
        if (magic) streamRestorables.set(magic, el);
      };
      indexEl(root);
      if (root.firstElementChild) {
        DOM.all(root, `[id], [${PHX_MAGIC_ID}]`, indexEl);
      }
    };

    const takeStreamRestorable = (
      el: Element,
      containerEl: Element,
    ): Element | null => {
      const magic = el.getAttribute(PHX_MAGIC_ID);
      if (streamRestorables.size > 0) {
        const staged =
          (el.id && streamRestorables.get(el.id)) ||
          (magic && streamRestorables.get(magic)) ||
          null;
        if (staged && !staged.isConnected) {
          if (staged.id) streamRestorables.delete(staged.id);
          const stagedMagic = staged.getAttribute(PHX_MAGIC_ID);
          if (stagedMagic) streamRestorables.delete(stagedMagic);
          return staged;
        }
      }
      if (el.id) {
        const searchLockClones =
          deletedStreamIds.has(el.id) || el.hasAttribute(PHX_SKIP);
        const existing = this.findLiveElement(
          el.id,
          targetContainer,
          searchLockClones,
        );
        if (
          existing &&
          !containerEl.contains(existing) &&
          !isAlreadyFading(existing)
        )
          return existing;
      }
      const cid = el.getAttribute(PHX_COMPONENT);
      if (cid && el.getAttribute(PHX_VIEW_REF) === view.id) {
        const existing = findExistingComponent(parseInt(cid, 10));
        if (
          existing &&
          !containerEl.contains(existing) &&
          !isAlreadyFading(existing)
        )
          return existing;
      }
      return null;
    };

    const notifyAddedEl = (el: Node) => {
      if (restoredNodes.has(el)) return;
      if (!(el instanceof Element)) {
        added.push(el);
        return;
      }
      DOM.deletePrivate(el, "unmounted");

      // phx-portal handling: only teleport once the template is connected to
      // the live document (not while deferred inside a private lock clone).
      if (DOM.isPortalTemplate(el) && el.isConnected) {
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

    const restoreStreamDescendants = (
      el: Element,
      containerEl: Element,
      doMorph: (target: Element, source: Node, withChildren?: boolean) => void,
    ) => {
      const hasStaged = streamRestorables.size > 0;
      let child = el.firstElementChild;
      while (child) {
        const current = child;
        const next = current.nextElementSibling;
        if (hasStaged || current.id || current.hasAttribute(PHX_COMPONENT)) {
          const restored = takeStreamRestorable(current, containerEl);
          if (restored && restored.nodeName === current.nodeName) {
            cancelPendingRemove(restored);
            // A descendant rescued from a row that only existed in a private
            // lock clone was never mounted; notify it like a new element.
            const row = restored.closest(`[${PHX_STREAM_REF}]`);
            const neverMounted =
              containerEl.isConnected &&
              !restored.isConnected &&
              !!row &&
              !!DOM.private(row, "unmounted");
            current.replaceWith(restored);
            if (!neverMounted) restoredNodes.add(restored);
            afterMorph.push(() => doMorph(restored, current, true));
            child = next;
            continue;
          }
        }
        if (current.firstElementChild) {
          restoreStreamDescendants(current, containerEl, doMorph);
        }
        child = next;
      }
    };

    const morph = (
      targetContainer,
      source,
      withChildren = this.withChildren,
      // Only a private lock clone holds the complete list of its streams.
      // Teleported content keeps its rows on the page.
      completeStreams = this.undoRef !== null,
    ) => {
      const morphCallbacks: MorphdomOptions = {
        // normally, we are running with childrenOnly, as the patch HTML for a LV
        // does not include the LV attrs (data-phx-session, etc.)
        // when we are patching a live component, we do want to patch the root element as well;
        // another case is the recursive patch of a stream item that was kept on reset (-> onBeforeNodeAdded)
        childrenOnly:
          targetContainer.getAttribute(PHX_COMPONENT) === null && !withChildren,
        keyedRoot: targetContainer.getAttribute(PHX_COMPONENT) != null,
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
        // skip indexing from children when container is stream (except when
        // unlocking a private lock clone, which contains the full target list)
        skipFromChildren: (from) => {
          return (
            !completeStreams && from.getAttribute(phxUpdate) === PHX_STREAM
          );
        },
        onBeforeElChildrenUpdated: (fromEl, toEl) => {
          // Stream items are reconciled by `applyStream`; skip walking
          // existing stream children when `toEl` has no non-stream children.
          // When unpacking a private lock clone (`completeStreams`), `toEl`
          // is the complete target list (possibly empty after a reset), so
          // morphdom must walk children normally.
          if (
            !completeStreams &&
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

          DOM.maintainPrivateHooks(el, el, phxViewportTop, phxViewportBottom);
          return el;
        },
        onNodeAdded: (el) => {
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
            el.parentElement !== null &&
            el.id &&
            DOM.isPhxUpdate(el.parentElement, phxUpdate, [
              PHX_STREAM,
              "append",
              "prepend",
            ])
          ) {
            // When unlocking a private lock clone (`completeStreams`), stream
            // items that were deleted or evicted while locked are absent from
            // the clone and must be discarded; keep non-stream client nodes.
            if (
              completeStreams &&
              el.parentElement.getAttribute(phxUpdate) === PHX_STREAM &&
              el.hasAttribute(PHX_STREAM_REF)
            ) {
              return !this.maybePendingRemove(el);
            }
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

          if (DOM.isPortalTemplate(el)) {
            // if the portal template itself is removed, remove the teleported element as well;
            // we also perform a check after morphdom is finished to catch parent removals
            const teleportedEl = document.getElementById(
              el.content.firstElementChild?.id || "",
            );
            if (teleportedEl) {
              this.destroyChildViews(teleportedEl);
              teleportedEl.remove();
              morphCallbacks.onNodeDiscarded!(teleportedEl);
              this.view.dropPortalElementId(teleportedEl.id);
              DOM.putPrivate(el, "portalDiscarded", true);
            }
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
            // A skipped update returns before the normal update path below, so
            // it must still perform the lock bookkeeping that keeps private
            // cloned trees in sync.
            this.maybeCloneLockedElement(fromEl, isFocusedFormEl);
            this.copyNestedPrivateLock(fromEl, toEl);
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
          if (
            DOM.isIgnored(fromEl, phxUpdate) ||
            (fromEl.form && fromEl.form.isSameNode(externalFormTriggered))
          ) {
            const isIgnored = DOM.isIgnored(fromEl, phxUpdate);
            if (isIgnored) ignoredContainers.add(fromEl);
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
          // Transfer nested deferred updates before checking the live lock, so
          // a still-locked child doesn't acquire another intermediate clone.
          if (
            !DOM.isPhxChild(toEl) &&
            this.copyNestedPrivateLock(fromEl, toEl)
          ) {
            return false;
          }
          // If the element has PHX_REF_SRC, it is loading or locked and awaiting an ack.
          // If it's locked, we clone the fromEl tree and instruct morphdom to use
          // the cloned tree as the source of the morph for this branch from here on out.
          // We keep a reference to the cloned tree in the element's private data, and
          // on ack (view.undoRefs), we morph the cloned tree with the true fromEl in the DOM to
          // apply any changes that happened while the element was locked.
          fromEl = this.maybeCloneLockedElement(fromEl, isFocusedFormEl);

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
            if (fromEl.isConnected) {
              portalCallbacks.push(() => this.teleport(toEl, morph));
            }
            // for the magicId optimization we need to ensure that the template contents
            // are properly updated as they are used when restoring a cloned tree
            // Note: we can't write fromEl.innerHTML = toEl.innerHTML because in Chrome
            // the HTML parser would drop nested forms, even when it should not.
            // https://issues.chromium.org/issues/490290430
            const content = toEl.content.cloneNode(true) as DocumentFragment;
            if (!fromEl.isConnected) {
              // A portal template waiting in a private lock clone is the only
              // copy of its deferred content. Carry over stream rows, unchanged
              // `data-phx-skip` subtrees, and nested deferred templates, and
              // report any LiveComponents dropped from the old fragment.
              const compSelector = `[${PHX_VIEW_REF}="${view.id}"][${PHX_COMPONENT}]`;
              const collectContentCIDs = (
                frag: DocumentFragment,
                into = new Set<number>(),
              ) => {
                for (const el of DOM.all(frag, compSelector)) {
                  const cid = view.componentID(el);
                  if (cid !== null) into.add(cid);
                }
                for (const tpl of DOM.all(frag, `template[${PHX_PORTAL}]`)) {
                  if (DOM.isPortalTemplate(tpl)) {
                    collectContentCIDs(tpl.content, into);
                  }
                }
                return into;
              };
              const mergeDeferred = (
                oldFrag: DocumentFragment,
                newFrag: DocumentFragment,
              ) => {
                const streams = `[${phxUpdate}="${PHX_STREAM}"][id]`;
                DOM.all(oldFrag, streams, (old) => {
                  const container = newFrag.getElementById(old.id);
                  if (!container) return;
                  const rows = Array.from(old.children).filter((row) =>
                    row.hasAttribute(PHX_STREAM_REF),
                  );
                  if (rows.length > 0) container.prepend(...rows);
                });
                DOM.all(newFrag, `[${PHX_SKIP}]`, (shell) => {
                  const cid = shell.getAttribute(PHX_COMPONENT);
                  const magic = shell.getAttribute(PHX_MAGIC_ID);
                  const selector = cid
                    ? `[${PHX_VIEW_REF}="${view.id}"][${PHX_COMPONENT}="${cid}"]`
                    : magic
                      ? `[${PHX_MAGIC_ID}="${CSS.escape(magic)}"]`
                      : null;
                  const kept = selector && oldFrag.querySelector(selector);
                  if (kept && !kept.hasAttribute(PHX_SKIP)) {
                    shell.replaceWith(kept);
                  }
                });
                DOM.all(oldFrag, `template[${PHX_PORTAL}][id]`, (oldTpl) => {
                  const newTpl = newFrag.getElementById(oldTpl.id);
                  if (
                    DOM.isPortalTemplate(oldTpl) &&
                    newTpl &&
                    DOM.isPortalTemplate(newTpl)
                  ) {
                    mergeDeferred(oldTpl.content, newTpl.content);
                  }
                });
              };
              mergeDeferred(fromEl.content, content);
              const survivingCIDs = collectContentCIDs(content);
              const discardDropped = (frag: DocumentFragment) => {
                for (const el of DOM.all(frag, compSelector)) {
                  const cid = view.componentID(el);
                  if (cid !== null && !survivingCIDs.has(cid)) {
                    this.trackAfterDiscarded(el.cloneNode(false));
                  }
                }
                for (const tpl of DOM.all(frag, `template[${PHX_PORTAL}]`)) {
                  if (DOM.isPortalTemplate(tpl)) discardDropped(tpl.content);
                }
              };
              discardDropped(fromEl.content);
            }
            fromEl.content.replaceChildren(content);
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

      return morphdom(targetContainer, source, morphCallbacks);
    };

    const applyStream = (liveContainer: Element, ops: StreamOp[]) => {
      if (isInsideIgnored(liveContainer)) {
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
          if (!isAlreadyFading(child)) {
            initialIds.push(child.id);
            liveMap.set(child.id, child);
            initialRefById.set(child.id, ref);
          }
          // Only trailing non-stream children (such as an empty-state row after
          // all stream items) anchor appends; a client-inserted element between
          // stream rows must not pull appended rows ahead of later rows.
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

      // 1. Detach deleted or evicted live stream items, deferring destruction
      //    until all streams finish so cross-stream moves can reuse them.
      //    Skip phx-remove commands on detached private-clone rows that never
      //    mounted on the live page.
      for (const [id, child] of liveMap) {
        if (!finalSet.has(id)) {
          if (liveContainer.isConnected && this.maybePendingRemove(child)) {
            continue;
          }
          child.remove();
          indexStreamRestorable(child);
          deferredStreamDiscards.push(child);
        }
      }
      // Report any incoming stream items evicted before reaching the DOM
      // so newly mounted LiveComponents inside them are destroyed on the server.
      for (const [id, itemEl] of items) {
        if (!finalSet.has(id)) {
          discardUnmountedItem(itemEl);
        }
      }

      // 2. Insert, update and position surviving stream items before trailing
      //    non-stream children. Only newly inserted, transferred, or explicitly
      //    repositioned items (re-entered after delete/reset/limit) are moved,
      //    so untouched siblings, fading phx-remove rows, and client-added nodes
      //    stay in place.
      let anchor: Element | null = nonStreamAnchor;
      let frag: DocumentFragment | null = null;
      let fragAdded: Element[] = [];
      const flushFrag = () => {
        if (!frag) return;
        const firstInserted = frag.firstElementChild;
        liveContainer.insertBefore(frag, anchor);
        if (liveContainer.isConnected) {
          for (let j = fragAdded.length - 1; j >= 0; j--) {
            notifyAddedTree(fragAdded[j]);
          }
        } else {
          for (let j = fragAdded.length - 1; j >= 0; j--) {
            DOM.putPrivate(fragAdded[j], "unmounted", true);
          }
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
        let notifyRestoredMount = false;

        if (existing) {
          if (touched.has(id) && itemEl) {
            const ref = refById.get(id);
            if (ref) {
              this.setStreamRef(existing, ref);
              this.setStreamRef(itemEl, ref);
            }
            // If the server changed the row's HTML tag (e.g. <li> -> <div>),
            // morphdom replaces `existing` in the DOM and returns the new
            // element. Track the returned node so we don't re-insert the old
            // discarded element alongside it.
            const morphed = morph(existing, itemEl, true) as Element;
            if (morphed) node = morphed;
          }
        } else if (itemEl) {
          const ref = refById.get(id);
          if (ref) this.setStreamRef(itemEl, ref);
          const restorable = takeStreamRestorable(itemEl, liveContainer);
          if (restorable && restorable.nodeName === itemEl.nodeName) {
            cancelPendingRemove(restorable);
            if (ref) this.setStreamRef(restorable, ref);
            if (
              liveContainer.isConnected &&
              DOM.private(restorable, "unmounted")
            ) {
              notifyRestoredMount = true;
            }
            afterMorph.push(() => morph(restorable, itemEl, true));
            node = restorable;
          } else {
            DOM.maintainPrivateHooks(
              itemEl,
              itemEl,
              phxViewportTop,
              phxViewportBottom,
            );
            restoreStreamDescendants(itemEl, liveContainer, morph);
            // If an existing row with the same identity still sits in another
            // container (e.g. a filtered row switching lists while changing
            // its tag from <li> to <div>), discard the old element so we don't
            // leave duplicate IDs across the two containers.
            if (restorable && restorable.parentElement) {
              if (
                !restorable.isConnected ||
                !this.maybePendingRemove(restorable)
              ) {
                restorable.remove();
                deferredStreamDiscards.push(restorable);
              }
            }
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
            const shouldMove =
              !existing ||
              repositioned.has(id) ||
              node.parentElement !== liveContainer;
            if (shouldMove) {
              // Skip any fading siblings (from this diff or an earlier one)
              // when checking whether `node` is already right before `anchor`,
              // so reset/reposition does not shift surviving rows behind them.
              let next = node.nextElementSibling;
              while (next && DOM.private(next, "pendingRemove")) {
                next = next.nextElementSibling;
              }
              if (node.parentElement !== liveContainer || next !== anchor) {
                this.moveOrInsertBefore(liveContainer, node, anchor);
              }
            }
            if (notifyRestoredMount) {
              notifyAddedTree(node);
            }
            anchor = node;
          }
        }
      }
      flushFrag();
    };

    this.trackBeforeUpdated(container, container);

    liveSocket.time("morphdom", () => {
      // On join, remove dead-rendered stream items so connected mount limits
      // apply cleanly, while staging reinserted items for DOM reuse.
      if (isJoinPatch) {
        const nonStreamIds = new Set<string>();
        if (toRoot instanceof Element) {
          DOM.all(toRoot, `[${phxUpdate}="${PHX_STREAM}"]`, (s) => {
            for (let c = s.firstElementChild; c; c = c.nextElementSibling) {
              if (c.id) nonStreamIds.add(c.id);
            }
          });
        }
        DOM.all(this.container, `[${phxUpdate}=${PHX_STREAM}]`)
          .filter((el) => this.view.ownsElement(el))
          .forEach((el) => {
            Array.from(el.children).forEach((child) => {
              if (child.id && nonStreamIds.has(child.id)) return;
              if (child.id && this.streamInserts[child.id]) {
                child.remove();
                indexStreamRestorable(child);
                deferredStreamDiscards.push(child);
              } else if (!this.maybePendingRemove(child)) {
                child.remove();
                this.onNodeDiscarded(child);
              }
            });
          });
      }

      const prevStreamRef =
        this.targetCID !== null
          ? targetContainer.getAttribute(PHX_STREAM_REF)
          : null;
      const morphedRoot = morph(targetContainer, toRoot);
      // If a component-only patch replaced the root element's tag (e.g. <p> ->
      // <article>) while the component is itself a direct stream child, transfer
      // its stream membership so subsequent deletes/resets/limits still find it.
      if (
        prevStreamRef !== null &&
        morphedRoot instanceof Element &&
        morphedRoot !== targetContainer
      ) {
        this.setStreamRef(morphedRoot, prevStreamRef);
      }

      // Drain portals, incoming stream ops, and deferred post-restore morphs
      // in a small fixed-point loop so nested streams and portals inside stream
      // items settle together.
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
        for (const [containerId, ops] of Array.from(incomingStreams)) {
          const liveContainer = this.findLiveElement(
            containerId,
            targetContainer,
            true,
          );
          if (!liveContainer) continue;
          incomingStreams.delete(containerId);
          applyStream(liveContainer, ops);
          progressed = true;
        }
        if (afterMorph.length > 0) {
          const pendingAfter = afterMorph.splice(0);
          pendingAfter.forEach((fn) => fn());
          progressed = true;
        }
      }

      // Report LiveComponents inside any unconsumed nested stream items (e.g.
      // when an outer stream row containing a nested stream was evicted before
      // reaching the DOM).
      incomingStreams.forEach((ops) => {
        ops.forEach((op) => {
          op.items.forEach((itemEl) => discardUnmountedItem(itemEl));
        });
      });

      for (const el of deferredStreamDiscards) {
        if (!el.isConnected) {
          this.destroyChildViews(el);
          this.trackAfterDiscarded(el);
          this.discardDeferredPortalContent(el);
        }
      }

      // check for any teleported elements that are not in the view any more
      // and remove them (loop so nested portals inside a removed portal are
      // swept too).
      this.sweepUnusedPortals((el) => this.onNodeDiscarded(el));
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

  private destroyChildViews(el: Element) {
    if (DOM.isPhxChild(el) || DOM.isPhxSticky(el)) {
      this.liveSocket.destroyViewByEl(el);
    }
    if (el.firstElementChild) {
      DOM.all(el, `${PHX_VIEW_SELECTOR}, [${PHX_STICKY}]`, (child) => {
        if (DOM.isPhxChild(child) || DOM.isPhxSticky(child)) {
          this.liveSocket.destroyViewByEl(child);
        }
      });
    }
  }

  private sweepUnusedPortals(onRemoved: (el: Element) => void) {
    let removed = true;
    while (removed) {
      removed = false;
      for (const id of Array.from(this.view.portalElementIds)) {
        const el = document.getElementById(id);
        if (!el) continue;
        const srcId = el.getAttribute(PHX_TELEPORTED_SRC);
        if (srcId && !document.getElementById(srcId)) {
          this.destroyChildViews(el);
          el.remove();
          this.view.dropPortalElementId(id);
          onRemoved(el);
          removed = true;
        }
      }
    }
  }

  private discardDeferredPortalContent(root: Element) {
    const inspect = (tpl: Element) => {
      if (!DOM.isPortalTemplate(tpl) || DOM.private(tpl, "portalDiscarded")) {
        return;
      }
      const content = tpl.content.firstElementChild;
      if (!content) return;
      // If the portal already teleported to the live document, its teleported
      // copy owns cleanup via direct teardown or `sweepUnusedPortals`.
      if (content.id && document.getElementById(content.id)) return;
      this.trackAfterDiscarded(content);
      this.discardDeferredPortalContent(content);
    };
    inspect(root);
    if (root.firstElementChild) {
      DOM.all(root, `template[${PHX_PORTAL}]`, inspect);
    }
  }

  private onNodeDiscarded(el) {
    // nested view handling
    if (DOM.isPhxChild(el) || DOM.isPhxSticky(el)) {
      this.liveSocket.destroyViewByEl(el);
    }
    this.trackAfterDiscarded(el);
    if (el instanceof Element) {
      this.discardDeferredPortalContent(el);
    }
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

  private setStreamRef(el, ref) {
    DOM.putSticky(el, PHX_STREAM_REF, (el) =>
      el.setAttribute(PHX_STREAM_REF, ref),
    );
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

  private findLiveElement(
    id: string,
    root: Element,
    searchDeferredClones = false,
  ): Element | null {
    const selector = `#${CSS.escape(id)}`;
    const findInRoot = (
      el: Element | DocumentFragment,
      includePortals = false,
    ): Element | null => {
      if (el instanceof Element && el.id === id) return el;
      const direct = el.querySelector(selector);
      if (direct) return direct;
      if (includePortals) {
        for (const tpl of DOM.all(el, `template[${PHX_PORTAL}]`)) {
          if (DOM.isPortalTemplate(tpl)) {
            const inPortal = findInRoot(tpl.content, true);
            if (inPortal) return inPortal;
          }
        }
      }
      return null;
    };
    const isActiveLock = (lock: Element): boolean =>
      !!DOM.private(lock, PHX_REF_LOCK) &&
      (this.undoRef === null ||
        !new ElementRef(lock).isLockUndoneBy(this.undoRef));
    // On `main`, locked elements defer updates into a private clone stored on
    // the outermost locked ancestor. Route stream ops targeting a container
    // inside a locked ancestor into that clone so they don't bypass the lock.
    const descendLocks = (
      start: Element,
      checkOwnership: boolean,
    ): Element | null => {
      let target: Element = start;
      while (true) {
        let outermostLock: Element | null = null;
        for (
          let lock = target.closest(`[${PHX_REF_LOCK}]`);
          lock;
          lock = lock.parentElement?.closest(`[${PHX_REF_LOCK}]`) || null
        ) {
          if (
            checkOwnership &&
            target === start &&
            !this.view.ownsElement(lock)
          )
            break;
          if (isActiveLock(lock)) {
            outermostLock = lock;
          }
        }
        if (!outermostLock) break;
        const clone: Element = DOM.private(outermostLock, PHX_REF_LOCK);
        const inClone = findInRoot(clone, searchDeferredClones);
        if (!inClone) return null;
        target = inClone;
      }
      return target;
    };
    const searchClones = (
      scope: Element,
      checkOwnership: boolean,
    ): Element | null => {
      const locks = (scope.hasAttribute(PHX_REF_LOCK) ? [scope] : []).concat(
        DOM.all(scope, `[${PHX_REF_LOCK}]`),
      );
      for (const lock of locks) {
        if (
          (checkOwnership && !this.view.ownsElement(lock)) ||
          !isActiveLock(lock)
        )
          continue;
        const clone: Element = DOM.private(lock, PHX_REF_LOCK);
        const inClone = findInRoot(clone, true);
        if (inClone) return descendLocks(inClone, false);
        const nested = searchClones(clone, false);
        if (nested) return nested;
      }
      return null;
    };

    if (!root.isConnected) {
      const inRoot = findInRoot(root, searchDeferredClones);
      return inRoot ? descendLocks(inRoot, false) : null;
    }
    const byId = document.getElementById(id);
    if (byId && this.view.ownsElement(byId)) {
      return descendLocks(byId, true);
    }
    // Only scan deferred private lock clones for stream containers or explicit
    // cross-stream transfers/skips, not for every fresh row insert.
    return searchDeferredClones ? searchClones(root, true) : null;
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

  private transitionPendingRemoves() {
    const { pendingRemoves, liveSocket } = this;
    if (pendingRemoves.length > 0) {
      // Mark rows as actively fading and reset change-tracking for components
      // inside them: because already-fading elements are not reused, a
      // re-insert before the fade ends must render full HTML rather than a
      // `data-phx-skip` shell.
      pendingRemoves.forEach((el) => DOM.putPrivate(el, "fading", true));
      this.view.resetComponentRenders(pendingRemoves);
      liveSocket.transitionRemoves(pendingRemoves, this.view, () => {
        // A row reused by a later diff while fading out has its `"pendingRemove"`
        // marker cleared; skip it so the finished transition does not delete
        // the live moved element.
        const stillRemoving = pendingRemoves.filter((el) =>
          DOM.private(el, "pendingRemove"),
        );
        stillRemoving.forEach((el) => {
          DOM.deletePrivate(el, "fading");
          this.destroyChildViews(el);
          el.remove();
        });
        if (stillRemoving.length > 0) {
          this.sweepUnusedPortals((el) => stillRemoving.push(el));
          this.trackAfterTransitionsDiscarded(stillRemoving);
        }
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

  private componentPatchTarget(
    target: Element,
    boundary: Element | null = null,
  ): Element | null {
    let outermostLock: Element | null = null;
    for (
      let lock = target.parentElement?.closest(`[${PHX_REF_LOCK}]`);
      lock && lock !== boundary;
      lock = lock.parentElement?.closest(`[${PHX_REF_LOCK}]`)
    ) {
      // Locks owned by a parent LiveView must not capture this view's patches:
      // ancestor unlocks don't morph nested LiveViews (#4444).
      if (boundary === null && !this.view.ownsElement(lock)) break;
      outermostLock = lock;
    }
    if (!outermostLock) return target;

    // Start at the outermost lock, then descend through the corresponding
    // clones. The nearest live lock may have no clone because its deferred
    // updates live inside an ancestor's clone instead. Create missing clones
    // too, so component-only diffs can't bypass a lock before a full patch.
    const clone = this.maybeCloneLockedElement(outermostLock, false);
    const component = DOM.findComponent(this.view.id, this.targetCID!, clone);
    return component ? this.componentPatchTarget(component, clone) : null;
  }

  private maybeCloneLockedElement(fromEl, isFocusedFormEl) {
    if (!fromEl.hasAttribute(PHX_REF_SRC)) return fromEl;

    const ref = new ElementRef(fromEl);
    // Only perform the clone step while the element remains locked. lockRef and
    // undoRef can be 0 for the first event, so compare against null explicitly.
    if (
      !fromEl.hasAttribute(PHX_REF_LOCK) ||
      (this.undoRef !== null && ref.isLockUndoneBy(this.undoRef))
    ) {
      return fromEl;
    }

    DOM.applyStickyOperations(fromEl);
    const clone = fromEl.hasAttribute(PHX_REF_LOCK)
      ? DOM.private(fromEl, PHX_REF_LOCK) || fromEl.cloneNode(true)
      : null;
    if (!clone) return fromEl;

    DOM.putPrivate(fromEl, PHX_REF_LOCK, clone);
    return isFocusedFormEl ? fromEl : clone;
  }

  private copyNestedPrivateLock(fromEl, toEl) {
    // During unlock morphs, toEl may contain a nested element with its own
    // private clone. Transfer it, but don't morph the intermediate snapshot:
    // stale attributes (such as phx-patch-focused) could overwrite client state
    // before undoElRef applies the nested clone. If its lock is still pending,
    // the live subtree must remain unchanged until its own ack instead.
    // undoRef can be 0, so presence is checked against null.
    if (this.undoRef === null || !DOM.private(toEl, PHX_REF_LOCK)) return false;

    DOM.putPrivate(fromEl, PHX_REF_LOCK, DOM.private(toEl, PHX_REF_LOCK));
    // The child may already have been unlocked in the live DOM while its
    // ancestor remained locked. Restore only the clone's lock bookkeeping so
    // undoElRef still visits it and reconciles its deferred subtree.
    if (!fromEl.hasAttribute(PHX_REF_LOCK)) {
      fromEl.setAttribute(PHX_REF_LOCK, toEl.getAttribute(PHX_REF_LOCK));
      fromEl.setAttribute(PHX_REF_SRC, toEl.getAttribute(PHX_REF_SRC));
    }
    return true;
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
    // element. Teleported content never uses complete-list stream replay.
    morph(portalTarget, toTeleport.cloneNode(true), true, false);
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
