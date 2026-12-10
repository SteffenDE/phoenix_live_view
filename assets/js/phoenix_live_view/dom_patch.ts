import {
  PHX_COMPONENT,
  PHX_PRUNE,
  PHX_ROOT_ID,
  PHX_SESSION,
  PHX_SKIP,
  PHX_MAGIC_ID,
  PHX_STATIC,
  PHX_TRIGGER_ACTION,
  PHX_UPDATE,
  PHX_PATCH_FOCUSED,
  PHX_REF_LOCK,
  PHX_STREAM,
  PHX_STREAM_REF,
  PHX_VIEWPORT_TOP,
  PHX_VIEWPORT_BOTTOM,
  PHX_PORTAL,
  PHX_TELEPORTED_REF,
  PHX_TELEPORTED_SRC,
  PHX_RUNTIME_HOOK,
  PHX_VIEW_REF,
  PHX_PENDING_ATTRS,
  PHX_EVENT_CLASSES,
} from "./constants";

import { detectDuplicateIds, detectInvalidStreamInserts } from "./utils";
import ElementRef from "./element_ref";
import DOM from "./dom";
import DOMPostMorphRestorer from "./dom_post_morph_restorer";
import morphdom, { MorphOptions } from "./morph";
import View from "./view";
import LiveSocket from "./live_socket";

type Stream = Set<any>;
// A locked element keeps its content until the ack. Patches change a copy of it, the clone,
// and the ack morphs the clone into the element. Only the outermost locked element on the
// page has a clone.
//
// A clone contains copies and new elements, but never an element of the page. If the server
// moves an element into a clone, the element is parked: a copy takes its place, and the
// element leaves the page until the ack or until it leaves the lock again. Elements are only
// patched while they are on the page, so hooks never see an element that is not connected.
const clones = new WeakSet<Node>();
// elements of the page and parked elements, by their copy, and the other way around
const originals = new WeakMap<Element, Element>();
const copies = new WeakMap<Element, Element>();
// copies that a patch updated, see onBeforeElUpdated
const patchedCopies = new WeakSet<Element>();
// new elements that the server added to a clone
const newInClone = new WeakSet<Element>();

const inClone = (el: Node) => clones.has(el.getRootNode());
const isCopy = (el: Element) => originals.has(el) && inClone(el);
const isParked = (el: Element) => !el.isConnected && !inClone(el);

// The element that a copy stands for, if it is the latest copy of it.
const originalOf = (copy: Element): Element | null => {
  const original = originals.get(copy);
  return original && copies.get(original) === copy ? original : null;
};

// Whether the element is inside the locked element that has the clone.
const inLockWithClone = (el: Element, clone: Node): boolean => {
  for (
    let lock = el.closest(`[${PHX_REF_LOCK}]`);
    lock;
    lock = lock.parentElement?.closest(`[${PHX_REF_LOCK}]`)
  ) {
    if (DOM.private(lock, PHX_REF_LOCK) === clone) return true;
  }
  return false;
};

const parkedOriginal = (copy: Element): Element | null => {
  const original = originalOf(copy);
  return original && isParked(original) ? original : null;
};

// Copies the element. A locked element inside has its own clone if it was locked first; that
// clone has its updates, so it takes the place of its copy.
const copyTree = (el: Element): Element => {
  const own = DOM.private(el, PHX_REF_LOCK);
  if (own) {
    DOM.deletePrivate(el, PHX_REF_LOCK);
    clones.delete(own);
    return own;
  }
  const copy = el.cloneNode(true) as Element;
  const walk = (original: Element, elCopy: Element) => {
    originals.set(elCopy, original);
    copies.set(original, elCopy);
    for (let i = 0; i < original.children.length; i++) {
      walk(original.children[i], elCopy.children[i]);
    }
  };
  walk(el, copy);
  DOM.all(el, `[${PHX_REF_LOCK}]`, (inner) => {
    const innerClone = DOM.private(inner, PHX_REF_LOCK);
    if (!innerClone) return;
    DOM.deletePrivate(inner, PHX_REF_LOCK);
    clones.delete(innerClone);
    copies.get(inner)?.replaceWith(innerClone);
    [innerClone, ...DOM.all(innerClone, "*")].forEach((innerCopy) => {
      const original = originals.get(innerCopy);
      if (original) copies.set(original, innerCopy);
    });
  });
  return copy;
};

const clonesIn = (root: Element): Element[] =>
  DOM.all(root, `[${PHX_REF_LOCK}]`)
    .map((lock) => DOM.private(lock, PHX_REF_LOCK))
    .filter(Boolean);

/** The page and the clones of the view, where components can be. */
export const componentRoots = (view: View): Array<Document | Element> => [
  document,
  ...clonesIn(view.el),
];

/** The component on the page, or in a clone if it is only there. */
export const findComponent = (view: View, cid: number): Element | null => {
  for (const root of componentRoots(view)) {
    const el =
      root instanceof Element &&
      root.getAttribute(PHX_COMPONENT) === String(cid) &&
      root.getAttribute(PHX_VIEW_REF) === view.id
        ? root
        : DOM.findComponent(view.id, cid, root);
    // a frozen component that moved into another lock is updated there
    const copy = el && copies.get(el);
    if (copy && inClone(copy)) return copy;
    if (el) return el;
  }
  return null;
};

/**
 * Moves the clone of a locked element whose lock ends into the clone of a locked ancestor.
 * The ancestor shows the element unchanged until its own ack. Returns false if no ancestor is
 * locked.
 */
export const deferToLockedAncestor = (
  view: View,
  el: Element,
  ref: number,
): boolean => {
  let ancestor: Element | null = null;
  for (
    let lock = el.parentElement?.closest(`[${PHX_REF_LOCK}]`);
    lock;
    lock = lock.parentElement?.closest(`[${PHX_REF_LOCK}]`)
  ) {
    if (view.ownsElement(lock) && !new ElementRef(lock).isLockUndoneBy(ref)) {
      ancestor = lock;
    }
  }
  if (!ancestor) return false;
  if (!DOM.private(ancestor, PHX_REF_LOCK)) {
    DOM.applyStickyOperations(ancestor);
    const clone = copyTree(ancestor);
    clones.add(clone);
    DOM.putPrivate(ancestor, PHX_REF_LOCK, clone);
  }
  return true;
};

/** Parked elements whose copies are in clones of locked elements in `root`. */
export const parkedElements = (root: Element): Element[] => {
  const parked: Element[] = [];
  clonesIn(root).forEach((clone) => {
    [clone, ...DOM.all(clone, "*")].forEach((copy) => {
      const original = parkedOriginal(copy);
      if (original) parked.push(original);
    });
  });
  return parked;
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
  private streamComponentRestore: Record<string, any>;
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
  private copying = 0;
  // new elements from a clone that are shown now
  private revealing = new WeakSet<Element>();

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
    this.streamComponentRestore = {};
    this.targetCID = targetCID;
    this.pendingRemoves = [];
    this.phxRemove = this.liveSocket.binding("remove");
    // If we patch a component, we always pass a string
    this.targetContainer = targetCID
      ? findComponent(this.view, targetCID)!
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
      // An earlier patch removed the component from the clone of a locked element,
      // so the component on the page is only waiting for the ack to be removed.
      if (!componentTarget) {
        this.forgetRender(targetContainer);
        return;
      }
      targetContainer = componentTarget;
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

    // as the portal target itself could be at the end of the DOM,
    // it may not be present while morphing previous parts;
    // therefore we apply all teleports after the morphing is done+
    let portalCallbacks: Array<() => void> = [];

    let externalFormTriggered: Element | null = null;

    const morph = (
      targetContainer,
      source,
      withChildren = this.withChildren,
    ) => {
      const morphCallbacks: MorphOptions = {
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
        resolveKeyedNode: (key, toEl, parent, indexed) =>
          this.resolveKeyedNode(key, toEl, parent as Element, indexed, morph),
        // skip indexing from children when container is stream
        skipFromChildren: (from) => {
          return (
            !this.isCopying() && from.getAttribute(phxUpdate) === PHX_STREAM
          );
        },
        // tell morphdom how to add a child
        addChild: (parent: Element, child: Element) => {
          const { ref, streamAt } = this.getStreamInsert(child);
          if (ref === undefined) {
            return parent.appendChild(child);
          }

          this.setStreamRef(child, ref);

          // streaming
          if (streamAt === 0) {
            parent.insertAdjacentElement("afterbegin", child);
          } else if (streamAt === -1) {
            const lastChild = parent.lastElementChild;
            if (lastChild && !lastChild.hasAttribute(PHX_STREAM_REF)) {
              const nonStreamChild = parent.querySelector(
                `:scope > :not([${PHX_STREAM_REF}])`,
              );
              parent.insertBefore(child, nonStreamChild);
            } else {
              parent.appendChild(child);
            }
          } else if (streamAt > 0) {
            const sibling = parent.children[streamAt] ?? null;
            parent.insertBefore(child, sibling);
          }
        },
        onBeforeNodeAdded: (el) => {
          if (!(el instanceof Element)) {
            return el;
          }

          // don't add update_only nodes if they did not already exist
          if (
            this.getStreamInsert(el)?.updateOnly &&
            !this.streamComponentRestore[el.id]
          ) {
            return false;
          }

          DOM.maintainPrivateHooks(el, el, phxViewportTop, phxViewportBottom);

          let morphedEl = el;
          // this is a stream item that was kept on reset, recursively morph it
          if (this.streamComponentRestore[el.id]) {
            morphedEl = this.streamComponentRestore[el.id];
            delete this.streamComponentRestore[el.id];
            morph(morphedEl, el, true);
          }

          return morphedEl;
        },
        onNodeAdded: (el) => {
          if (!(el instanceof Element)) {
            added.push(el);
            return;
          }

          if (inClone(el)) {
            newInClone.add(el);
          } else {
            newInClone.delete(el);
            originals.delete(el);
          }

          this.maybeReOrderStream(el, true);

          // phx-portal handling; a portal in a clone is teleported at the ack
          if (DOM.isPortalTemplate(el) && !inClone(el)) {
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
            el = this.handleRuntimeHook(el as HTMLScriptElement, source);
          }

          added.push(el);
        },
        onNodeDiscarded: (el) => this.onNodeDiscarded(el),
        onBeforeNodeDiscarded: (el) => {
          // Non-element nodes can always be discarded
          if (!(el instanceof Element)) {
            return true;
          }
          // it moved into another lock: it is parked until that ack
          const copy = copies.get(el);
          if (
            copy &&
            inClone(copy) &&
            !inClone(el) &&
            !inLockWithClone(el, copy.getRootNode())
          ) {
            el.remove();
            return false;
          }

          if (el.getAttribute(PHX_PRUNE) !== null) {
            return true;
          }
          if (
            !this.isCopying() &&
            el.parentElement !== null &&
            el.id &&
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
              teleportedEl.remove();
              morphCallbacks.onNodeDiscarded!(teleportedEl);
              this.view.dropPortalElementId(teleportedEl.id);
            }
          }

          return true;
        },
        onElUpdated: (el) => {
          if (DOM.isNowTriggerFormExternal(el, phxTriggerExternal)) {
            externalFormTriggered = el;
          }
          updates.push(el);
          this.maybeReOrderStream(el, false);
        },
        onBeforeElUpdated: (fromEl, toEl) => {
          if (
            inClone(fromEl) &&
            !originals.has(fromEl) &&
            !newInClone.has(fromEl)
          ) {
            // morphdom moved an element of the page into a clone: it is parked
            const copy = copyTree(fromEl);
            fromEl.replaceWith(copy);
            fromEl = copy;
          }
          if (this.revealing.has(fromEl)) {
            this.revealing.delete(fromEl);
            this.reveal(fromEl, morphCallbacks, added);
          }
          if (this.isCopying()) {
            // a copy has the refs from when it was made, the element has the current ones
            PHX_PENDING_ATTRS.forEach(
              (attr) => fromEl.hasAttribute(attr) || toEl.removeAttribute(attr),
            );
            PHX_EVENT_CLASSES.forEach(
              (name) =>
                fromEl.classList.contains(name) || toEl.classList.remove(name),
            );
          }
          // the server didn't send the input while it was locked, so it keeps what was typed
          if (
            this.undoRef !== null &&
            originals.has(toEl) &&
            !patchedCopies.has(toEl) &&
            DOM.isEditableInput(fromEl)
          ) {
            return false;
          }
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
            // if this is a live component used in a stream, we may need to reorder it
            this.maybeReOrderStream(fromEl);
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
          // a locked element is patched in its clone, see the comment on clones
          fromEl = this.maybeCloneLockedElement(fromEl);
          if (inClone(fromEl)) patchedCopies.add(fromEl);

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
            if (!inClone(fromEl)) {
              portalCallbacks.push(() => this.teleport(toEl, morph));
            }
            // for the magicId optimization we need to ensure that the template contents
            // are properly updated as they are used when restoring a cloned tree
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
            if (
              !this.isCopying() &&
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
            this.trackBeforeUpdated(fromEl, toEl);
            return fromEl;
          }
        },
      };

      morphdom(targetContainer, source, morphCallbacks);
    };

    this.trackBeforeUpdated(container, container);

    liveSocket.time("morphdom", () => {
      this.streams.forEach(([ref, inserts, deleteIds, reset]) => {
        inserts.forEach(([key, streamAt, limit, updateOnly]) => {
          this.streamInserts[key] = { ref, streamAt, limit, reset, updateOnly };
        });
        if (reset !== undefined) {
          this.streamItems(`[${PHX_STREAM_REF}="${CSS.escape(ref)}"]`).forEach(
            (child) => this.removeStreamChildElement(child),
          );
        }
        deleteIds.forEach((id) => {
          const [child] = this.streamItems(`[id="${CSS.escape(id)}"]`);
          if (child) {
            this.removeStreamChildElement(child);
          }
        });
      });

      // clear stream items from the dead render if they are not inserted again
      if (isJoinPatch) {
        DOM.all(this.container, `[${phxUpdate}=${PHX_STREAM}]`)
          // it is important to filter the element before removing them, as
          // it may happen that streams are nested and the owner check fails if
          // a parent is removed before a child
          .filter((el) => this.view.ownsElement(el))
          .forEach((el) => {
            Array.from(el.children).forEach((child) => {
              // we already performed the owner check, each child is guaranteed to be owned
              // by the view. To prevent the nested owner check from failing in case of nested
              // streams where the parent is removed before the child, we force the removal
              this.removeStreamChildElement(child, true);
            });
          });
      }

      morph(targetContainer, html);

      // normal patch complete, teleport elements now
      // and handle nested teleportation up to depth 5
      let teleportCount = 0;
      while (portalCallbacks.length > 0 && teleportCount < 5) {
        const copy = portalCallbacks.slice();
        portalCallbacks = [];
        copy.forEach((callback) => callback());
        teleportCount++;
      }

      // check for any teleported elements that are not in the view any more
      // and remove them
      this.view.portalElementIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
          const srcId = el.getAttribute(PHX_TELEPORTED_SRC);
          if (srcId) {
            const source = document.getElementById(srcId);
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

    // the clone is applied; its remaining copies are not copies of anything any more
    if (this.undoRef !== null && html instanceof Node) clones.delete(html);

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

  // The client doesn't have the latest render of the components in the element, so the next
  // render must not skip them, or the components around them.
  private forgetRender(el: Element) {
    const around: Element[] = [];
    for (
      let parent = el.parentElement?.closest(`[${PHX_COMPONENT}]`);
      parent;
      parent = parent.parentElement?.closest(`[${PHX_COMPONENT}]`)
    ) {
      around.push(parent);
    }
    [el, ...around, ...DOM.all(el, `[${PHX_COMPONENT}]`)].forEach(
      (componentEl) => {
        const cid = componentEl.getAttribute(PHX_COMPONENT);
        if (cid) (this.view as any).rendered.resetRender(parseInt(cid));
      },
    );
  }

  private onNodeDiscarded(el) {
    // a copy with updates from the server goes, while its element stays on the page
    if (el instanceof Element && patchedCopies.has(el)) this.forgetRender(el);
    const parked = el instanceof Element && parkedOriginal(el);
    if (parked) {
      copies.delete(parked);
      parked.remove();
      this.onNodeDiscarded(parked);
    }
    // the content of its clone goes too
    const clone = el instanceof Element && DOM.private(el, PHX_REF_LOCK);
    if (clone && clones.has(clone)) {
      clones.delete(clone);
      DOM.deletePrivate(el, PHX_REF_LOCK);
      DOM.all(clone, "*", (copy) => {
        const original = parkedOriginal(copy);
        if (original) {
          copies.delete(original);
          this.onNodeDiscarded(original);
        }
      });
      this.trackAfterDiscarded(clone);
    }
    // nested view handling
    if (DOM.isPhxChild(el) || DOM.isPhxSticky(el)) {
      this.liveSocket.destroyViewByEl(el);
    }
    this.trackAfterDiscarded(el);
  }

  private maybePendingRemove(node) {
    if (node.getAttribute && node.getAttribute(this.phxRemove) !== null) {
      this.pendingRemoves.push(node);
      return true;
    } else {
      return false;
    }
  }

  private removeStreamChildElement(child, force = false) {
    // make sure to only remove elements owned by the current view
    // see https://github.com/phoenixframework/phoenix_live_view/issues/3047
    // and https://github.com/phoenixframework/phoenix_live_view/issues/3681
    if (!force && !inClone(child) && !this.view.ownsElement(child)) {
      return;
    }

    // we need to store the node if it is actually re-added in the same patch
    // we do NOT want to execute phx-remove, we do NOT want to call onNodeDiscarded
    if (this.streamInserts[child.id]) {
      this.streamComponentRestore[child.id] = child;
      child.remove();
    } else {
      // only remove the element now if it has no phx-remove binding
      if (!this.maybePendingRemove(child)) {
        child.remove();
        this.onNodeDiscarded(child);
      }
    }
  }

  // Elements on the page, and in clones instead of the page for locked elements.
  private streamItems(selector: string): Element[] {
    const items = DOM.all(document, selector).filter((el) => {
      const lock = this.outermostLock(el);
      if (lock) this.maybeCloneLockedElement(lock);
      return !lock;
    });
    DOM.all(this.container, `[${PHX_REF_LOCK}]`).forEach((lock) => {
      const clone = DOM.private(lock, PHX_REF_LOCK);
      if (!clone) return;
      if (clone.matches(selector)) items.push(clone);
      items.push(...DOM.all(clone, selector));
    });
    return items;
  }

  // A copy or new element with the ID in a clone, other than `except`.
  private findInClones(id: string, except: Node): Element | null {
    for (const clone of clonesIn(this.container)) {
      const found = [clone, ...DOM.all(clone, `[id="${CSS.escape(id)}"]`)].find(
        (el) => el.id === id && el !== except,
      );
      if (found) return found;
    }
    return null;
  }

  // Locks that this patch releases don't count.
  private outermostLock(el: Element): Element | null {
    let outermost: Element | null = null;
    for (
      let lock: Element | null = el.closest(`[${PHX_REF_LOCK}]`);
      lock && this.view.ownsElement(lock);
      lock = lock.parentElement?.closest(`[${PHX_REF_LOCK}]`) ?? null
    ) {
      if (
        this.undoRef === null ||
        !new ElementRef(lock).isLockUndoneBy(this.undoRef)
      ) {
        outermost = lock;
      }
    }
    return outermost;
  }

  private getStreamInsert(el) {
    const insert = el.id ? this.streamInserts[el.id] : {};
    return insert || {};
  }

  private setStreamRef(el, ref) {
    DOM.putSticky(el, PHX_STREAM_REF, (el) =>
      el.setAttribute(PHX_STREAM_REF, ref),
    );
  }

  private maybeReOrderStream(el: Element, isNew = false) {
    const { ref, streamAt, reset } = this.getStreamInsert(el);
    if (streamAt === undefined) {
      return;
    }

    // we need to set the PHX_STREAM_REF here as well as addChild is invoked only for parents
    this.setStreamRef(el, ref);

    if (!reset && !isNew) {
      // we only reorder if the element is new or it's a stream reset
      return;
    }

    // check if the element has a parent element;
    // it doesn't if we are currently recursively morphing (restoring a saved stream child)
    // because the element is not yet added to the real dom;
    // reordering does not make sense in that case anyway
    if (!el.parentElement) {
      return;
    }

    if (streamAt === 0) {
      this.moveOrInsertBefore(
        el.parentElement,
        el,
        el.parentElement.firstElementChild,
      );
    } else if (streamAt > 0) {
      const children = Array.from(el.parentElement.children);
      const oldIndex = children.indexOf(el);
      if (streamAt >= children.length - 1) {
        this.moveOrInsertBefore(el.parentElement, el, null);
      } else {
        const sibling = children[streamAt];
        if (oldIndex > streamAt) {
          this.moveOrInsertBefore(el.parentElement, el, sibling);
        } else {
          this.moveOrInsertBefore(
            el.parentElement,
            el,
            sibling.nextElementSibling,
          );
        }
      }
    }

    this.maybeLimitStream(el);
  }

  // Reorder a child within its parent. When supported, use the atomic
  // moveBefore (https://developer.mozilla.org/en-US/docs/Web/API/Node/moveBefore)
  // so connected custom elements (and other state-bearing nodes like iframes)
  // are not disconnected and reconnected by the move. Falls back to
  // insertBefore otherwise. Passing `ref === null` moves to the end.
  // See also https://github.com/phoenixframework/phoenix_live_view/issues/4212.
  private moveOrInsertBefore(parent, child, ref) {
    if (typeof parent.moveBefore === "function") {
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

  private maybeLimitStream(el) {
    const { limit } = this.getStreamInsert(el);
    if (limit !== null) {
      const children = Array.from(el.parentElement.children);
      if (limit < 0 && children.length > limit * -1) {
        children
          .slice(0, children.length + limit)
          .forEach((child) => this.removeStreamChildElement(child));
      } else if (limit >= 0 && children.length > limit) {
        children
          .slice(limit)
          .forEach((child) => this.removeStreamChildElement(child));
      }
    }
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

  // The element leaves a lock. With `sync`, it gets the updates of its copy first. Its
  // children that stay in the clone are parked.
  private leaveLock(original: Element, copy: Element, morph, sync: boolean) {
    DOM.all(original, "*", (child) => {
      const childCopy = copies.get(child);
      // a child of a parked element stays in it
      if (
        childCopy &&
        inClone(childCopy) &&
        !copy.contains(childCopy) &&
        original.contains(child)
      ) {
        child.remove();
      }
    });
    copies.delete(original);
    // without sync, morphdom morphs the element from the copy
    if (!sync) return;
    copy.remove();
    this.copying++;
    try {
      morph(original, copy, true);
    } finally {
      this.copying--;
    }
  }

  // The existing element that morphdom moves to the place of `toEl` in `parent`, see the
  // comment on clones. Returns null for a new element.
  private resolveKeyedNode(
    key: string,
    toEl: Node,
    parent: Element,
    indexed: Node | undefined,
    morph,
  ): Node | null {
    // The lookup of morphdom has the elements of the page, also outside of the view, such as
    // in portals, and elements that morphdom took out of the page in this patch. It can also
    // have a copy or new element that this patch took out of a clone.
    const isPageNode = (el: Node | undefined): el is Element =>
      el instanceof Element &&
      !inClone(el) &&
      !originals.has(el) &&
      !newInClone.has(el);
    // keys that are not IDs, such as magic IDs, don't cross the border of a lock
    if (!(toEl instanceof Element) || toEl.id !== key) {
      if (!(indexed instanceof Element)) return null;
      if (inClone(parent)) return isPageNode(indexed) ? null : indexed;
      const frozen = indexed.parentElement
        ? this.outermostLock(indexed.parentElement)
        : null;
      return isPageNode(indexed) && !frozen ? indexed : null;
    }
    const found = isPageNode(indexed)
      ? indexed
      : this.container.querySelector(`[id="${CSS.escape(key)}"]`);
    // morphdom looks up the children of a new element after adding it
    const pageEl = found === toEl ? null : found;
    // a lock around the element freezes its place, its own lock only its content
    const frozenBy = pageEl?.parentElement
      ? this.outermostLock(pageEl.parentElement)
      : null;
    const isShown = pageEl && !frozenBy;
    // the copy or new element in a lock
    const inLock =
      this.findInClones(key, toEl) ??
      (indexed instanceof Element && indexed !== toEl && !isPageNode(indexed)
        ? indexed
        : null);

    if (inClone(parent)) {
      const clone = parent.getRootNode() as Element;
      if (inLock && inLock.getRootNode() === clone) return inLock;
      // a shown element is parked when it arrives in the clone, see onBeforeElUpdated
      if (isShown) return pageEl;
      // a frozen or parked element stays where it is
      if (inLock) return inLock;
      if (!pageEl) return null;
      // a frozen element without a copy: its lock gets a clone, or a new copy
      this.maybeCloneLockedElement(frozenBy!);
      const copy = copies.get(pageEl);
      return copy && inClone(copy) ? copy : copyTree(pageEl);
    }

    // a copy that is shown, such as at the ack, is shown as its element
    const original = this.isCopying() && originalOf(toEl as Element);
    if (original) {
      this.leaveLock(original, toEl as Element, morph, false);
      return original;
    }
    if (isShown) return pageEl;
    // the server moves the element out of a lock
    const lockedEl = inLock && originalOf(inLock);
    if (inLock && lockedEl) {
      this.leaveLock(lockedEl, inLock, morph, true);
      return lockedEl;
    }
    if (inLock && newInClone.has(inLock)) {
      inLock.remove();
      this.revealing.add(inLock);
      return inLock;
    }
    // frozen without a copy, as the server removed it from the lock earlier
    return pageEl;
  }

  // Calls onNodeAdded for a new element from a clone and its new children.
  private reveal(el: Element, morphCallbacks: MorphOptions, added: Node[]) {
    DOM.all(el, "*")
      .filter((child) => newInClone.has(child))
      .forEach((child) => {
        newInClone.delete(child);
        added.push(child);
      });
    newInClone.delete(el);
    morphCallbacks.onNodeAdded!(el);
  }

  // Whether a morph makes the element an exact copy of the source, also with the children
  // of streams. This is the case for the ack, see the comment on clones.
  private isCopying(): boolean {
    return this.undoRef !== null || this.copying > 0;
  }

  // A component in a locked element is patched in the clone. Returns null if an earlier
  // patch removed it from there.
  private componentPatchTarget(target: Element): Element | null {
    if (inClone(target)) return target;
    // Locks owned by a parent LiveView must not capture this view's patches:
    // ancestor unlocks don't morph nested LiveViews (#4444).
    const outermostLock =
      target.parentElement && this.outermostLock(target.parentElement);
    if (!outermostLock) return target;
    const clone = this.maybeCloneLockedElement(outermostLock);
    return DOM.findComponent(this.view.id, this.targetCID!, clone) ?? null;
  }

  private maybeCloneLockedElement(fromEl: Element): Element {
    if (isCopy(fromEl) || !fromEl.hasAttribute(PHX_REF_LOCK)) {
      return fromEl;
    }
    // lockRef and undoRef can be 0 for the first event, so compare against null explicitly
    if (
      this.undoRef !== null &&
      new ElementRef(fromEl).isLockUndoneBy(this.undoRef)
    ) {
      return fromEl;
    }
    DOM.applyStickyOperations(fromEl);
    let clone = DOM.private(fromEl, PHX_REF_LOCK);
    if (!clone) {
      clone = copyTree(fromEl);
      clones.add(clone);
      DOM.putPrivate(fromEl, PHX_REF_LOCK, clone);
    }
    return clone;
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
