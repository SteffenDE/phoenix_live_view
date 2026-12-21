import { Channel } from "phoenix";

import {
  BEFORE_UNLOAD_LOADER_TIMEOUT,
  CHECKABLE_INPUTS,
  COMPONENTS,
  CONSECUTIVE_RELOADS,
  PHX_AUTO_RECOVER,
  PHX_COMPONENT,
  PHX_VIEW_REF,
  PHX_CONNECTED_CLASS,
  PHX_DISABLE_WITH,
  PHX_DISABLE_WITH_RESTORE,
  PHX_DISABLED,
  PHX_LOADING_CLASS,
  PHX_ERROR_CLASS,
  PHX_CLIENT_ERROR_CLASS,
  PHX_SERVER_ERROR_CLASS,
  PHX_HAS_FOCUSED,
  PHX_HAS_SUBMITTED,
  PHX_HOOK,
  PHX_PARENT_ID,
  PHX_PROGRESS,
  PHX_READONLY,
  PHX_REF_LOADING,
  PHX_REF_SRC,
  PHX_REF_LOCK,
  PHX_ROOT_ID,
  PHX_SESSION,
  PHX_STATIC,
  PHX_TRACK_STATIC,
  PHX_TRACK_UPLOADS,
  PHX_UPDATE,
  PHX_UPLOAD_REF,
  PHX_VIEW_SELECTOR,
  PHX_MAIN,
  PHX_MOUNTED,
  PUSH_TIMEOUT,
  PHX_VIEWPORT_TOP,
  PHX_VIEWPORT_BOTTOM,
  MAX_CHILD_JOIN_ATTEMPTS,
  PHX_LV_PID,
  PHX_NO_UNUSED_FIELD,
  PHX_PORTAL,
  PHX_TELEPORTED_REF,
  PHX_TELEPORTED_SRC,
} from "./constants";

import {
  clone,
  closestPhxBinding,
  isEmpty,
  isEqualObj,
  maybe,
  isCid,
  resolveURL,
} from "./utils";
import {
  LiveViewDiagnosticContext,
  LiveViewDiagnosticLevel,
  LiveViewDiagnosticMetadata,
  logError,
} from "./diagnostics";

import Browser from "./browser";
import DOM, { FormInputLike, QueryableNode } from "./dom";
import ElementRef from "./element_ref";
import DOMPatch, { type StreamTransferState } from "./dom_patch";
import ViewClone from "./view_clone";
import ComponentPlaces from "./component_places";
import LiveUploader from "./live_uploader";
import type { BlockedSubmitReason } from "./live_uploader";
import Rendered from "./rendered";
import { ViewHook } from "./view_hook";
import JS from "./js";

import morphdom from "morphdom";
import LiveSocket from "./live_socket";

export const prependFormDataKey = (key, prefix) => {
  const isArray = key.endsWith("[]");
  // Remove the "[]" if it's an array
  let baseKey = isArray ? key.slice(0, -2) : key;
  // Replace last occurrence of key before a closing bracket or the end with key plus suffix
  baseKey = baseKey.replace(/([^\[\]]+)(\]?$)/, `${prefix}$1$2`);
  // Add back the "[]" if it was an array
  if (isArray) {
    baseKey += "[]";
  }
  return baseKey;
};

/** @internal */
export default class View {
  static closestView(el) {
    const liveViewEl = el.closest(PHX_VIEW_SELECTOR);
    return liveViewEl ? DOM.private(liveViewEl, "view") : null;
  }

  liveSocket: LiveSocket;
  id: string;
  el: Element;
  isDead: boolean;
  root: View;
  portalElementIds: Set<string>;
  // a copy of the DOM without locks, only used while something is locked
  clone: ViewClone | null;
  private channel: Channel;
  private rendered: Rendered | null;
  private flash: string | null;
  private parent: View | null;
  private ref: number;
  private lastAckRef: number | null;
  private childJoins: number;
  private loaderTimer: ReturnType<typeof setTimeout> | null;
  private disconnectedTimer: ReturnType<typeof setTimeout> | null;
  private pendingDiffs: { diff: any; events: any; joinCount: number }[];
  private redirect: boolean;
  private href: string | null;
  private joinCount: number;
  private joinAttempts: number;
  private joinPending: boolean;
  private destroyed: boolean;
  private joinCallback: (onDone?: () => void) => void;
  private stopCallback: () => void;
  private pendingJoinOps: any[];
  private viewHooks: Record<string, ViewHook>;
  private formSubmits: any[];
  children: Record<string, Record<string, View>> | null;
  private pendingForms: Set<string>;
  private formsForRecovery: Record<string, HTMLFormElement>;
  private activeUploaders: Set<LiveUploader>;
  // The latest cids_will_destroy message for each component that waits for a reply.
  private destroyReports: Map<number, symbol>;
  // CIDs currently in the cids_will_destroy -> cids_destroyed handshake.
  private destroyingCIDs: Set<number>;
  // CIDs whose DOM elements were removed, but whose references stayed alive
  // inside `phx-update="ignore"`. Their final removal has no DOM discard.
  private ignoredRemovals = new Set<number>();
  // True once any ignored patch in this view skipped a component or portal.
  private skippedComponents = false;

  constructor(
    el: Element,
    liveSocket: LiveSocket,
    parentView: View | null,
    flash: string | null = null,
    liveReferer: string | null = null,
  ) {
    this.rendered = null;
    this.isDead = false;
    this.liveSocket = liveSocket;
    this.flash = flash;
    this.parent = parentView;
    this.root = parentView ? parentView.root : this;
    this.el = el;
    // see https://github.com/phoenixframework/phoenix_live_view/pull/3721
    // check if the element is already bound to a view
    const boundView = DOM.private(this.el, "view");
    if (boundView !== undefined && boundView.isDead !== true) {
      this.logError(
        "view.duplicate-binding",
        `The DOM element for this view has already been bound to a view.

        An element can only ever be associated with a single view!
        Please ensure that you are not trying to initialize multiple LiveSockets on the same page.
        This could happen if you're accidentally trying to render your root layout more than once.
        Ensure that the template set on the LiveView is different than the root layout.
      `,
        { view: boundView },
        { attribution: "app" },
      );
      throw new Error("Cannot bind multiple views to the same DOM element.");
    }
    // bind the view to the element
    DOM.putPrivate(this.el, "view", this);
    this.id = this.el.id;
    // destroyViewByEl requires the root set, so we need to set it early
    // otherwise it could happen that we try to apply a join result for a
    // view whose DOM node was already removed
    // See https://github.com/phoenixframework/phoenix_live_view/issues/4177.
    this.el.setAttribute(PHX_ROOT_ID, this.root.id);
    this.ref = 0;
    this.lastAckRef = null;
    this.childJoins = 0;
    /**
     * @type {ReturnType<typeof setTimeout> | null}
     */
    this.loaderTimer = null;
    /**
     * @type {ReturnType<typeof setTimeout> | null}
     */
    this.disconnectedTimer = null;
    this.pendingDiffs = [];
    this.pendingForms = new Set();
    this.activeUploaders = new Set();
    this.destroyReports = new Map();
    this.destroyingCIDs = new Set();
    this.redirect = false;
    this.href = null;
    this.joinCount = this.parent ? this.parent.joinCount - 1 : 0;
    this.joinAttempts = 0;
    this.joinPending = true;
    this.destroyed = false;
    this.joinCallback = function (onDone) {
      onDone && onDone();
    };
    this.stopCallback = function () {};
    // usually, only the root LiveView stores pending
    // join operations for all children (and itself),
    // but in case of rejoins (joinCount > 1) each child
    // stores its own events instead
    this.pendingJoinOps = [];
    this.viewHooks = {};
    this.formSubmits = [];
    this.children = this.parent ? null : {};
    this.root.children![this.id] = {};
    this.formsForRecovery = {};
    this.channel = this.liveSocket.channel(`lv:${this.id}`, () => {
      const url = this.href && resolveURL(this.href);
      return {
        redirect: this.redirect ? url : undefined,
        url: this.redirect ? undefined : url || undefined,
        params: this.connectParams(liveReferer),
        session: this.getSession(),
        static: this.getStatic(),
        flash: this.flash ?? undefined,
      };
    });
    this.portalElementIds = new Set();
    this.clone = null;
  }

  setHref(href) {
    this.href = href;
  }

  setRedirect(href) {
    this.redirect = true;
    this.href = href;
  }

  isMain() {
    return this.el.hasAttribute(PHX_MAIN);
  }

  connectParams(liveReferer) {
    const params = this.liveSocket.params(this.el);
    const manifest = DOM.all(document, `[${this.binding(PHX_TRACK_STATIC)}]`)
      .map(
        (node) => ("src" in node && node.src) || ("href" in node && node.href),
      )
      .filter((url) => typeof url === "string");

    if (manifest.length > 0) {
      params["_track_static"] = manifest;
    }
    params["_mounts"] = this.joinCount;
    params["_mount_attempts"] = this.joinAttempts;
    params["_live_referer"] = liveReferer ?? undefined;
    this.joinAttempts++;

    return params;
  }

  isConnected() {
    // TODO: canPush is private in phoenix
    return (this.channel as any).canPush();
  }

  getSession(): string {
    return this.el.getAttribute(PHX_SESSION)!;
  }

  getStatic(): string | null {
    const val = this.el.getAttribute(PHX_STATIC);
    return val === "" ? null : val;
  }

  destroy(callback = function () {}) {
    this.clearDestroyReports();
    JS.dropFocus(this);
    this.destroyAllChildren();
    this.destroyPortalElements();
    this.destroyed = true;
    this.activeUploaders.forEach((uploader) => uploader.cancel());
    this.activeUploaders.clear();
    DOM.deletePrivate(this.el, "view");
    delete this.root.children![this.id];
    if (this.parent) {
      delete this.root.children![this.parent.id][this.id];
    }
    this.loaderTimer != null && clearTimeout(this.loaderTimer);
    const onFinished = () => {
      callback();
      for (const id in this.viewHooks) {
        this.destroyHook(this.viewHooks[id]);
      }
    };

    DOM.markPhxChildDestroyed(this.el);

    this.log(
      "destroyed",
      () => ["the child has been removed from the parent"],
      {
        code: "view.child-destroyed",
      },
    );
    this.channel
      .leave()
      .receive("ok", onFinished)
      .receive("error", onFinished)
      .receive("timeout", onFinished);
  }

  setContainerClasses(...classes) {
    this.el.classList.remove(
      PHX_CONNECTED_CLASS,
      PHX_LOADING_CLASS,
      PHX_ERROR_CLASS,
      PHX_CLIENT_ERROR_CLASS,
      PHX_SERVER_ERROR_CLASS,
    );
    this.el.classList.add(...classes);
  }

  showLoader(timeout?: number) {
    this.loaderTimer != null && clearTimeout(this.loaderTimer);
    if (timeout) {
      this.loaderTimer = setTimeout(() => this.showLoader(), timeout);
    } else {
      for (const id in this.viewHooks) {
        this.viewHooks[id].__disconnected();
      }
      this.setContainerClasses(PHX_LOADING_CLASS);
    }
  }

  execAll(binding) {
    DOM.all(this.el, `[${binding}]`, (el) =>
      this.liveSocket.execJS(el, el.getAttribute(binding)!),
    );
  }

  hideLoader() {
    this.loaderTimer != null && clearTimeout(this.loaderTimer);
    this.disconnectedTimer != null && clearTimeout(this.disconnectedTimer);
    this.disconnectedTimer = null;
    this.setContainerClasses(PHX_CONNECTED_CLASS);
    this.execAll(this.binding("connected"));
  }

  triggerReconnected() {
    for (const id in this.viewHooks) {
      this.viewHooks[id].__reconnected();
    }
  }

  log(
    kind: string,
    msgCallback: () => [string, unknown] | [string],
    diagnostic?: {
      code: string;
      level?: LiveViewDiagnosticLevel;
      metadata?: () => LiveViewDiagnosticMetadata;
      context?: LiveViewDiagnosticContext;
    },
  ) {
    this.liveSocket.log(this, kind, msgCallback, diagnostic);
  }

  logError(
    code: string,
    message: string,
    metadata: Record<string, unknown>,
    context: LiveViewDiagnosticContext = { attribution: "unknown" },
  ) {
    logError(code, message, metadata, {
      viewId: this.id ?? this.el.id,
      ...context,
    });
  }

  transition(time, onStart, onDone = function () {}) {
    this.liveSocket.transition(time, onStart, onDone);
  }

  // calls the callback with the view and target element for the given phxTarget
  // targets can be:
  //  * an element itself, then it is simply passed to liveSocket.owner;
  //  * a CID (Component ID), then we first search the component's element in the DOM
  //  * a selector, then we search the selector in the DOM and call the callback
  //    for each element found with the corresponding owner view
  withinTargets(phxTarget, callback, dom: QueryableNode = document) {
    // in the form recovery case we search in a template fragment instead of
    // the real dom, therefore we optionally pass dom and viewEl

    if (phxTarget instanceof HTMLElement || phxTarget instanceof SVGElement) {
      return this.liveSocket.owner(phxTarget, (view) =>
        callback(view, phxTarget),
      );
    }

    if (isCid(phxTarget)) {
      const target = DOM.findComponent(this.id, phxTarget, dom);
      if (!target) {
        this.logError(
          "event.missing-component-target",
          `no component found matching phx-target of ${phxTarget}`,
          { target: phxTarget },
        );
      } else {
        callback(
          this,
          typeof phxTarget === "number" ? phxTarget : parseInt(phxTarget),
        );
      }
    } else {
      const targets = Array.from(dom.querySelectorAll(phxTarget));
      if (targets.length === 0) {
        this.logError(
          "event.missing-selector-target",
          `nothing found matching the phx-target selector "${phxTarget}"`,
          { target: phxTarget },
          { attribution: "app" },
        );
      }
      targets.forEach((target) =>
        this.liveSocket.owner(target, (view) => callback(view, target)),
      );
    }
  }

  applyDiff(type: "mount" | "update", rawDiff, callback) {
    const clonedDiff = clone(rawDiff);
    this.log(type, () => ["received diff", clonedDiff], {
      code: `view.diff-${type}`,
      metadata: () => ({ diff: clonedDiff }),
    });
    const { diff, reply, events, title } = Rendered.extract(rawDiff);

    // Events are either [event, payload] or [event, payload, true]
    // where the optional third element (true) indicates that the event should
    // be dispatched before the DOM patch. This is useful in combination with
    // the onDocumentPatch dom callback.
    const ev = events.reduce(
      (acc, args) => {
        if (args.length === 3 && args[2] == true) {
          acc.pre.push(args.slice(0, -1));
        } else {
          acc.post.push(args);
        }
        return acc;
      },
      { pre: [], post: [] },
    );

    this.liveSocket.dispatchEvents(ev.pre);

    const update = () => {
      callback({ diff, reply, events: ev.post });
      if (typeof title === "string" || (type == "mount" && this.isMain())) {
        window.requestAnimationFrame(() => DOM.putTitle(title));
      }
    };

    if ("onDocumentPatch" in this.liveSocket.domCallbacks) {
      this.liveSocket.triggerDOM("onDocumentPatch", [update]);
    } else {
      update();
    }
  }

  onJoin(resp) {
    const { rendered, container, liveview_version, pid } = resp;
    if (container) {
      const [tag, attrs] = container;
      this.el = DOM.replaceRootContainer(this.el, tag, attrs);
      DOM.putPrivate(this.el, "view", this);
    }
    this.childJoins = 0;
    this.joinPending = true;
    this.flash = null;
    if (this.root === this) {
      this.formsForRecovery = this.getFormsForRecovery();
    }
    if (this.isMain()) {
      if (window.history.state === null) {
        // set initial history entry if this is the first page load (no history)
        Browser.pushState("replace", {
          type: "patch",
          id: this.id,
          position: this.liveSocket.currentHistoryPosition,
        });
      } else {
        // A reload preserves history state, but gives the main view a new id.
        Browser.updateCurrentState((state) => ({ ...state, id: this.id }));
      }
    }

    if (liveview_version !== this.liveSocket.version()) {
      console.warn(
        `LiveView asset version mismatch. JavaScript version ${this.liveSocket.version()} vs. server ${liveview_version}. To avoid issues, please ensure that your assets use the same version as the server.`,
      );
    }

    // The pid is only sent if
    //
    //    config :phoenix_live_view, :debug_attributes
    //
    // if set to true. It is to help debugging in development.
    if (pid) {
      this.el.setAttribute(PHX_LV_PID, pid);
    }

    Browser.dropLocal(
      this.liveSocket.localStorage,
      window.location.pathname,
      CONSECUTIVE_RELOADS,
    );
    this.applyDiff("mount", rendered, ({ diff, events }) => {
      this.rendered = new Rendered(
        this.id,
        diff,
        () => this.liveSocket.RenderingBuffer,
      );
      const [html, streams] = this.renderContainer(null, "join");
      this.dropPendingRefs();
      this.joinCount++;
      this.joinAttempts = 0;

      this.maybeRecoverForms(html, () => {
        this.onJoinComplete(resp, html, streams, events);
      });
    });
  }

  dropPendingRefs() {
    this.clearDestroyReports();
    const parked = Array.from(this.clone?.parked.values() || []);
    this.clone = null;
    this.destroyElements(parked, false);
    DOM.all(document, `[${PHX_REF_SRC}="${this.refSrc()}"]`, (el) => {
      el.removeAttribute(PHX_REF_LOADING);
      el.removeAttribute(PHX_REF_SRC);
      el.removeAttribute(PHX_REF_LOCK);
    });
  }

  onJoinComplete({ live_patch }, html, streams, events) {
    // In order to provide a better experience, we want to join
    // all LiveViews first and only then apply their patches.
    if (this.joinCount > 1 || (this.parent && !this.parent.isJoinPending())) {
      return this.applyJoinPatch(live_patch, html, streams, events);
    }

    // One downside of this approach is that we need to find phxChildren
    // in the html fragment, instead of directly on the DOM. The fragment
    // also does not include PHX_STATIC, so we need to copy it over from
    // the DOM.
    const newChildren = DOM.findPhxChildrenInFragment(html, this.id).filter(
      (toEl) => {
        const fromEl = toEl.id && this.el.querySelector(`[id="${toEl.id}"]`);
        const phxStatic = fromEl && fromEl.getAttribute(PHX_STATIC);
        if (phxStatic) {
          toEl.setAttribute(PHX_STATIC, phxStatic);
        }
        // set PHX_ROOT_ID to prevent events from being dispatched to the root view
        // while the child join is still pending
        if (fromEl) {
          fromEl.setAttribute(PHX_ROOT_ID, this.root.id);
        }
        return this.joinChild(toEl);
      },
    );

    if (newChildren.length === 0) {
      if (this.parent) {
        this.root.pendingJoinOps.push([
          this,
          () => this.applyJoinPatch(live_patch, html, streams, events),
        ]);
        this.parent.ackJoin(this);
      } else {
        this.onAllChildJoinsComplete();
        this.applyJoinPatch(live_patch, html, streams, events);
      }
    } else {
      this.root.pendingJoinOps.push([
        this,
        () => this.applyJoinPatch(live_patch, html, streams, events),
      ]);
    }
  }

  attachTrueDocEl() {
    const el = DOM.byId(this.id);
    if (!el) {
      throw new Error("unable to find root element for view");
    }
    // child views are initially bound to an element inside the join HTML
    // fragment (see onJoinComplete), so the binding must move to the real el
    this.el = el;
    DOM.putPrivate(this.el, "view", this);
    this.el.setAttribute(PHX_ROOT_ID, this.root.id);
  }

  // this is invoked for dead and live views, so we must filter by
  // by owner to ensure we aren't duplicating hooks across disconnect
  // and connected states. This also handles cases where hooks exist
  // in a root layout with a LV in the body
  execNewMounted(parent = document) {
    let phxViewportTop = this.binding(PHX_VIEWPORT_TOP);
    let phxViewportBottom = this.binding(PHX_VIEWPORT_BOTTOM);
    this.all(
      parent,
      `[${phxViewportTop}], [${phxViewportBottom}]`,
      (hookEl) => {
        DOM.maintainPrivateHooks(
          hookEl,
          hookEl,
          phxViewportTop,
          phxViewportBottom,
        );
        this.maybeAddNewHook(hookEl);
      },
    );
    this.all(
      parent,
      `[${this.binding(PHX_HOOK)}], [data-phx-${PHX_HOOK}]`,
      (hookEl) => {
        this.maybeAddNewHook(hookEl);
      },
    );
    this.all(parent, `[${this.binding(PHX_MOUNTED)}]`, (el) => {
      this.maybeMounted(el);
    });
  }

  all(parent, selector, callback) {
    DOM.all(parent, selector, (el) => {
      if (this.ownsElement(el)) {
        callback(el);
      }
    });
  }

  applyJoinPatch(live_patch, html, streams, events) {
    // in case of rejoins, we need to manually perform all
    // pending ops
    if (this.joinCount > 1) {
      if (this.pendingJoinOps.length) {
        this.pendingJoinOps.forEach((cb) => typeof cb === "function" && cb());
        this.pendingJoinOps = [];
      }
    }
    this.attachTrueDocEl();
    const patch = new DOMPatch(this, this.el, html, streams, null);
    patch.markPrunableContentForRemoval();
    this.performPatch(patch, false, true);
    this.removeUnusedPortals(false);
    this.joinNewChildren();
    this.execNewMounted();

    this.joinPending = false;
    this.liveSocket.dispatchEvents(events);
    this.applyPendingUpdates();

    if (live_patch) {
      const { kind, to } = live_patch;
      this.liveSocket.historyPatch(to, kind);
    }
    this.hideLoader();
    if (this.joinCount > 1) {
      this.triggerReconnected();
    }
    this.stopCallback();
  }

  triggerBeforeUpdateHook(fromEl, toEl) {
    this.liveSocket.triggerDOM("onBeforeElUpdated", [fromEl, toEl]);
    const hook = this.getHook(fromEl);
    const isIgnored = hook && DOM.isIgnored(fromEl, this.binding(PHX_UPDATE));
    if (
      hook &&
      !fromEl.isEqualNode(toEl) &&
      !(isIgnored && isEqualObj(fromEl.dataset, toEl.dataset))
    ) {
      hook.__beforeUpdate(toEl);
      return hook;
    }
  }

  maybeMounted(el) {
    const phxMounted = el.getAttribute(this.binding(PHX_MOUNTED));
    const hasBeenInvoked = phxMounted && DOM.private(el, "mounted");
    if (phxMounted && !hasBeenInvoked) {
      this.liveSocket.execJS(el, phxMounted);
      DOM.putPrivate(el, "mounted", true);
    }
  }

  maybeAddNewHook(el) {
    const newHook = this.addHook(el);
    if (newHook) {
      newHook.__mounted();
    }
  }

  performPatch(patch, pruneCids, isJoinPatch = false) {
    const removedEls: Array<Element> = [];
    let phxChildrenAdded = false;
    const updatedHookIds = new Set();
    const newHookIds = new Set();

    this.liveSocket.triggerDOM("onPatchStart", [patch.targetContainer]);

    patch.afterAdded((el) => {
      this.liveSocket.triggerDOM("onNodeAdded", [el]);
      const phxViewportTop = this.binding(PHX_VIEWPORT_TOP);
      const phxViewportBottom = this.binding(PHX_VIEWPORT_BOTTOM);
      DOM.maintainPrivateHooks(el, el, phxViewportTop, phxViewportBottom);
      this.maybeAddNewHook(el);
      if (el.getAttribute) {
        this.maybeMounted(el);
      }
    });

    patch.afterPhxChildAdded((el) => {
      if (DOM.isPhxSticky(el)) {
        this.liveSocket.joinRootViews();
      } else {
        phxChildrenAdded = true;
      }
    });

    // hoisted out of the callback below, which runs for every patched element
    const hookAttr = this.binding(PHX_HOOK);
    const privateHookAttr = `data-phx-${PHX_HOOK}`;

    patch.beforeUpdated((fromEl, toEl) => {
      const hook = this.triggerBeforeUpdateHook(fromEl, toEl);
      if (hook) {
        if (
          fromEl.hasAttribute(hookAttr) &&
          fromEl.getAttribute(hookAttr) !== toEl.getAttribute(hookAttr)
        ) {
          // dynamically removed hook
          // (data-phx-hook from createHook or viewport bindings cannot be removed)
          this.destroyHook(hook);
          if (toEl.getAttribute(hookAttr)) {
            // changed hook
            newHookIds.add(toEl.id);
          }
        } else {
          updatedHookIds.add(fromEl.id);
        }
      } else if (toEl.id && toEl.getAttribute && !this.getHook(fromEl)) {
        // triggerBeforeUpdateHook also returns nothing when the element is
        // unchanged, so only look for a dynamically added hook when there is
        // really no hook attached to the element yet; otherwise every already
        // hooked element would run through maybeAddNewHook on every patch.
        if (toEl.getAttribute(hookAttr) || toEl.getAttribute(privateHookAttr)) {
          newHookIds.add(toEl.id);
        }
      }
      // trigger JS specific update logic (for example for JS.ignore_attributes)
      JS.onBeforeElUpdated(fromEl, toEl);
    });

    patch.afterUpdated((el) => {
      if (updatedHookIds.has(el.id)) {
        const hook = this.getHook(el);
        hook && hook.__updated();
      } else if (newHookIds.has(el.id)) {
        this.maybeAddNewHook(el);
      }
    });

    patch.afterDiscarded((el) => {
      if (el.nodeType === Node.ELEMENT_NODE) {
        removedEls.push(el);
      }
    });

    patch.afterTransitionsDiscarded((els) =>
      this.afterElementsRemoved(els, pruneCids),
    );
    patch.perform(isJoinPatch);
    this.afterElementsRemoved(removedEls, pruneCids);

    this.liveSocket.triggerDOM("onPatchEnd", [patch.targetContainer]);
    return phxChildrenAdded;
  }

  afterElementsRemoved(elements, pruneCids) {
    const destroyedCIDs = new Set<number>();
    const compSelector = `[${PHX_VIEW_REF}="${this.id}"][${PHX_COMPONENT}]`;
    const hookSelector = `[${this.binding(PHX_HOOK)}], [data-phx-hook]`;
    elements.forEach((parent) => {
      const components = parent.firstElementChild
        ? DOM.all(parent, compSelector)
        : [];
      const hooks = parent.firstElementChild
        ? DOM.all(parent, hookSelector)
        : [];
      components.concat(parent).forEach((el) => {
        const cid = this.componentID(el);
        if (isCid(cid) && el.getAttribute(PHX_VIEW_REF) === this.id) {
          destroyedCIDs.add(cid as number);
        }
      });
      hooks.concat(parent).forEach((hookEl) => {
        const hook = this.getHook(hookEl);
        hook && this.destroyHook(hook);
      });
    });
    // We should not pruneCids on joins. Otherwise, in case of
    // rejoins, we may notify cids that no longer belong to the
    // current LiveView to be removed.
    if (pruneCids) {
      this.maybePushComponentsDestroyed(Array.from(destroyedCIDs));
    }
  }

  joinNewChildren() {
    DOM.findPhxChildren(document, this.id).forEach((el) => this.joinChild(el));
  }

  maybeRecoverForms(html, callback) {
    const phxChange = this.binding("change");
    const oldForms = this.root.formsForRecovery;
    // with no forms to recover (always the case on the first join), we can
    // skip parsing the HTML, which is expensive for large pages
    if (Object.keys(oldForms).length === 0) {
      return callback();
    }
    // So why do we create a template element here?
    // One way to recover forms would be to immediately apply the mount
    // patch and then afterwards recover the forms. However, this would
    // cause a flicker, because the mount patch would remove the form content
    // until it is restored. Therefore LV decided to do form recovery with the
    // raw HTML before it is applied and delay the mount patch until the form
    // recovery events are done.
    const template = document.createElement("template");
    template.innerHTML = html;

    if (!template.content.firstElementChild) {
      return callback();
    }

    // we special case <.portal> here and teleport it into our temporary DOM for recovery
    // as we'd otherwise not find teleported forms
    DOM.all(template.content, `[${PHX_PORTAL}]`).forEach((portalTemplate) => {
      if (!(portalTemplate instanceof HTMLTemplateElement)) {
        return;
      }
      template.content.firstElementChild?.appendChild(
        portalTemplate.content.firstElementChild!,
      );
    });

    // because we work with a template element, we must manually copy the attributes
    // and bind the template root to this view,
    // otherwise the owner / target helpers don't work properly
    const rootEl = template.content.firstElementChild!;
    rootEl.id = this.id;
    rootEl.setAttribute(PHX_ROOT_ID, this.root.id);
    rootEl.setAttribute(PHX_SESSION, this.getSession());
    rootEl.setAttribute(PHX_STATIC, this.getStatic() ?? "");
    this.parent && rootEl.setAttribute(PHX_PARENT_ID, this.parent.id);
    DOM.putPrivate(rootEl, "view", this);

    // we go over all form elements in the new HTML for the LV
    // and look for old forms in the `formsForRecovery` object;
    // the formsForRecovery can also contain forms from child views
    const formsToRecover =
      // we go over all forms in the new DOM; because this is only the HTML for the current
      // view, we can be sure that all forms are owned by this view:
      (DOM.all(template.content, "form") as HTMLFormElement[])
        // only recover forms that have an id and are in the old DOM
        .filter((newForm) => newForm.id && oldForms[newForm.id])
        // abandon forms we already tried to recover to prevent looping a failed state
        .filter((newForm) => !this.pendingForms.has(newForm.id))
        // only recover if the form has the same phx-change value
        .filter(
          (newForm) =>
            oldForms[newForm.id].getAttribute(phxChange) ===
            newForm.getAttribute(phxChange),
        )
        .map((newForm) => {
          return [oldForms[newForm.id], newForm];
        });

    if (formsToRecover.length === 0) {
      return callback();
    }

    let formsRecovered = 0;
    formsToRecover.forEach(([oldForm, newForm]) => {
      this.pendingForms.add(newForm.id);
      // it is important to use the firstElementChild of the template content
      // because when traversing a documentFragment using parentNode, we won't ever arrive at
      // the fragment; as the template is always a LiveView, we can be sure that there is only
      // one child on the root level
      this.pushFormRecovery(
        oldForm,
        newForm,
        template.content.firstElementChild!,
        () => {
          this.pendingForms.delete(newForm.id);
          // we only call the callback once all forms have been recovered
          formsRecovered++;
          if (formsRecovered === formsToRecover.length) {
            callback();
          }
        },
      );
    });
  }

  getChildById(id) {
    return this.root.children![this.id][id];
  }

  getDescendentByEl(el) {
    if (el.id === this.id) {
      return this;
    } else {
      return (
        this.children && this.children[el.getAttribute(PHX_PARENT_ID)]?.[el.id]
      );
    }
  }

  destroyDescendent(id) {
    for (const parentId in this.root.children) {
      for (const childId in this.root.children[parentId]) {
        if (childId === id) {
          return this.root.children[parentId][childId].destroy();
        }
      }
    }
  }

  joinChild(el) {
    const child = this.getChildById(el.id);
    if (!child) {
      const view = new View(el, this.liveSocket, this);
      this.root.children![this.id][view.id] = view;
      view.join();
      this.childJoins++;
      return true;
    }
  }

  isJoinPending() {
    return this.joinPending;
  }

  ackJoin(_child) {
    this.childJoins--;

    if (this.childJoins === 0) {
      if (this.parent) {
        this.parent.ackJoin(this);
      } else {
        this.onAllChildJoinsComplete();
      }
    }
  }

  onAllChildJoinsComplete() {
    // we can clear pending form recoveries now that we've joined.
    // They either all resolved or were abandoned
    this.pendingForms.clear();
    // we can also clear the formsForRecovery object to not keep old form elements around
    this.formsForRecovery = {};
    this.joinCallback(() => {
      this.pendingJoinOps.forEach(([view, op]) => {
        if (!view.isDestroyed()) {
          op();
        }
      });
      this.pendingJoinOps = [];
    });
  }

  update(diff, events, { isPending = false, deferEvents = false } = {}) {
    if (
      this.isJoinPending() ||
      (this.liveSocket.hasPendingLink() && this.root.isMain())
    ) {
      // don't mutate if this is already a pending diff
      if (!isPending) {
        // A diff only applies to the tree it was computed against. Remember
        // which join produced that tree, so a rejoin in the meantime can tell
        // this diff apart from one belonging to the tree it replaced.
        this.pendingDiffs.push({ diff, events, joinCount: this.joinCount });
      }
      return false;
    }

    // A send_update can create and then replace a child while a removed parent
    // is still visible behind a lock. Record touched intermediate children
    // before and after mergeDiff (only when the diff actually touches a waiting
    // parent or one of its unseen children, keeping unrelated diffs O(diff)).
    const touchedWaiting: number[] = [];
    if (this.clone?.waitingForRemoval.size && diff[COMPONENTS]) {
      for (const key in diff[COMPONENTS]) {
        const cid = parseInt(key, 10);
        if (
          this.clone.waitingForRemoval.has(cid) ||
          this.clone.unseenChildren.has(cid)
        ) {
          touchedWaiting.push(cid);
        }
      }
      if (touchedWaiting.length > 0) {
        for (const cid of this.withRenderedChildren(touchedWaiting)) {
          if (!this.clone.waitingForRemoval.has(cid)) {
            this.clone.unseenChildren.add(cid);
          }
        }
      }
    }
    this.rendered!.mergeDiff(diff);
    if (touchedWaiting.length > 0 && this.clone) {
      for (const cid of this.withRenderedChildren(touchedWaiting)) {
        if (!this.clone.waitingForRemoval.has(cid)) {
          this.clone.unseenChildren.add(cid);
        }
      }
    }
    let phxChildrenAdded = false;
    const prevReports = new Map(this.destroyReports);
    const prevDestroying = new Set(this.destroyingCIDs);
    const componentOnly = this.rendered!.isComponentOnlyDiff(diff);
    const diffCIDs = this.rendered!.componentCIDs(diff);
    const prevIgnored = this.ignoredRemovals.size
      ? [...this.ignoredRemovals]
      : null;
    const finishRemovals = () => {
      if (isEmpty(diff)) return;
      this.reReportAbsentDiffCIDs(diff, diffCIDs, prevReports, prevDestroying);
      if (prevIgnored) {
        const retry = prevIgnored.filter((cid) =>
          this.ignoredRemovals.delete(cid),
        );
        if (retry.length) this.maybePushComponentsDestroyed(retry);
      }
    };

    // While a lock is active or a child LiveView is parked behind a parent's
    // lock (`!this.el.isConnected`), patch an inert copy first so hooks and
    // child joins only run once the element is back on the page.
    if (!this.clone && (this.hasLocks() || !this.el.isConnected))
      this.clone = new ViewClone(this);
    if (this.clone && (this.clone.needsPatch || !isEmpty(diff))) {
      if (!isEmpty(diff)) {
        this.patchClone(this.clone, diff);
        this.resetHiddenComponents(diff);
      }
      if (this.patchFromClone()) this.joinNewChildren();
      finishRemovals();
      if (!deferEvents) this.liveSocket.dispatchEvents(events);
      return true;
    }

    // When the diff only contains component diffs, then walk components
    // and patch only the parent component containers found in the diff.
    // Otherwise, patch entire LV container.
    const changedCIDs = new Set(diffCIDs);
    const parentCids = componentOnly
      ? DOM.findExistingParentCIDs(this.id, diffCIDs)
      : null;
    // Share pending `phx-remove`, staged stream restorables, and deferred
    // discards across sibling component patches so a destination component
    // patch can claim a moved row/child-view before teardown runs.
    const streamTransfer: StreamTransferState | undefined =
      parentCids && parentCids.size > 1
        ? {
            pendingRemoves: [],
            streamRestorables: new Map(),
            deferredStreamDiscards: [],
          }
        : undefined;
    const places = new ComponentPlaces(this, null, changedCIDs);
    if (componentOnly) {
      this.liveSocket.time("component patch complete", () => {
        parentCids!.forEach((parentCID: any) => {
          if (
            !isEmpty(this.rendered!.getComponent(diff, parentCID)) &&
            DOM.findComponent(this.id, parentCID) &&
            this.componentPatch(parentCID, places, streamTransfer)
          ) {
            phxChildrenAdded = true;
          }
        });
        if (streamTransfer) {
          const unclaimed = streamTransfer.deferredStreamDiscards.filter(
            (el) => !el.isConnected,
          );
          if (unclaimed.length > 0) {
            unclaimed.forEach((el) =>
              DOMPatch.destroyChildViews(el, this.liveSocket),
            );
            this.afterElementsRemoved(unclaimed, true);
          }
          DOMPatch.runPendingRemoves(
            streamTransfer.pendingRemoves,
            this,
            (els) => this.afterElementsRemoved(els, true),
          );
        }
      });
    } else if (!isEmpty(diff)) {
      this.liveSocket.time("full patch complete", () => {
        const [html, streams] = this.renderContainer(diff, "update");
        const patch = new DOMPatch(this, this.el, html, streams, null, {
          places,
        });
        phxChildrenAdded = this.performPatch(patch, true);
      });
    }
    const discarded = places.finish();
    this.destroyElements(discarded, false);
    const toDestroy =
      places.unmounted.length > 0
        ? [...discarded, ...places.unmounted]
        : discarded;
    if (toDestroy.length > 0) {
      this.maybePushComponentsDestroyed(this.componentIDsIn(toDestroy, true));
    }
    this.removeUnusedPortals(true);
    this.resetHiddenComponents(diff);
    finishRemovals();

    if (!deferEvents) this.liveSocket.dispatchEvents(events);
    if (phxChildrenAdded) {
      this.joinNewChildren();
    }

    return true;
  }

  private hasLocks(): boolean {
    const selector = `[${PHX_REF_LOCK}]`;
    return (
      DOM.all(document, selector).some(
        (el) => el !== this.el && this.ownsElement(el),
      ) || this.parkedElements(selector).length > 0
    );
  }

  private parkedElements(selector: string): Array<Element> {
    const roots = Array.from(this.clone?.parked.values() || []);
    return roots.flatMap((el) =>
      (el.matches(selector) ? [el] : []).concat(DOM.all(el, selector)),
    );
  }

  // Apply a diff to the copy, as if nothing was locked.
  private patchClone(clone: ViewClone, diff) {
    clone.startUpdate();
    const removed: Array<Element> = [];
    const componentOnly = this.rendered!.isComponentOnlyDiff(diff);
    const changedCIDs = new Set(this.rendered!.componentCIDs(diff));
    const places = new ComponentPlaces(this, clone, changedCIDs);
    const perform = (html, streams, cid) => {
      const patch = new DOMPatch(this, clone.el, html, streams, cid, {
        clone,
        places,
      });
      patch.afterDiscarded((el) => el instanceof Element && removed.push(el));
      patch.perform(false);
    };
    if (componentOnly) {
      DOM.findExistingParentCIDs(
        this.id,
        this.rendered!.componentCIDs(diff),
        clone.roots(),
      ).forEach((cid: any) => {
        if (isEmpty(this.rendered!.getComponent(diff, cid))) return;
        const { buffer, streams } = this.rendered!.componentToString(cid);
        perform(buffer, streams, cid);
      });
    } else {
      const [html, streams] = this.renderContainer(diff, "update");
      perform(html, streams, null);
    }
    const discarded = places.finish();
    removed.push(...discarded);
    // Include portal template contents: a portal removed before its locked
    // source unlocks only ever existed inside the copy.
    const cids = this.componentIDsIn(
      places.unmounted.length > 0 ? [...removed, ...places.unmounted] : removed,
      true,
    );
    // They can still be visible in a locked element, but must be rendered
    // completely if the server adds them back.
    const presentInClone =
      cids.length >= 2
        ? this.collectCIDs(clone.all(this.componentSelector()))
        : undefined;
    const removedCIDs = cids.filter((cid) =>
      presentInClone ? !presentInClone.has(cid) : !clone.findComponent(cid),
    );
    removedCIDs.forEach((cid) => this.rendered!.resetRender(cid));
    this.maybePushComponentsDestroyed(cids);
    for (const cid of removedCIDs) {
      if (!this.destroyingCIDs.has(cid)) clone.waitingForRemoval.add(cid);
    }
    clone.pruneVisited();
  }

  // Patch the page from the copy, except for locked elements.
  private patchFromClone(): boolean {
    // A child LiveView parked behind a parent's lock waits in its copy until
    // the parent reattaches it to the live document.
    if (!this.el.isConnected) return false;
    const clone = this.clone!;
    clone.needsPatch = false;
    const patch = new DOMPatch(this, this.el, clone.el, new Set(), null, {
      isFromClone: true,
    });
    const phxChildrenAdded = this.performPatch(patch, true);
    const isLocked = this.hasLocks();
    clone.parked.forEach(
      (el, key) => el.isConnected && clone.parked.delete(key),
    );
    const destroyUnusedParked = () => {
      const unused = Array.from(clone.parked).filter(
        ([, el]) => !isLocked || !clone.has(el),
      );
      if (!unused.length) return false;
      unused.forEach(([key, el]) => {
        clone.parked.delete(key);
        // A parked wrapper can be replaced by a new ID while its hook or
        // nested LiveView still waits inside the replacement wrapper.
        if (isLocked) clone.parkDescendants(el);
      });
      this.destroyElements(unused.map(([, el]) => el));
      return true;
    };
    // Sweep unused portals before and after destroying obsolete parked
    // elements: the first pass extracts surviving descendants from directly
    // dropped portals, and any subsequent pass cleans up portals whose
    // template lived inside a destroyed parked element.
    this.removeUnusedPortals(true);
    clone.separateParkedComponents();
    while (destroyUnusedParked()) {
      this.removeUnusedPortals(true);
      clone.separateParkedComponents();
    }
    if (!isLocked) {
      // Only now is it safe to release intermediate children replaced while
      // their parent waited behind a lock; a later update may have restored
      // one under the parent before unlock.
      if (clone.unseenChildren.size) {
        const retained = new Set(
          this.withRenderedChildren([...clone.waitingForRemoval]),
        );
        this.maybePushComponentsDestroyed(
          [...clone.unseenChildren].filter(
            (cid) =>
              !retained.has(cid) &&
              !this.destroyingCIDs.has(cid) &&
              this.rendered!.get()[COMPONENTS]?.[cid],
          ),
        );
      }
      this.clone = null;
    }
    // Any child LiveView that was parked while its host waited behind a lock
    // is now back in the document; flush its deferred copy top-down so hooks
    // mount on connected DOM and newly added nested LiveViews join.
    this.flushConnectedChildren();
    return phxChildrenAdded;
  }

  private flushConnectedChildren() {
    this.eachChild((child) => {
      if (child.clone?.needsPatch && child.el.isConnected) {
        if (child.patchFromClone()) child.joinNewChildren();
      } else {
        child.flushConnectedChildren();
      }
    });
  }

  private componentIDsIn(
    elements: Array<Element>,
    includePortals = false,
  ): Array<number> {
    const selector = this.componentSelector();
    const cids = new Set<number>();
    const collectFrom = (root: Element | DocumentFragment) => {
      if (
        root instanceof Element &&
        root.getAttribute(PHX_VIEW_REF) === this.id
      ) {
        this.collectCIDs([root], cids);
      }
      if (root.firstElementChild) {
        this.collectCIDs(DOM.all(root, selector), cids);
      }
    };
    for (const el of elements) {
      if (includePortals) {
        for (const root of DOM.portalRoots(el)) collectFrom(root);
      } else {
        collectFrom(el);
      }
    }
    return Array.from(cids);
  }

  renderContainer(diff, kind) {
    return this.liveSocket.time(`toString diff (${kind})`, () => {
      const tag = this.el.tagName;
      // Don't skip any component in the diff nor any marked as pruned
      // (as they may have been added back)
      const cids = diff ? this.rendered!.componentCIDs(diff) : null;
      const { buffer: html, streams } = this.rendered!.toString(cids);
      return [`<${tag}>${html}</${tag}>`, streams];
    });
  }

  componentPatch(
    cid,
    places: ComponentPlaces,
    streamTransfer?: StreamTransferState,
  ) {
    const { buffer: html, streams } = this.rendered!.componentToString(cid);
    const patch = new DOMPatch(this, this.el, html, streams, cid, {
      places,
      streamTransfer,
    });
    return this.performPatch(patch, true);
  }

  // Components that are not on the page were not rendered with their changes.
  // They must be rendered completely when they are added.
  private resetHiddenComponents(diff) {
    const cids = this.rendered!.componentCIDs(diff);
    if (cids.length < 2) {
      if (cids.length && !this.hasComponent(cids[0]))
        this.rendered!.resetRender(cids[0]);
      return;
    }
    // Collect the placements after patching once for the whole batch. A component
    // may only be present in the copy or waiting for its destination to unlock.
    const visible = this.collectPresentCIDs();
    for (const cid of cids)
      if (!visible.has(cid)) this.rendered!.resetRender(cid);
  }

  // Remove the content of portals whose template is not on the page anymore.
  private removeUnusedPortals(pruneCids: boolean) {
    if (this.portalElementIds.size === 0) return;
    // A parked root can itself be the portal <template> (e.g. a streamed
    // portal row waiting for a locked destination), so reuse parkedElements
    // which checks both roots and descendants. Loop so nested portals whose
    // outer portal wrapper was just removed are also cleaned up.
    const selector = `template[${PHX_PORTAL}]`;
    let removedAny = true;
    while (removedAny && this.portalElementIds.size > 0) {
      removedAny = false;
      const templates = new Set(
        [...DOM.all(document, selector), ...this.parkedElements(selector)].map(
          ({ id }) => id,
        ),
      );
      for (const id of Array.from(this.portalElementIds)) {
        const el = document.getElementById(id);
        const templateId = el?.getAttribute(PHX_TELEPORTED_SRC);
        if (!templateId || templates.has(templateId)) continue;
        removedAny = true;
        el!.remove();
        this.dropPortalElementId(id);
        // Park surviving descendants before destroying an unused portal wrapper
        // when a parent removal dropped the portal template.
        if (!this.clone?.park(el!)) {
          this.destroyElements([el!], pruneCids);
        }
      }
    }
  }

  private destroyElements(els: Array<Element>, pruneCids = true) {
    els.forEach((el) =>
      [el, ...DOM.all(el, "*")].forEach((child) => {
        if (DOM.isPhxChild(child) || DOM.isPhxSticky(child)) {
          this.liveSocket.destroyViewByEl(child);
        }
      }),
    );
    this.afterElementsRemoved(els, pruneCids);
  }

  getHook(el) {
    return this.viewHooks[ViewHook.elementID(el)];
  }

  addHook(el) {
    const hookElId = ViewHook.elementID(el);

    // only ever try to add hooks to elements owned by this view
    if (el.getAttribute && !this.ownsElement(el)) {
      return;
    }

    if (hookElId && !this.viewHooks[hookElId]) {
      if (ViewHook.deadHook(el)) {
        // If the hook is on an element outside of the LiveView,
        // it is initially mounted by the dead view (view.isDead).
        // As soon as the main LiveView is connected, it is considered
        // to be owned by it though, but since the live view has a new
        // viewHooks object, we don't find it. We mark hooks on "dead"
        // elements as such and just ignore them here.
        return;
      }
      // hook created, but not attached (createHook for web component)
      const hook =
        DOM.getCustomElHook(el) ||
        this.logError(
          "hook.custom-element-missing-hook",
          `no hook found for custom element: ${el.id}`,
          { el },
          { attribution: "app" },
        );
      this.viewHooks[hookElId] = hook;
      hook.__attachView(this);
      return hook;
    } else if (hookElId || !el.getAttribute) {
      // no hook found
      return;
    } else {
      // new hook found with phx-hook attribute
      const hookName =
        el.getAttribute(`data-phx-${PHX_HOOK}`) ||
        el.getAttribute(this.binding(PHX_HOOK));

      if (!hookName) {
        return;
      }

      const hookDefinition = this.liveSocket.getHookDefinition(hookName);

      if (hookDefinition) {
        if (!el.id) {
          this.logError(
            "hook.missing-id",
            `no DOM ID for hook "${hookName}". Hooks require a unique ID on each element.`,
            { el, hookName },
            { attribution: "app" },
          );
          return;
        }

        let hookInstance;
        try {
          if (
            typeof hookDefinition === "function" &&
            hookDefinition.prototype instanceof ViewHook
          ) {
            // It's a class constructor (subclass of ViewHook)
            hookInstance = new hookDefinition(this, el); // `this` is the View instance
          } else if (
            typeof hookDefinition === "object" &&
            hookDefinition !== null
          ) {
            // It's an object literal, pass it to the ViewHook constructor for wrapping
            hookInstance = new ViewHook(this, el, hookDefinition);
          } else {
            this.logError(
              "hook.invalid-definition",
              `Invalid hook definition for "${hookName}". Expected a class extending ViewHook or an object definition.`,
              { el, hookName },
              { attribution: "app" },
            );
            return;
          }
        } catch (e) {
          const errorMessage = e instanceof Error ? e.message : String(e);
          this.logError(
            "hook.creation-failed",
            `Failed to create hook "${hookName}": ${errorMessage}`,
            { el, hookName, error: e },
            { attribution: "app" },
          );
          return;
        }

        this.viewHooks[ViewHook.elementID(hookInstance.el)] = hookInstance;
        return hookInstance;
      } else if (hookName !== null) {
        this.logError(
          "hook.unknown",
          `unknown hook found for "${hookName}"`,
          {
            el,
            hookName,
          },
          { attribution: "app" },
        );
      }
    }
  }

  destroyHook(hook) {
    // __destroyed clears the elementID from the hook, therefore
    // we need to get it before calling __destroyed
    const hookId = ViewHook.elementID(hook.el);
    hook.__destroyed();
    hook.__cleanup__();
    delete this.viewHooks[hookId];
  }

  applyPendingUpdates() {
    // To prevent race conditions where we might still be pending a new
    // navigation or the join is still pending, `this.update` returns false
    // if the diff was not applied.
    this.pendingDiffs = this.pendingDiffs.filter(
      ({ diff, events, joinCount }) => {
        // A rejoin mounts a new LiveView: its full render replaced this.rendered
        // and its fingerprints start over. A diff buffered against the previous
        // tree is not merge-compatible with the one that replaced it, so drop it
        // rather than merge it into a tree it was never computed against.
        if (joinCount !== this.joinCount) {
          this.log(
            "update",
            () => ["discarded diff from previous join", diff],
            {
              code: "view.stale-diff-discarded",
              metadata: () => ({ joinCount, currentJoinCount: this.joinCount }),
            },
          );
          return false;
        }
        return !this.update(diff, events, { isPending: true });
      },
    );
    this.eachChild((child) => child.applyPendingUpdates());
  }

  eachChild(callback) {
    const children = this.root.children![this.id] || {};
    for (const id in children) {
      callback(this.getChildById(id));
    }
  }

  onChannel(event, cb) {
    this.liveSocket.onChannel(this.channel, event, (resp) => {
      // We don't need to wait if we know that we'll redirect
      if (
        this.isJoinPending() &&
        !["redirect", "live_redirect"].includes(event)
      ) {
        // in case this is a rejoin (joinCount > 1) we store our own join ops
        if (this.joinCount > 1) {
          this.pendingJoinOps.push(() => cb(resp));
        } else {
          this.root.pendingJoinOps.push([this, () => cb(resp)]);
        }
      } else {
        this.liveSocket.requestDOMUpdate(() => cb(resp));
      }
    });
  }

  bindChannel() {
    // The diff event should be handled by the regular update operations.
    // All other operations are queued to be applied only after join.
    this.liveSocket.onChannel(this.channel, "diff", (rawDiff) => {
      this.liveSocket.requestDOMUpdate(() => {
        this.applyDiff("update", rawDiff, ({ diff, events }) =>
          this.update(diff, events),
        );
      });
    });
    this.onChannel("redirect", ({ to, flash }) =>
      this.onRedirect({ to, flash }),
    );
    this.onChannel("live_patch", (redir) => this.onLivePatch(redir));
    this.onChannel("live_redirect", (redir) => this.onLiveRedirect(redir));
    this.channel.onError((reason) => this.onError(reason));
    this.channel.onClose((reason) => this.onClose(reason));
  }

  destroyAllChildren() {
    this.eachChild((child) => child.destroy());
  }

  onLiveRedirect(redir) {
    const { to, kind, flash } = redir;
    const url = resolveURL(to);
    const e = new CustomEvent("phx:server-navigate", {
      detail: { to, kind, flash },
    });
    this.liveSocket.historyRedirect(e, url, kind, flash);
  }

  onLivePatch(redir) {
    const { to, kind } = redir;
    this.href = resolveURL(to);
    this.liveSocket.historyPatch(to, kind);
  }

  onRedirect({
    to,
    flash,
    reloadToken,
  }: {
    to: string;
    flash?: string | null;
    reloadToken?: string;
  }) {
    this.liveSocket.redirect(to, flash ?? null, reloadToken ?? null);
  }

  isDestroyed() {
    return this.destroyed;
  }

  joinDead() {
    this.isDead = true;
  }

  join(callback?) {
    this.showLoader(this.liveSocket.loaderTimeout);
    this.bindChannel();
    if (this.isMain()) {
      this.stopCallback = this.liveSocket.withPageLoading({
        to: this.href,
        kind: "initial",
      });
    }
    this.joinCallback = (onDone) => {
      onDone = onDone || function () {};
      callback ? callback(this.joinCount, onDone) : onDone();
    };

    this.wrapPush(() => this.channel.join(), {
      ok: (resp) => this.liveSocket.requestDOMUpdate(() => this.onJoin(resp)),
      error: (error) => this.onJoinError(error),
      timeout: () => this.onJoinError({ reason: "timeout" }),
    });
  }

  onJoinError(resp) {
    if (resp.events) {
      this.liveSocket.dispatchEvents(resp.events);
    }

    if (resp.reason === "reload") {
      this.log(
        "error",
        () => [
          `failed mount with ${resp.status}. Falling back to page reload`,
          resp,
        ],
        {
          code: "view.mount-reload",
          level: "error",
          metadata: () => ({ status: resp.status }),
          context: { attribution: "app" },
        },
      );
      this.onRedirect({
        to: this.liveSocket.main!.href!,
        reloadToken: resp.token,
      });
      return;
    } else if (resp.reason === "unauthorized" || resp.reason === "stale") {
      this.log(
        "error",
        () => [
          "unauthorized live_redirect. Falling back to page request",
          resp,
        ],
        {
          code: "view.unauthorized-live-redirect",
          level: "error",
          metadata: () => ({ reason: resp.reason }),
          context: { attribution: "app" },
        },
      );
      this.onRedirect({ to: this.liveSocket.main!.href!, flash: this.flash });
      return;
    }
    if (resp.redirect || resp.live_redirect) {
      this.joinPending = false;
      this.channel.leave();
    }
    if (resp.redirect) {
      return this.onRedirect(resp.redirect);
    }
    if (resp.live_redirect) {
      return this.onLiveRedirect(resp.live_redirect);
    }
    const timedOut = resp.reason === "timeout";
    const attribution =
      timedOut || resp.source === "transport" ? "network" : "app";
    this.log(
      "error",
      () => [timedOut ? "join timed out" : "unable to join", resp],
      {
        code: timedOut ? "view.join-timeout" : "view.join-failed",
        level: "error",
        metadata: () => (timedOut ? { error: resp } : { response: resp }),
        context: { attribution },
      },
    );
    if (this.isMain()) {
      this.displayError(
        [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_SERVER_ERROR_CLASS],
        { unstructuredError: resp, errorKind: "server" },
      );
      if (this.liveSocket.isConnected()) {
        this.liveSocket.reloadWithJitter(this);
      }
    } else {
      if (this.joinAttempts >= MAX_CHILD_JOIN_ATTEMPTS) {
        // put the root review into permanent error state, but don't destroy it as it can remain active
        this.root.displayError(
          [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_SERVER_ERROR_CLASS],
          { unstructuredError: resp, errorKind: "server" },
        );
        this.log(
          "error",
          () => [
            `giving up trying to mount after ${MAX_CHILD_JOIN_ATTEMPTS} tries`,
            resp,
          ],
          {
            code: "view.mount-attempts-exhausted",
            level: "error",
            metadata: () => ({
              attempts: MAX_CHILD_JOIN_ATTEMPTS,
              response: resp,
            }),
          },
        );
        this.destroy();
        return;
      }
      const trueChildEl = DOM.byId(this.el.id);
      if (trueChildEl) {
        DOM.mergeAttrs(trueChildEl, this.el);
        this.displayError(
          [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_SERVER_ERROR_CLASS],
          { unstructuredError: resp, errorKind: "server" },
        );
        this.el = trueChildEl;
      } else {
        this.destroy();
      }
    }
  }

  onClose(reason) {
    this.clearDestroyReports();
    if (this.isDestroyed()) {
      return;
    }
    if (
      this.isMain() &&
      this.liveSocket.hasPendingLink() &&
      reason !== "leave"
    ) {
      return this.liveSocket.reloadWithJitter(this);
    }
    this.destroyAllChildren();
    this.liveSocket.dropActiveElement(this);
    if (this.liveSocket.isUnloaded()) {
      this.showLoader(BEFORE_UNLOAD_LOADER_TIMEOUT);
    }
  }

  onError(reason) {
    this.onClose(reason);
    if (this.liveSocket.isConnected()) {
      this.log("error", () => ["view crashed", reason], {
        code: "view.crashed",
        level: "error",
        metadata: () => ({ reason }),
        context: { attribution: "app" },
      });
    }
    if (!this.liveSocket.isUnloaded()) {
      if (this.liveSocket.isConnected()) {
        this.displayError(
          [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_SERVER_ERROR_CLASS],
          { unstructuredError: reason, errorKind: "server" },
        );
      } else {
        this.displayError(
          [PHX_LOADING_CLASS, PHX_ERROR_CLASS, PHX_CLIENT_ERROR_CLASS],
          { unstructuredError: reason, errorKind: "client" },
        );
      }
    }
  }

  displayError(classes, details = {}) {
    if (this.isMain()) {
      DOM.dispatchEvent(window, "phx:page-loading-start", {
        detail: { to: this.href, kind: "error", ...details },
      });
    }
    this.showLoader();
    this.setContainerClasses(...classes);
    this.delayedDisconnected();
  }

  delayedDisconnected() {
    if (this.disconnectedTimer != null) {
      return;
    }
    this.disconnectedTimer = setTimeout(() => {
      this.disconnectedTimer = null;
      this.execAll(this.binding("disconnected"));
    }, this.liveSocket.disconnectedTimeout);
  }

  wrapPush(callerPush, receives) {
    const latency = this.liveSocket.getLatencySim();
    const withLatency = latency
      ? (cb) => setTimeout(() => !this.isDestroyed() && cb(), latency)
      : (cb) => !this.isDestroyed() && cb();

    withLatency(() => {
      callerPush()
        .receive("ok", (resp) =>
          withLatency(() => receives.ok && receives.ok(resp)),
        )
        .receive("error", (reason) =>
          withLatency(() => receives.error && receives.error(reason)),
        )
        .receive("timeout", () =>
          withLatency(() => receives.timeout && receives.timeout()),
        );
    });
  }

  pushWithReply(
    refGenerator,
    event,
    payload,
  ): Promise<
    | { type: "ok"; resp: any; reply: any; ref: number | null }
    | { type: "error"; error: string; context: LiveViewDiagnosticContext }
  > {
    if (!this.isConnected()) {
      return Promise.resolve({
        type: "error",
        error: "no connection",
        context: { attribution: "network" },
      });
    }

    const [ref, [el], opts] = refGenerator
      ? refGenerator({ payload })
      : [null, [], {}];
    const oldJoinCount = this.joinCount;
    let onLoadingDone = function () {};
    if (opts.page_loading) {
      onLoadingDone = this.liveSocket.withPageLoading({
        kind: "element",
        target: el,
      });
    }

    if (typeof payload.cid !== "number") {
      delete payload.cid;
    }

    return new Promise((resolve) => {
      this.wrapPush(() => this.channel.push(event, payload, PUSH_TIMEOUT), {
        ok: (resp) => {
          if (ref !== null) {
            this.lastAckRef = ref;
          }
          const finish = (hookReply) => {
            if (resp.redirect) {
              this.onRedirect(resp.redirect);
            }
            if (resp.live_patch) {
              this.onLivePatch(resp.live_patch);
            }
            if (resp.live_redirect) {
              this.onLiveRedirect(resp.live_redirect);
            }
            onLoadingDone();
            resolve({ type: "ok", resp: resp, reply: hookReply, ref });
          };
          if (resp.diff) {
            this.liveSocket.requestDOMUpdate(() => {
              this.applyDiff("update", resp.diff, ({ diff, reply, events }) => {
                if (ref !== null) {
                  // A loading selector can lock elements in other views. Dispatch
                  // after they catch up too. Queued diffs keep their own events.
                  let applied = false;
                  this.undoRefs(ref, payload.event, null, () => {
                    applied = this.update(diff, events, { deferEvents: true });
                  });
                  if (applied) this.liveSocket.dispatchEvents(events);
                } else {
                  this.update(diff, events);
                }
                finish(reply);
              });
            });
          } else {
            if (ref !== null) {
              this.undoRefs(ref, payload.event);
            }
            finish(null);
          }
        },
        error: (reason) => {
          onLoadingDone();
          resolve({
            type: "error",
            error: `failed with reason: ${JSON.stringify(reason)}`,
            context: {
              attribution: "app",
            },
          });
        },
        timeout: () => {
          onLoadingDone();
          resolve({
            type: "error",
            error: "push timeout",
            context: { attribution: "network" },
          });
          if (this.joinCount === oldJoinCount) {
            this.liveSocket.reloadWithJitter(this, () => {
              this.log(
                "timeout",
                () => [
                  "received timeout while communicating with server. Falling back to hard refresh for recovery",
                ],
                {
                  code: "view.push-timeout-recovery",
                  level: "error",
                  context: { attribution: "network" },
                },
              );
            });
          }
        },
      });
    });
  }

  // The update of the reply is shown together with the updates that were held back.
  undoRefs(ref, phxEvent, onlyEls?, update?: () => void) {
    if (!this.isConnected()) {
      update?.();
      return;
    } // exit if external form triggered
    const selector = `[${PHX_REF_SRC}="${this.refSrc()}"]`;
    const views = this.liveSocket.views();
    const viewsWithClone = views.filter((view) => view.clone);
    // A hook can also push from inside an element parked behind a lock or a
    // child LiveView parked behind a parent's lock.
    let els = DOM.all(document, selector).concat(
      views.flatMap((view) =>
        view
          .parkedElements(selector)
          .concat(view.el.isConnected ? [] : DOM.all(view.el, selector)),
      ),
    );

    if (onlyEls) {
      const parents = els.filter((el) => onlyEls.includes(el));
      // undo any child refs within parent first
      els = parents.flatMap((el) => DOM.all(el, selector).concat(el));
    }

    // Release the locks and patch the page, then run the listeners. They expect
    // that the element is up to date.
    const refs = Array.from(new Set(els), (el) => new ElementRef(el));
    refs.forEach((elRef) => elRef.release(ref));
    viewsWithClone.forEach((view) => (view.clone!.needsPatch = true));
    update?.();
    viewsWithClone.forEach((view) => {
      if (view.clone?.needsPatch && view.patchFromClone()) {
        view.joinNewChildren();
      }
    });
    refs.forEach((elRef) => elRef.dispatchUndoEvents(ref, phxEvent));
  }

  refSrc() {
    return this.el.id;
  }

  putRef(
    elements: Array<{ el: Element; lock: boolean; loading: boolean }>,
    phxEvent: string | null,
    eventType: string,
    opts: { [key: string]: any } = {},
  ) {
    const newRef = this.ref++;
    const disableWith = this.binding(PHX_DISABLE_WITH);
    if (opts.loading) {
      const loadingEls = DOM.all(document, opts.loading).map((el) => {
        return { el, lock: true, loading: true };
      });
      elements = elements.concat(loadingEls);
    }

    for (const { el, lock, loading } of elements) {
      if (!lock && !loading) {
        throw new Error("putRef requires lock or loading");
      }
      el.setAttribute(PHX_REF_SRC, this.refSrc());
      if (loading) {
        el.setAttribute(PHX_REF_LOADING, newRef.toString());
      }
      if (lock) {
        el.setAttribute(PHX_REF_LOCK, newRef.toString());
      }

      if (
        !loading ||
        (opts.submitter && !(el === opts.submitter || el === opts.form))
      ) {
        continue;
      }

      const lockCompletePromise = new Promise((resolve) => {
        el.addEventListener(`phx:undo-lock:${newRef}`, () => resolve(detail), {
          once: true,
        });
      });

      const loadingCompletePromise = new Promise((resolve) => {
        el.addEventListener(
          `phx:undo-loading:${newRef}`,
          () => resolve(detail),
          { once: true },
        );
      });

      el.classList.add(`phx-${eventType}-loading`);
      const disableText = el.getAttribute(disableWith);
      if (disableText !== null) {
        if (!el.getAttribute(PHX_DISABLE_WITH_RESTORE)) {
          el.setAttribute(PHX_DISABLE_WITH_RESTORE, el.textContent || "");
        }
        if (disableText !== "") {
          el.textContent = disableText;
        }
        // PHX_DISABLED could have already been set in disableForm
        el.setAttribute(
          PHX_DISABLED,
          el.getAttribute(PHX_DISABLED) ||
            ("disabled" in el ? String(el.disabled) : ""),
        );
        el.setAttribute("disabled", "");
      }

      const detail = {
        event: phxEvent,
        eventType: eventType,
        ref: newRef,
        isLoading: loading,
        isLocked: lock,
        lockElements: elements.filter(({ lock }) => lock).map(({ el }) => el),
        loadingElements: elements
          .filter(({ loading }) => loading)
          .map(({ el }) => el),
        unlock: (els) => {
          els = Array.isArray(els) ? els : [els];
          this.undoRefs(newRef, phxEvent, els);
        },
        lockComplete: lockCompletePromise,
        loadingComplete: loadingCompletePromise,
        lock: (lockEl) => {
          return new Promise((resolve) => {
            if (this.isAcked(newRef)) {
              return resolve(detail);
            }
            lockEl.setAttribute(PHX_REF_LOCK, newRef);
            lockEl.setAttribute(PHX_REF_SRC, this.refSrc());
            lockEl.addEventListener(
              `phx:undo-lock:${newRef}`,
              () => resolve(detail),
              { once: true },
            );
          });
        },
      };
      if (opts.payload) {
        detail["payload"] = opts.payload;
      }
      if (opts.target) {
        detail["target"] = opts.target;
      }
      if (opts.originalEvent) {
        detail["originalEvent"] = opts.originalEvent;
      }
      el.dispatchEvent(
        new CustomEvent("phx:push", {
          detail: detail,
          bubbles: true,
          cancelable: false,
        }),
      );
      if (phxEvent) {
        el.dispatchEvent(
          new CustomEvent(`phx:push:${phxEvent}`, {
            detail: detail,
            bubbles: true,
            cancelable: false,
          }),
        );
      }
    }
    return [newRef, elements.map(({ el }) => el), opts];
  }

  isAcked(ref) {
    return this.lastAckRef !== null && this.lastAckRef >= ref;
  }

  componentID(el): number | null {
    const cid = el.getAttribute && el.getAttribute(PHX_COMPONENT);
    return cid ? parseInt(cid) : null;
  }

  resetComponentRenders(elements: Element[]) {
    for (const cid of this.componentIDsIn(elements)) {
      this.rendered?.resetRender(cid);
    }
  }

  targetComponentID(target, targetCtx, opts: { [key: string]: any } = {}) {
    if (isCid(targetCtx)) {
      return targetCtx;
    }

    const cidOrSelector =
      opts.target || target.getAttribute(this.binding("target"));
    if (isCid(cidOrSelector)) {
      return typeof cidOrSelector === "number"
        ? cidOrSelector
        : parseInt(cidOrSelector);
    } else if (targetCtx && (cidOrSelector !== null || opts.target)) {
      return this.closestComponentID(targetCtx);
    } else {
      return null;
    }
  }

  closestComponentID(targetCtx) {
    if (isCid(targetCtx)) {
      return targetCtx;
    } else if (targetCtx) {
      return maybe(
        // We either use the closest data-phx-component binding, or -
        // in case of portals - continue with the portal source.
        // This is necessary if teleporting an element outside of its LiveComponent.
        targetCtx.closest(`[${PHX_COMPONENT}],[${PHX_TELEPORTED_SRC}]`),
        (el) => {
          // Default case, direct component.
          if (el.hasAttribute(PHX_COMPONENT)) {
            return this.ownsElement(el) && this.componentID(el);
          }
          // Teleported, search for the closest live component starting
          // at the portal source.
          if (el.hasAttribute(PHX_TELEPORTED_SRC)) {
            const portalParent = DOM.byId(el.getAttribute(PHX_TELEPORTED_SRC));
            return this.closestComponentID(portalParent);
          }
        },
      );
    } else {
      return null;
    }
  }

  pushHookEvent(
    el,
    targetCtx,
    event,
    payload,
  ): Promise<{ reply: any; ref: number }> {
    if (!this.isConnected()) {
      this.log(
        "hook",
        () => [
          "unable to push hook event. LiveView not connected",
          { event, payload },
        ],
        {
          code: "hook.push-disconnected",
          metadata: () => ({ event, payload }),
          context: { attribution: "network" },
        },
      );
      return Promise.reject(
        new Error("unable to push hook event. LiveView not connected"),
      );
    }

    const refGenerator = () =>
      this.putRef([{ el, loading: true, lock: true }], event, "hook", {
        payload,
        target: targetCtx,
      });

    return this.pushWithReply(refGenerator, "event", {
      type: "hook",
      event: event,
      value: payload,
      cid: this.closestComponentID(targetCtx),
    }).then((result) => {
      if (result.type === "error") {
        throw new Error("Failed to push hook event: " + result.error);
      }
      return { reply: result.reply, ref: result.ref! };
    });
  }

  extractMeta(el, meta, value) {
    const prefix = this.binding("value-");
    for (let i = 0; i < el.attributes.length; i++) {
      if (!meta) {
        meta = {};
      }
      const name = el.attributes[i].name;
      if (name.startsWith(prefix)) {
        meta[name.replace(prefix, "")] = el.getAttribute(name);
      }
    }
    if (el.value !== undefined && !(el instanceof HTMLFormElement)) {
      if (!meta) {
        meta = {};
      }
      meta.value = el.value;

      if (
        el.tagName === "INPUT" &&
        CHECKABLE_INPUTS.indexOf(el.type) >= 0 &&
        !el.checked
      ) {
        delete meta.value;
      }
    }
    if (value) {
      if (!meta) {
        meta = {};
      }
      for (const key in value) {
        meta[key] = value[key];
      }
    }
    return meta;
  }

  serializeForm(
    form: HTMLFormElement,
    opts: { [key: string]: any } = {},
    onlyNames: string[] = [],
  ) {
    const { submitter } = opts;

    // We must inject the submitter in the order that it exists in the DOM
    // relative to other inputs. For example, for checkbox groups, the order must be maintained.
    let injectedElement;
    if (submitter && submitter.name) {
      const input = document.createElement("input");
      input.type = "hidden";
      // set the form attribute if the submitter has one;
      // this can happen if the element is outside the actual form element
      const formId = submitter.getAttribute("form");
      if (formId) {
        input.setAttribute("form", formId);
      }
      input.name = submitter.name;
      input.value = submitter.value;
      submitter.parentElement.insertBefore(input, submitter);
      injectedElement = input;
    }

    const formData = new FormData(form);
    const toRemove: string[] = [];

    formData.forEach((val, key, _index) => {
      if (val instanceof File) {
        toRemove.push(key);
      }
    });

    // Cleanup after building fileData
    toRemove.forEach((key) => formData.delete(key));

    const params = new URLSearchParams();

    const { inputsUnused, onlyHiddenInputs } = Array.from(form.elements).reduce(
      (acc, input) => {
        if (!DOM.isFormAssociated(input)) {
          return acc;
        }

        const { inputsUnused, onlyHiddenInputs } = acc;
        const key = input.name;
        if (!key) {
          return acc;
        }

        if (inputsUnused[key] === undefined) {
          inputsUnused[key] = true;
        }
        if (onlyHiddenInputs[key] === undefined) {
          onlyHiddenInputs[key] = true;
        }

        const inputSkipUnusedField = input.hasAttribute(
          this.binding(PHX_NO_UNUSED_FIELD),
        );

        const isUsed =
          DOM.private(input, PHX_HAS_FOCUSED) ||
          DOM.private(input, PHX_HAS_SUBMITTED) ||
          inputSkipUnusedField;

        const isHidden = input.type === "hidden";
        inputsUnused[key] = inputsUnused[key] && !isUsed;
        onlyHiddenInputs[key] = onlyHiddenInputs[key] && isHidden;

        return acc;
      },
      { inputsUnused: {}, onlyHiddenInputs: {} },
    );

    const formSkipUnusedFields = form.hasAttribute(
      this.binding(PHX_NO_UNUSED_FIELD),
    );

    for (const [key, val] of formData.entries()) {
      if (onlyNames.length === 0 || onlyNames.indexOf(key) >= 0) {
        const isUnused = inputsUnused[key];
        const hidden = onlyHiddenInputs[key];
        const skipUnusedCheck = formSkipUnusedFields;

        if (
          !skipUnusedCheck &&
          isUnused &&
          !(submitter && submitter.name == key) &&
          !hidden
        ) {
          params.append(prependFormDataKey(key, "_unused_"), "");
        }
        if (typeof val === "string") {
          params.append(key, val);
        }
      }
    }

    // remove the injected element again
    // (it would be removed by the next dom patch anyway, but this is cleaner)
    if (submitter && injectedElement) {
      submitter.parentElement.removeChild(injectedElement);
    }

    return params.toString();
  }

  pushEvent(
    type,
    el,
    targetCtx,
    phxEvent,
    meta,
    opts: { [key: string]: any } = {},
    onReply?,
  ) {
    this.pushWithReply(
      (maybePayload?) =>
        this.putRef([{ el, loading: true, lock: true }], phxEvent, type, {
          ...opts,
          payload: maybePayload?.payload,
        }),
      "event",
      {
        type: type,
        event: phxEvent,
        value: this.extractMeta(el, meta, opts.value),
        cid: this.targetComponentID(el, targetCtx, opts),
      },
    ).then((result) => {
      if (result.type === "ok") {
        onReply && onReply(result.reply);
      } else {
        this.logError(
          "event.push-failed",
          "Failed to push event",
          {
            error: result.error,
            type,
            phxEvent,
            el,
          },
          result.context,
        );
      }
    });
  }

  pushFileProgress(fileEl, entryRef, progress, onReply = function () {}) {
    this.liveSocket.withinOwners(fileEl.form, (view, targetCtx) => {
      view
        .pushWithReply(null, "progress", {
          event: fileEl.getAttribute(view.binding(PHX_PROGRESS)),
          ref: fileEl.getAttribute(PHX_UPLOAD_REF),
          entry_ref: entryRef,
          progress: progress,
          cid: view.targetComponentID(fileEl.form, targetCtx),
        })
        .then((result) => {
          if (result.type === "ok") {
            onReply();
          } else {
            view.logError(
              "upload.progress-push-failed",
              "Failed to push file progress",
              { error: result.error, fileEl, entryRef, progress },
              result.context,
            );
          }
        });
    });
  }

  pushInput(inputEl, targetCtx, forceCid, phxEvent, opts, callback?) {
    if (!inputEl.form) {
      throw new Error("form events require the input to be inside a form");
    }

    let uploads;
    const cid = isCid(forceCid)
      ? forceCid
      : this.targetComponentID(inputEl.form, targetCtx, opts);
    const refGenerator = (maybePayload?) => {
      return this.putRef(
        [
          { el: inputEl, loading: true, lock: true },
          { el: inputEl.form, loading: true, lock: true },
        ],
        phxEvent,
        "change",
        { ...opts, payload: maybePayload?.payload },
      );
    };
    let formData;
    const meta = this.extractMeta(inputEl.form, {}, opts.value);
    const serializeOpts: { submitter?: HTMLButtonElement } = {};
    if (inputEl instanceof HTMLButtonElement) {
      serializeOpts.submitter = inputEl;
    }
    if (inputEl.getAttribute(this.binding("change"))) {
      formData = this.serializeForm(inputEl.form, serializeOpts, [
        inputEl.name,
      ]);
    } else {
      formData = this.serializeForm(inputEl.form, serializeOpts);
    }
    if (
      DOM.isUploadInput(inputEl) &&
      inputEl.files &&
      inputEl.files.length > 0
    ) {
      LiveUploader.trackFiles(inputEl, Array.from(inputEl.files));
    }
    uploads = LiveUploader.serializeUploads(inputEl);

    const event = {
      type: "form",
      event: phxEvent,
      value: formData,
      meta: {
        // no target was implicitly sent as "undefined" in LV <= 1.0.5, therefore
        // we have to keep it. In 1.0.6 we switched from passing meta as URL encoded data
        // to passing it directly in the event, but the JSON encode would drop keys with
        // undefined values.
        _target: opts._target || "undefined",
        ...meta,
      },
      uploads: uploads,
      cid: cid,
    };
    this.pushWithReply(refGenerator, "event", event).then((result) => {
      if (result.type === "ok") {
        if (DOM.isUploadInput(inputEl) && DOM.isAutoUpload(inputEl)) {
          // the element could be inside a locked parent for other unrelated changes;
          // we can only start uploads when the tree is unlocked and the
          // necessary data attributes are set in the real DOM
          ElementRef.onUnlock(inputEl, () => {
            if (LiveUploader.filesAwaitingPreflight(inputEl).length > 0) {
              const [ref, _els] = refGenerator();
              this.undoRefs(ref, phxEvent, [inputEl.form]);
              this.uploadFiles(
                inputEl.form,
                phxEvent,
                targetCtx,
                (_uploads) => {
                  callback && callback(result.resp);
                  this.triggerAwaitingSubmit(inputEl.form);
                  this.undoRefs(ref, phxEvent);
                },
                // the change event itself was delivered, so there is no
                // submit to report; only release the form
                () => this.undoRefs(ref, phxEvent),
              );
            }
          });
        } else {
          callback && callback(result.resp);
        }
      } else {
        this.logError(
          "event.input-push-failed",
          "Failed to push input event",
          {
            error: result.error,
            inputEl,
            phxEvent,
          },
          result.context,
        );
      }
    });
  }

  triggerAwaitingSubmit(formEl) {
    const awaitingSubmit = this.getScheduledSubmit(formEl);
    if (awaitingSubmit) {
      const [_el, _ref, _opts, callback] = awaitingSubmit;
      this.cancelSubmit(formEl);
      callback();
    }
  }

  getScheduledSubmit(formEl) {
    return this.formSubmits.find(([el, _ref, _opts, _callback]) =>
      el.isSameNode(formEl),
    );
  }

  scheduleSubmit(formEl, ref, opts, callback, phxEvent) {
    if (this.getScheduledSubmit(formEl)) {
      return true;
    }
    this.formSubmits.push([formEl, ref, opts, callback, phxEvent]);
  }

  // a submit is intentionally dropped when its uploads cannot complete, but
  // without a signal the click looks like a no-op to the developer, so we
  // emit a debug diagnostic naming the uploads and why the submit was not sent
  logBlockedSubmit(
    formEl,
    phxEvent,
    reason: BlockedSubmitReason,
    inputs,
    scheduled = false,
  ) {
    const uploads = inputs.map((input) => input.name);
    const what = scheduled ? `scheduled ${phxEvent}` : phxEvent;
    this.log(
      "upload",
      () => [
        `${what} not sent (${reason}): ${uploads.join(", ")}`,
        { reason, uploads },
      ],
      {
        code: "upload.submit-blocked",
        metadata: () => ({
          event: phxEvent,
          reason,
          uploads,
          scheduled,
          formEl,
        }),
      },
    );
  }

  // cancels the submit scheduled while uploads were in progress, if any, and
  // undoes its refs. `blocked` says why the submit is dropped for good; it is
  // omitted when the scheduled submit is dequeued to be sent (see
  // triggerAwaitingSubmit)
  cancelSubmit(
    formEl,
    blocked?: { reason: BlockedSubmitReason; inputs: HTMLInputElement[] },
  ) {
    this.formSubmits = this.formSubmits.filter(
      ([el, ref, _opts, _callback, phxEvent]) => {
        if (el.isSameNode(formEl)) {
          if (blocked) {
            this.logBlockedSubmit(
              formEl,
              phxEvent,
              blocked.reason,
              blocked.inputs,
              true,
            );
          }
          this.undoRefs(ref, phxEvent);
          return false;
        } else {
          return true;
        }
      },
    );
  }

  disableForm(formEl: HTMLFormElement, phxEvent: string, opts = {}) {
    const filterIgnored = (el) => {
      const userIgnored = closestPhxBinding(
        el,
        `${this.binding(PHX_UPDATE)}=ignore`,
        el.form,
      );
      return !(
        userIgnored || closestPhxBinding(el, "data-phx-update=ignore", el.form)
      );
    };
    const filterDisables = (el) => {
      return el.hasAttribute(this.binding(PHX_DISABLE_WITH));
    };
    const filterButton = (el): el is HTMLButtonElement =>
      el.tagName == "BUTTON";

    const filterInput = (el): el is HTMLInputElement | HTMLTextAreaElement =>
      ["INPUT", "TEXTAREA"].includes(el.tagName);

    const formElements = Array.from(formEl.elements);
    const disables = formElements.filter(filterDisables);
    const buttons = formElements.filter(filterButton).filter(filterIgnored);
    const inputs = formElements.filter(filterInput).filter(filterIgnored);

    buttons.forEach((button) => {
      button.setAttribute(PHX_DISABLED, button.disabled.toString());
      button.disabled = true;
    });
    inputs.forEach((input) => {
      input.setAttribute(PHX_READONLY, input.readOnly.toString());
      input.readOnly = true;
      if (input instanceof HTMLInputElement && input.files) {
        input.setAttribute(PHX_DISABLED, input.disabled.toString());
        input.disabled = true;
      }
    });
    const formEls = disables
      .concat(buttons)
      .concat(inputs)
      .map((el) => {
        return { el, loading: true, lock: true };
      });

    // we reverse the order so form children are already locked by the time
    // the form is locked
    const els = [
      { el: formEl, loading: true, lock: false },
      ...formEls,
    ].reverse();
    return this.putRef(els, phxEvent, "submit", opts);
  }

  pushFormSubmit(formEl, targetCtx, phxEvent, submitter, opts, onReply) {
    const refGenerator = (maybePayload?) =>
      this.disableForm(formEl, phxEvent, {
        ...opts,
        form: formEl,
        payload: maybePayload?.payload,
        submitter: submitter,
      });
    // store the submitter in the form element in order to trigger it
    // for phx-trigger-action
    DOM.putPrivate(formEl, "submitter", submitter);
    const cid = this.targetComponentID(formEl, targetCtx);
    const inputsWithErrors = LiveUploader.inputsWithUploadErrors(formEl);
    if (inputsWithErrors.length > 0) {
      this.logBlockedSubmit(formEl, phxEvent, "entry-errors", inputsWithErrors);
      // a submit scheduled earlier is dropped for the same reason
      return this.cancelSubmit(formEl);
    } else if (LiveUploader.hasUploadsInProgress(formEl)) {
      const [ref, _els] = refGenerator();
      const push = () =>
        this.pushFormSubmit(
          formEl,
          targetCtx,
          phxEvent,
          submitter,
          opts,
          onReply,
        );
      return this.scheduleSubmit(formEl, ref, opts, push, phxEvent);
    } else if (LiveUploader.inputsAwaitingPreflight(formEl).length > 0) {
      const [ref, els] = refGenerator();
      const proxyRefGen = () => [ref, els, opts];
      const onBlocked = (reason: BlockedSubmitReason, inputs) => {
        this.logBlockedSubmit(formEl, phxEvent, reason, inputs);
        this.undoRefs(ref, phxEvent);
      };
      this.uploadFiles(
        formEl,
        phxEvent,
        targetCtx,
        (_uploads) => {
          // entries can still be awaiting a preflight once the uploads are done,
          // in which case the phx-submit cannot be completed
          const awaitingPreflight =
            LiveUploader.inputsAwaitingPreflight(formEl);
          if (awaitingPreflight.length > 0) {
            return onBlocked("awaiting-preflight", awaitingPreflight);
          }
          const meta = this.extractMeta(formEl, {}, opts.value);
          const formData = this.serializeForm(formEl, { submitter });
          this.pushWithReply(proxyRefGen, "event", {
            type: "form",
            event: phxEvent,
            value: formData,
            meta: meta,
            cid: cid,
          }).then((result) => {
            if (result.type === "ok") {
              onReply(result.resp);
            } else {
              this.logError(
                "event.submit-push-failed",
                "Failed to push form submit",
                {
                  error: result.error,
                  phxEvent,
                  formEl,
                },
                result.context,
              );
            }
          });
        },
        onBlocked,
      );
    } else if (!(
      formEl.hasAttribute(PHX_REF_SRC) &&
      formEl.classList.contains("phx-submit-loading")
    )) {
      const meta = this.extractMeta(formEl, {}, opts.value);
      const formData = this.serializeForm(formEl, { submitter });
      this.pushWithReply(refGenerator, "event", {
        type: "form",
        event: phxEvent,
        value: formData,
        meta: meta,
        cid: cid,
      }).then((result) => {
        if (result.type === "ok") {
          onReply(result.resp);
        } else {
          this.logError(
            "event.submit-push-failed",
            "Failed to push form submit",
            {
              error: result.error,
              phxEvent,
              formEl,
            },
            result.context,
          );
        }
      });
    }
  }

  // onComplete is called once the uploads of every input are done; onBlocked
  // is called instead when a preflight was rejected or failed, or an upload
  // failed, with the reason and the inputs involved. The caller is responsible
  // for releasing the form. When inputs are blocked for different reasons, the
  // first reason seen is reported with its inputs; the others have their own
  // logs.
  uploadFiles(
    formEl,
    phxEvent,
    targetCtx,
    onComplete,
    onBlocked: (
      reason: BlockedSubmitReason,
      inputs: HTMLInputElement[],
    ) => void,
  ) {
    const joinCountAtUpload = this.joinCount;
    const inputEls = LiveUploader.activeFileInputs(formEl);
    let numFileInputsInProgress = inputEls.length;
    const blocked: {
      reason: BlockedSubmitReason;
      inputs: HTMLInputElement[];
    }[] = [];
    const inputBlocked = (reason: BlockedSubmitReason, inputEl) => {
      const group = blocked.find((b) => b.reason === reason);
      if (group) {
        group.inputs.push(inputEl);
      } else {
        blocked.push({ reason, inputs: [inputEl] });
      }
    };
    // called once per input, when its uploads are done or could not start
    const inputDone = () => {
      numFileInputsInProgress--;
      if (numFileInputsInProgress > 0) {
        return;
      }
      if (blocked.length > 0) {
        this.cancelSubmit(formEl, blocked[0]);
        onBlocked(blocked[0].reason, blocked[0].inputs);
      } else {
        onComplete();
      }
    };

    // get each file input
    inputEls.forEach((inputEl) => {
      const uploader = new LiveUploader(inputEl, this, () => {
        this.activeUploaders.delete(uploader);
        if (uploader.entries().some((entry) => entry.isErrored())) {
          inputBlocked("upload-failed", inputEl);
        }
        inputDone();
      });
      this.activeUploaders.add(uploader);

      const entries = uploader
        .entries()
        .map((entry) => entry.toPreflightPayload());

      if (entries.length === 0) {
        this.activeUploaders.delete(uploader);
        inputDone();
        return;
      }

      const payload = {
        ref: inputEl.getAttribute(PHX_UPLOAD_REF),
        entries: entries,
        cid: this.targetComponentID(inputEl.form, targetCtx),
      };

      this.log("upload", () => ["sending preflight request", payload], {
        code: "upload.preflight-request",
        metadata: () => ({ payload }),
      });

      this.pushWithReply(null, "allow_upload", payload).then((result) => {
        if (result.type === "ok") {
          this.log("upload", () => ["got preflight response", result.resp], {
            code: "upload.preflight-response",
            metadata: () => ({ response: result.resp }),
          });
          // the preflight will reject entries beyond the max entries
          // so we error and cancel entries on the client that are missing from the response
          uploader.entries().forEach((entry) => {
            if (result.resp.entries && !result.resp.entries[entry.ref]) {
              this.handleFailedEntryPreflight(
                entry.ref,
                "failed preflight",
                uploader,
              );
            }
          });
          // for auto uploads, we may have an empty entries response from the server
          // for form submits that contain invalid entries
          if (
            result.resp.error ||
            Object.keys(result.resp.entries).length === 0
          ) {
            const errors = result.resp.error || [];
            errors.map(([entry_ref, reason]) => {
              this.handleFailedEntryPreflight(entry_ref, reason, uploader);
            });
            this.activeUploaders.delete(uploader);
            inputBlocked("preflight-rejected", inputEl);
            inputDone();
          } else {
            const onError = (callback) => {
              this.channel.onError(() => {
                if (this.joinCount === joinCountAtUpload) {
                  callback();
                }
              });
            };
            uploader.initAdapterUpload(result.resp, onError, this.liveSocket);
          }
        } else {
          // the entries are cancelled so that they are preflighted again on
          // the next attempt instead of staying marked as in progress
          uploader.cancel();
          this.activeUploaders.delete(uploader);
          this.logError(
            "upload.push-failed",
            "Failed to push upload",
            {
              error: result.error,
              phxEvent,
              formEl,
            },
            result.context,
          );
          inputBlocked("preflight-failed", inputEl);
          inputDone();
        }
      });
    });
  }

  handleFailedEntryPreflight(uploadRef, reason, uploader) {
    if (uploader.isAutoUpload()) {
      // uploadRef may be top level upload config ref or entry ref
      const entry = uploader
        .entries()
        .find((entry) => entry.ref === uploadRef.toString());
      if (entry) {
        entry.cancel();
      }
    } else {
      uploader.entries().map((entry) => entry.cancel());
    }
    this.log("upload", () => [`error for entry ${uploadRef}`, reason], {
      code: "upload.preflight-rejected",
      metadata: () => ({ uploadRef, reason }),
    });
  }

  dispatchUploads(targetCtx, name, filesOrBlobs) {
    const targetElement = this.targetCtxElement(targetCtx) || this.el;
    const inputs = DOM.findUploadInputs(targetElement).filter(
      (el) => el.name === name,
    );
    if (inputs.length === 0) {
      this.logError(
        "upload.input-not-found",
        `no live file inputs found matching the name "${name}"`,
        { name },
        { attribution: "app" },
      );
    } else if (inputs.length > 1) {
      this.logError(
        "upload.duplicate-input",
        `duplicate live file inputs found matching the name "${name}"`,
        { name, inputs },
        { attribution: "app" },
      );
    } else {
      DOM.dispatchEvent(inputs[0], PHX_TRACK_UPLOADS, {
        detail: { files: filesOrBlobs },
      });
    }
  }

  targetCtxElement(targetCtx) {
    if (isCid(targetCtx)) {
      const target = DOM.findComponent(this.id, targetCtx);
      return target;
    } else if (targetCtx) {
      return targetCtx;
    } else {
      return null;
    }
  }

  pushFormRecovery(
    oldForm: HTMLFormElement,
    newForm: HTMLFormElement,
    templateDom: Element | DocumentFragment,
    callback: () => void,
  ) {
    // we are only recovering forms inside the current view, therefore it is safe to
    // skip withinOwners here and always use this when referring to the view
    const phxChange = this.binding("change");
    const phxTarget = newForm.getAttribute(this.binding("target")) || newForm;
    const phxEvent =
      newForm.getAttribute(this.binding(PHX_AUTO_RECOVER)) ||
      newForm.getAttribute(this.binding("change"));
    const inputs = Array.from(oldForm.elements).filter(
      (el) =>
        DOM.isFormAssociated(el) && el.name && !el.hasAttribute(phxChange),
    ) as Array<FormInputLike>;
    if (inputs.length === 0) {
      callback();
      return;
    }

    // we must clear tracked uploads before recovery as they no longer have valid refs
    inputs.forEach(
      (input) =>
        input.hasAttribute(PHX_UPLOAD_REF) && LiveUploader.clearFiles(input),
    );
    // pushInput assumes that there is a source element that initiated the change;
    // because this is not the case when we recover forms, we provide the first input we find
    const input = inputs.find((el) => el.type !== "hidden") || inputs[0];

    // in the case that there are multiple targets, we count the number of pending recovery events
    // and only call the callback once all events have been processed
    let pending = 0;
    // withinTargets(phxTarget, callback, dom, viewEl)
    this.withinTargets(
      phxTarget,
      (targetView, targetCtx) => {
        const cid = this.targetComponentID(newForm, targetCtx);
        pending++;
        let e = new CustomEvent("phx:form-recovery", {
          detail: { sourceElement: oldForm },
        });
        JS.exec(e, "change", phxEvent, this, input, [
          "push",
          {
            _target: input.name,
            targetView,
            targetCtx,
            newCid: cid,
            callback: () => {
              pending--;
              if (pending === 0) {
                callback();
              }
            },
          },
        ]);
      },
      templateDom,
    );
  }

  pushLinkPatch(e, href, targetEl, callback) {
    href = resolveURL(href);
    const linkRef = this.liveSocket.setPendingLink(href);
    // only add loading states if event is trusted (it was triggered by user, such as click) and
    // it's not a forward/back navigation from popstate
    const loading = e.isTrusted && e.type !== "popstate";
    const refGen = targetEl
      ? () =>
          this.putRef(
            [{ el: targetEl, loading: loading, lock: true }],
            null,
            "click",
          )
      : null;
    const fallback = () =>
      this.liveSocket.redirect(window.location.href, null, null);

    this.pushWithReply(refGen, "live_patch", { url: href }).then((result) => {
      if (result.type === "ok") {
        this.liveSocket.requestDOMUpdate(() => {
          if (result.resp.link_redirect) {
            this.liveSocket.replaceMain(href, null, callback, linkRef);
          } else if (result.resp.redirect) {
            // handled by bindChannel
            return;
          } else {
            if (this.liveSocket.commitPendingLink(linkRef)) {
              this.href = href;
            }
            this.applyPendingUpdates();
            callback && callback(linkRef);
          }
        });
      } else {
        fallback();
      }
    });
  }

  getFormsForRecovery() {
    // Form recovery is complex in LiveView:
    // We want to support nested LiveViews and also provide a good user experience.
    // Therefore, when the channel rejoins, we copy all forms that are eligible for
    // recovery to be able to access them later.
    // Why do we need to copy them? Because when the main LiveView joins, any forms
    // in nested LiveViews would be lost.
    //
    // We should rework this in the future to serialize the form payload here
    // instead of cloning the DOM nodes, but making this work correctly is tedious,
    // as sending the correct form payload relies on JS.push to extract values
    // from JS commands (phx-change={JS.push("event", value: ..., target: ...)}),
    // as well as view.pushInput, which expects DOM elements.

    if (this.joinCount === 0) {
      return {};
    }

    const phxChange = this.binding("change");

    return DOM.all(
      document,
      `#${CSS.escape(this.id)} form[${phxChange}], [${PHX_TELEPORTED_REF}="${CSS.escape(this.id)}"] form[${phxChange}]`,
    )
      .filter((form) => form instanceof HTMLFormElement)
      .filter((form) => form.id)
      .filter((form) => form.elements.length > 0)
      .filter(
        (form) =>
          form.getAttribute(this.binding(PHX_AUTO_RECOVER)) !== "ignore",
      )
      .map((form) => {
        // We need to clone the whole form, as relying on form.elements can lead to
        // situations where we have
        //
        //   <form><fieldset disabled><input name="foo" value="bar"></fieldset></form>
        //
        // and form.elements returns both the fieldset and the input separately.
        // Because the fieldset is disabled, the input should NOT be sent though.
        // We can only reliably serialize the form by cloning it fully.
        const clonedForm = form.cloneNode(true) as HTMLFormElement;
        // we call morphdom to copy any special state
        // like the selected option of a <select> element;
        // any also copy over privates (which contain information about touched fields)
        morphdom(clonedForm, form, {
          onBeforeElUpdated: (fromEl, toEl) => {
            DOM.copyPrivates(fromEl, toEl);
            if (fromEl.getAttribute("form") === form.id && fromEl.parentNode) {
              // In case the form contains an element with form="id" pointing
              // to the form itself, firefox still associates the element with the
              // original form element. This is not fixed by removing the parameter,
              // instead we remove the element from the form and add it again without
              // form parameter below.
              // See: https://github.com/phoenixframework/phoenix_live_view/issues/4021
              fromEl.parentNode.removeChild(fromEl);
              return false;
            }
            return true;
          },
        });
        // next up, we also need to clone any elements with form="id" parameter
        const externalElements = document.querySelectorAll(
          `[form="${CSS.escape(form.id)}"]`,
        );
        Array.from(externalElements).forEach((el) => {
          const clonedEl = el.cloneNode(true) as Element;
          morphdom(clonedEl, el);
          DOM.copyPrivates(clonedEl, el);
          // See https://github.com/phoenixframework/phoenix_live_view/issues/4021
          clonedEl.removeAttribute("form");
          clonedForm.appendChild(clonedEl);
        });
        return clonedForm;
      })
      .reduce((acc, form) => {
        // acc has no prototype, so a form with the id "__proto__" becomes a key
        acc[form.id] = form;
        return acc;
      }, Object.create(null));
  }

  private componentSelector(cid?: number): string {
    return cid !== undefined
      ? `[${PHX_VIEW_REF}="${this.id}"][${PHX_COMPONENT}="${cid}"]`
      : `[${PHX_VIEW_REF}="${this.id}"][${PHX_COMPONENT}]`;
  }

  private collectCIDs(els: Element[], into = new Set<number>()): Set<number> {
    for (const el of els) {
      const cid = this.componentID(el);
      if (cid !== null) into.add(cid);
    }
    return into;
  }

  private collectPresentCIDs(): Set<number> {
    const selector = this.componentSelector();
    const cids = this.collectCIDs(DOM.all(document, selector));
    if (this.clone) this.collectCIDs(this.clone.all(selector), cids);
    else if (!this.el.isConnected)
      this.collectCIDs(DOM.all(this.el, selector), cids);
    return this.collectCIDs(this.parkedElements(selector), cids);
  }

  // On the server, rendering a component clears its deletion mark (diff.ex),
  // so `cids_destroyed` from an earlier `cids_will_destroy` will ignore it.
  // If a diff rendered a component that already has a pending destruction
  // report (in either phase) — or a newly rendered child under such a parent —
  // and it is still absent, re-report it so it does not leak on the server.
  // Never start destruction for a never-removed CID (e.g. one still referenced
  // inside `phx-update="ignore"`).
  private reReportAbsentDiffCIDs(
    diff,
    cids: number[],
    prevReports: Map<number, symbol>,
    prevDestroying: Set<number>,
  ) {
    if (
      (prevReports.size === 0 && prevDestroying.size === 0) ||
      cids.length === 0
    )
      return;
    const diffCIDSet = new Set(cids);
    const destroying = new Set<number>();
    const addChildCIDs = (node: any) => {
      if (typeof node === "number") {
        if (diffCIDSet.has(node) && !destroying.has(node)) {
          destroying.add(node);
          const childDiff = this.rendered!.getComponent(diff, node);
          if (childDiff) addChildCIDs(childDiff);
        }
      } else if (Array.isArray(node)) {
        for (const item of node) addChildCIDs(item);
      } else if (node && typeof node === "object") {
        for (const [key, val] of Object.entries(node)) {
          if (
            key === "s" ||
            key === "r" ||
            key === "p" ||
            key === "kc" ||
            key === "stream"
          )
            continue;
          addChildCIDs(val);
        }
      }
    };
    for (const cid of cids) {
      if (prevReports.has(cid) || prevDestroying.has(cid)) {
        destroying.add(cid);
        const compDiff = this.rendered!.getComponent(diff, cid);
        if (compDiff) addChildCIDs(compDiff);
      }
    }
    if (destroying.size === 0) return;

    const present = destroying.size >= 2 ? this.collectPresentCIDs() : null;
    const toReport: number[] = [];
    for (const cid of destroying) {
      const isPresent = present ? present.has(cid) : this.hasComponent(cid);
      if (isPresent) continue;
      // Do not duplicate a fresh report already sent during this update.
      const current = this.destroyReports.get(cid);
      if (current && current !== prevReports.get(cid)) continue;
      toReport.push(cid);
    }
    if (toReport.length > 0) {
      this.maybePushComponentsDestroyed(toReport);
    }
  }

  private clearDestroyReports() {
    this.destroyReports.clear();
    this.destroyingCIDs.clear();
    this.ignoredRemovals.clear();
    this.skippedComponents = false;
  }

  // A component can wait in the copy until a lock is released, or sit inside
  // a parked child LiveView before its first diff creates a copy.
  private hasComponent(cid: number): boolean {
    return !!(
      DOM.findComponent(this.id, cid) ||
      this.clone?.findComponent(cid) ||
      (!this.clone &&
        !this.el.isConnected &&
        DOM.findComponent(this.id, cid, this.el)) ||
      this.parkedElements(this.componentSelector(cid)).length
    );
  }

  // A component kept visible behind a lock or fade was not patched with
  // newer children, so its removed DOM does not contain them. Expand with
  // children recorded in `Rendered` so parent and children are reported
  // together when the parent actually leaves (never before it, since the
  // server only revives children of a marked parent in diff.ex).
  private withRenderedChildren(
    cids: number[],
    present?: (cid: number) => boolean,
    includeView = false,
  ): number[] {
    if (cids.length === 0 && !includeView) return cids;
    const components = this.rendered?.get()[COMPONENTS];
    if (!components) return cids;
    const all = new Set<number>(cids);
    const walk = (node: any) => {
      if (typeof node === "number") {
        if (!all.has(node) && components[node] && !present?.(node)) {
          all.add(node);
          walk(components[node]);
        }
      } else if (Array.isArray(node)) {
        for (const item of node) walk(item);
      } else if (node && typeof node === "object") {
        for (const key in node) {
          if (
            key === COMPONENTS ||
            key === "s" ||
            key === "r" ||
            key === "p" ||
            key === "kc" ||
            key === "stream"
          )
            continue;
          walk(node[key]);
        }
      }
    };
    if (includeView) walk(this.rendered!.get());
    for (const cid of cids) {
      if (components[cid]) walk(components[cid]);
    }
    return all.size === cids.length ? cids : Array.from(all);
  }

  // Most ignored elements only contain client-side content. Remember if
  // this view ever skipped a component or a portal inside one of them.
  noteIgnoredContent(toEl: Element) {
    if (!this.skippedComponents && toEl.firstElementChild) {
      this.skippedComponents = !!toEl.querySelector(
        `[${PHX_COMPONENT}],template[${PHX_PORTAL}]`,
      );
    }
  }

  // An ignored region can reference a CID in `Rendered` without ever mounting
  // its element. Recheck on confirmation in case placement moved during the
  // `cids_will_destroy` handshake.
  private excludeIgnoredReferences(
    cids: number[],
    present: Set<number> | null,
  ): number[] {
    if (!cids.length || !this.skippedComponents) return cids;
    const selector = `[${this.binding(PHX_UPDATE)}="ignore"],[data-phx-update="ignore"]`;
    const roots = this.clone
      ? this.clone.roots()
      : [this.portalElementIds.size ? document : this.el];
    const hasIgnored = roots.some(
      (root) =>
        (root instanceof Element && root.matches(selector)) ||
        !!root.querySelector(selector),
    );
    // A parent removed from the copy can still own an ignored child until
    // it leaves the page. Check its rendered references during that wait.
    if (!hasIgnored && !this.clone?.waitingForRemoval.size) return cids;

    // Include visible components as starting points because `Rendered` frees
    // stream entries after each patch, while the global component cache still
    // holds removed components and must not count as a placement itself.
    const active = present ?? this.collectPresentCIDs();
    const referenced = new Set(
      this.withRenderedChildren([...active], undefined, true),
    );
    return cids.filter((cid) => {
      if (!referenced.has(cid)) return true;
      // The next render might place this component back on the page. A skip
      // marker has no existing element to reuse, and rendering consumes the
      // reset, so renew it on every patch while the reference stays hidden.
      this.rendered!.resetRender(cid);
      this.ignoredRemovals.add(cid);
      return false;
    });
  }

  maybePushComponentsDestroyed(destroyedCIDs) {
    // Only expand absent parents. A child inside `phx-update="ignore"` can be
    // absent from both DOMs while its still-present parent references it.
    let present = destroyedCIDs.length >= 2 ? this.collectPresentCIDs() : null;
    const absent = destroyedCIDs.filter((cid) =>
      present ? !present.has(cid) : !this.hasComponent(cid),
    );
    let willDestroyCIDs = this.withRenderedChildren(absent, (cid) => {
      present ??= this.collectPresentCIDs();
      return present.has(cid);
    });

    willDestroyCIDs = this.excludeIgnoredReferences(willDestroyCIDs, present);

    const onError = (result, cids) => {
      if (!this.isDestroyed()) {
        this.logError(
          "component.destroy-push-failed",
          "Failed to push components destroyed",
          { error: result.error, cids },
          result.context,
        );
      }
    };

    if (willDestroyCIDs.length > 0) {
      // we must reset the render change tracking for cids that
      // could be added back from the server so we don't skip them
      willDestroyCIDs.forEach((cid) => this.rendered!.resetRender(cid));

      const report = Symbol();
      willDestroyCIDs.forEach((cid) => {
        this.destroyReports.set(cid, report);
        this.destroyingCIDs.add(cid);
        this.ignoredRemovals.delete(cid);
        this.clone?.waitingForRemoval.delete(cid);
      });
      // Return the cids that no later cids_will_destroy message reported again,
      // and forget their report.
      const takeLatest = () =>
        willDestroyCIDs.filter((cid) => {
          if (this.destroyReports.get(cid) !== report) return false;
          this.destroyReports.delete(cid);
          return true;
        });

      this.pushWithReply(null, "cids_will_destroy", {
        cids: willDestroyCIDs,
      }).then((result) => {
        if (result.type === "ok") {
          // we must wait for pending transitions to complete before determining
          // if the cids were added back to the DOM in the meantime (#3139)
          this.liveSocket.requestDOMUpdate(() => {
            // See if any of the cids we wanted to destroy were added back,
            // if they were added back, we don't actually destroy them.
            //
            // If we reported a cid again in the meantime, the server may have
            // rendered the component in between, and the reply with that render
            // may not have arrived yet. The DOM cannot tell us if the component
            // is gone, so we skip the cid and let the later message decide (#4543).
            //
            // A component can also be in the clone of a locked element, which
            // replaces the element when the lock is released (#4546).
            const latest = takeLatest();
            const stillPresent =
              latest.length >= 2 ? this.collectPresentCIDs() : null;
            let completelyDestroyCIDs = latest.filter((cid) =>
              stillPresent ? !stillPresent.has(cid) : !this.hasComponent(cid),
            );

            completelyDestroyCIDs = this.excludeIgnoredReferences(
              completelyDestroyCIDs,
              stillPresent,
            );
            const destroyingSet = new Set(completelyDestroyCIDs);
            for (const cid of latest) {
              if (!destroyingSet.has(cid) && !this.destroyReports.has(cid)) {
                this.destroyingCIDs.delete(cid);
              }
            }
            if (completelyDestroyCIDs.length > 0) {
              this.pushWithReply(null, "cids_destroyed", {
                cids: completelyDestroyCIDs,
              }).then((result) => {
                completelyDestroyCIDs.forEach((cid) => {
                  if (!this.destroyReports.has(cid)) {
                    this.destroyingCIDs.delete(cid);
                  }
                });
                if (result.type === "ok") {
                  this.rendered!.pruneCIDs(result.resp.cids);
                } else {
                  onError(result, completelyDestroyCIDs);
                }
              });
            }
          });
        } else {
          takeLatest().forEach((cid) => this.destroyingCIDs.delete(cid));
          onError(result, willDestroyCIDs);
        }
      });
    }
  }

  ownsElement(el) {
    let parentViewEl = DOM.closestViewEl(el);
    return (
      el.getAttribute(PHX_PARENT_ID) === this.id ||
      (parentViewEl && parentViewEl.id === this.id) ||
      (!parentViewEl && this.isDead)
    );
  }

  submitForm(form, targetCtx, phxEvent, submitter, opts = {}) {
    DOM.putPrivate(form, PHX_HAS_SUBMITTED, true);
    const inputs = Array.from(form.elements);
    inputs.forEach((input) => DOM.putPrivate(input, PHX_HAS_SUBMITTED, true));
    this.liveSocket.blurActiveElement();
    this.pushFormSubmit(form, targetCtx, phxEvent, submitter, opts, () => {
      this.liveSocket.restorePreviouslyActiveFocus();
    });
  }

  binding(kind) {
    return this.liveSocket.binding(kind);
  }

  // phx-portal
  pushPortalElementId(id) {
    this.portalElementIds.add(id);
  }

  dropPortalElementId(id) {
    this.portalElementIds.delete(id);
  }

  destroyPortalElements() {
    // We only unload the socket if we navigate away
    // (for example for a form submit or external navigation)
    // so there's no need to remove portal elements.
    // In fact, we actually need to keep the portal elements in
    // case this is an external form submission from a teleported form.
    if (!this.liveSocket.unloaded) {
      this.portalElementIds.forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
          el.remove();
        }
      });
    }
  }
}
