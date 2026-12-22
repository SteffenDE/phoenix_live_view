import {
  COMPONENTS,
  PHX_COMPONENT,
  PHX_SKIP,
  PHX_STREAM_REF,
  PHX_UPDATE,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";
import { simulateStream, type StreamOp } from "./stream";
import type View from "./view";
import type ViewClone from "./view_clone";

/**
 * Tracks LiveComponent CID reachability, destruction batching/reporting
 * (`cids_will_destroy` -> `cids_destroyed`), and CIDs anchored inside
 * `phx-update="ignore"` elements, ignored streams, or plain `<template>`s.
 * @internal
 */
export default class CIDTracker {
  // The latest in-flight `cids_will_destroy` -> `cids_destroyed` token per CID.
  readonly destroyReports = new Map<number, symbol>();
  // CIDs in `Rendered` with no DOM placement that are still kept alive by a
  // `Rendered` reference (e.g. inside `phx-update="ignore"` or under a locked
  // or fading parent). Re-evaluated on subsequent updates until mounted or dead.
  private unmountedAlive = new Set<number>();
  // Performance hint: true once any ignored patch skipped a component or portal.
  private skippedComponents = false;
  // Active per-update/per-unlock batch of candidate removed CIDs so reachability
  // runs once on the settled DOM instead of on intermediate states.
  private pendingRemovalCIDs: Set<number> | null = null;
  private pendingDiffCIDs: Set<number> | null = null;

  constructor(private view: View) {}

  clear() {
    this.destroyReports.clear();
    this.unmountedAlive.clear();
    this.skippedComponents = false;
  }

  selector(cid?: number): string {
    return cid !== undefined
      ? `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}="${cid}"]`
      : `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
  }

  collect(els: Element[], into = new Set<number>()): Set<number> {
    for (const el of els) {
      const cid = this.view.componentID(el);
      if (cid !== null) into.add(cid);
    }
    return into;
  }

  idsIn(elements: Array<Element>, includePortals = false): Array<number> {
    const selector = this.selector();
    const cids = new Set<number>();
    const collectFrom = (root: Element | DocumentFragment) => {
      if (
        root instanceof Element &&
        root.getAttribute(PHX_VIEW_REF) === this.view.id
      ) {
        this.collect([root], cids);
      }
      if (root.firstElementChild) {
        this.collect(DOM.all(root, selector), cids);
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

  collectRemovedIgnored(parent: Element, into: Set<number>) {
    if (!this.skippedComponents) return;
    const ignoreSelector = `[${this.view.binding(PHX_UPDATE)}="ignore"],[data-phx-update="ignore"],template`;
    const ignoredEls = parent.firstElementChild
      ? DOM.all(parent, ignoreSelector)
      : [];
    ignoredEls.concat(parent).forEach((el) => {
      const stored: number[] | undefined = DOM.private(el, "ignoredCIDs");
      if (stored) stored.forEach((cid) => into.add(cid));
      const streams:
        Map<string, { cidsByRow: Map<string, number[]> }> | undefined =
        DOM.private(el, "ignoredStreams");
      if (streams) {
        for (const st of streams.values()) {
          for (const cids of st.cidsByRow.values()) {
            cids.forEach((cid) => into.add(cid));
          }
        }
      }
    });
  }

  resetRenders(elements: Element[]) {
    for (const cid of this.idsIn(elements)) {
      this.view.rendered?.resetRender(cid);
    }
  }

  // Components removed from the copy can still be visible in a locked element,
  // but must be rendered completely if the server adds them back. Also renew
  // reset for any diff CID absent from the copy (e.g. a send_update with new
  // statics that overwrote a prior reset flag while the old element stays
  // locked) and for ignored CIDs absent from the copy.
  resetAbsentInClone(clone: ViewClone, cids: number[], diffCIDs: number[]) {
    const checkCIDs = diffCIDs.length > 0 ? [...cids, ...diffCIDs] : cids;
    const presentInClone =
      checkCIDs.length >= 2
        ? this.collect(clone.all(this.selector()))
        : undefined;
    for (const cid of checkCIDs) {
      if (
        presentInClone ? !presentInClone.has(cid) : !clone.findComponent(cid)
      ) {
        this.view.rendered!.resetRender(cid);
      }
    }
    if (this.skippedComponents) {
      for (const cid of this.collectIgnored()) {
        if (!clone.findComponent(cid)) this.view.rendered!.resetRender(cid);
      }
    }
  }

  findLiveComponent(cid: number): Element | null {
    const inDoc = DOM.findComponent(this.view.id, cid);
    if (inDoc && !DOM.isFading(inDoc, this.view.id)) return inDoc;
    const inPortal = this.view.portals.findDetachedComponent(cid);
    if (inPortal && !DOM.isFading(inPortal, this.view.id)) return inPortal;
    return inDoc || inPortal;
  }

  // The page includes teleported content. Also include detached portal
  // wrappers (whose target is temporarily absent) and a detached child view's
  // own live DOM (even while `this.view.clone` exists for an internal lock).
  private placements(selector: string): Element[] {
    const els = DOM.all(document, selector);
    const detachedPortals = this.view.portals.detachedElements(selector);
    if (detachedPortals.length > 0) els.push(...detachedPortals);
    if (!this.view.el.isConnected)
      els.push(...this.view.elementsInRoots([this.view.el], selector));
    if (this.view.clone)
      return els.concat(
        this.view.clone.all(selector),
        this.view.parkedElements(selector),
      );
    return els;
  }

  private collectPresent(): Set<number> {
    return this.collect(this.placements(this.selector()));
  }

  // Batch candidate CID removals across an update or unlock so reachability
  // runs once against the final, coherent DOM (including parked/portal cleanup).
  withRemovalBatch<T>(fn: () => T, extraCIDs?: number[]): T {
    const isOuter = !this.pendingRemovalCIDs;
    const hadClone = !!this.view.clone;
    if (isOuter) {
      this.pendingRemovalCIDs = new Set();
      this.pendingDiffCIDs = null;
    }
    if (extraCIDs && extraCIDs.length > 0) {
      this.pendingDiffCIDs ??= new Set();
      for (const cid of extraCIDs) {
        this.pendingRemovalCIDs!.add(cid);
        this.pendingDiffCIDs.add(cid);
      }
    }
    let succeeded = false;
    try {
      const result = fn();
      succeeded = true;
      return result;
    } finally {
      if (isOuter) {
        const batch = this.pendingRemovalCIDs!;
        const fromDiff = this.pendingDiffCIDs;
        this.pendingRemovalCIDs = null;
        this.pendingDiffCIDs = null;
        if (succeeded) {
          if (this.unmountedAlive.size > 0) {
            for (const cid of this.unmountedAlive) batch.add(cid);
          }
          if (batch.size > 0) {
            this.pushDead(Array.from(batch), hadClone, fromDiff);
          }
        }
      }
    }
  }

  // A component can wait in the copy until a lock is released, sit inside a
  // detached portal wrapper whose target is temporarily missing, or sit inside
  // a parked child LiveView's live DOM (with or without its own copy).
  private hasComponent(cid: number): boolean {
    const selector = this.selector(cid);
    return !!(
      DOM.findComponent(this.view.id, cid) ||
      this.view.clone?.findComponent(cid) ||
      (!this.view.el.isConnected &&
        DOM.findComponent(this.view.id, cid, this.view.el)) ||
      this.view.parkedElements(selector).length ||
      this.view.portals.detachedElements(selector).length
    );
  }

  // Collect all CIDs transitively referenced in `Rendered` starting from
  // `roots` (and optionally the view root itself, skipping protocol metadata).
  private walkRendered(
    roots: Iterable<number>,
    includeView = false,
    descendantsOnly = false,
  ): Set<number> {
    const reached = new Set<number>();
    const components = this.view.rendered?.get()[COMPONENTS];
    if (!components) return reached;
    const walk = (node: any) => {
      if (typeof node === "number") {
        if (!reached.has(node) && components[node]) {
          reached.add(node);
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
    if (includeView) walk(this.view.rendered!.get());
    for (const cid of roots) {
      if (!reached.has(cid) && components[cid]) {
        if (!descendantsOnly) reached.add(cid);
        walk(components[cid]);
      }
    }
    return reached;
  }

  // Anchor CIDs hidden inside `phx-update="ignore"` elements or plain
  // `<template>` fragments directly on the owning DOM element so retained
  // stream rows (whose `Rendered` entries are cleared after render), rejoins,
  // and in-flight returns keep their hidden roots alive until updated or
  // removed. Store only the roots of the hidden component graph and follow
  // current descendants via `Rendered` so a `send_update` that drops a child
  // under a hidden parent releases that child cleanly.
  noteIgnoredContent(fromEl: Element, toEl: Element, isJoinPatch = false) {
    const cids = new Set<number>();
    const scan = (root: Element | DocumentFragment) => {
      if (!root.firstElementChild) return;
      this.collect(DOM.all(root, this.selector()), cids);
      for (const template of DOM.all(root, "template")) {
        if (template instanceof HTMLTemplateElement) scan(template.content);
      }
    };
    const root = toEl instanceof HTMLTemplateElement ? toEl.content : toEl;
    scan(root);
    if (!cids.size) {
      const prev: number[] | undefined = DOM.private(fromEl, "ignoredCIDs");
      if (
        prev &&
        prev.length > 0 &&
        root.firstElementChild &&
        root.querySelector(`[${PHX_SKIP}]`)
      ) {
        // Keep only previously anchored CIDs still referenced in `Rendered`
        // (e.g. inside an unchanged skipped function component); drop removed
        // sibling conditional components so they are destroyed cleanly.
        const renderedReachable = this.walkRendered([], true);
        const kept = prev.filter((cid) => renderedReachable.has(cid));
        if (kept.length > 0) {
          DOM.putPrivate(fromEl, "ignoredCIDs", kept);
        } else {
          DOM.deletePrivate(fromEl, "ignoredCIDs");
        }
        if (this.pendingRemovalCIDs) {
          for (const cid of prev) this.pendingRemovalCIDs.add(cid);
        }
        return;
      }
      DOM.deletePrivate(fromEl, "ignoredCIDs");
      return;
    }
    const nested = cids.size > 1 ? this.walkRendered(cids, false, true) : null;
    const anchors = Array.from(cids).filter((cid) => !nested?.has(cid));
    this.skippedComponents = true;
    DOM.putPrivate(fromEl, "ignoredCIDs", anchors);
    // Existing ignored DOM was not patched with the incoming subtree, so reset
    // change-tracking for these CIDs to render in full if placed outside ignore.
    if (fromEl !== toEl) {
      for (const cid of cids) this.view.rendered?.resetRender(cid);
    }
    this.trackIgnored(cids, isJoinPatch);
  }

  updateIgnoredStream(
    ignoredEl: Element,
    liveContainer: Element,
    ops: StreamOp[],
    isJoinPatch = false,
  ): Element[] {
    type IgnoredStreamState = {
      ids: string[];
      refById: Map<string, string>;
      cidsByRow: Map<string, number[]>;
    };
    let streams: Map<string, IgnoredStreamState> | undefined = DOM.private(
      ignoredEl,
      "ignoredStreams",
    );
    if (!streams) {
      streams = new Map();
      DOM.putPrivate(ignoredEl, "ignoredStreams", streams);
    }
    const key = liveContainer.id;
    let state = streams.get(key);
    if (!state) {
      const ids: string[] = [];
      const refById = new Map<string, string>();
      const cidsByRow = new Map<string, number[]>();
      for (
        let child = liveContainer.firstElementChild;
        child;
        child = child.nextElementSibling
      ) {
        const ref = child.getAttribute(PHX_STREAM_REF);
        if (ref !== null && child.id) {
          ids.push(child.id);
          refById.set(child.id, ref);
        }
      }
      state = { ids, refById, cidsByRow };
      streams.set(key, state);
    }

    const { ids, touched, refById, items } = simulateStream(
      state.ids,
      ops,
      state.refById,
    );
    const finalSet = new Set(ids);
    state.ids = ids;
    state.refById = refById;

    // Release anchors for rows deleted, reset, or evicted by limit.
    for (const [rowId, prevCids] of Array.from(state.cidsByRow)) {
      if (!finalSet.has(rowId)) {
        state.cidsByRow.delete(rowId);
        if (this.pendingRemovalCIDs) {
          for (const cid of prevCids) this.pendingRemovalCIDs.add(cid);
        }
      }
    }

    const scanItem = (itemEl: Element): Set<number> => {
      const found = new Set<number>();
      const scan = (root: Element | DocumentFragment) => {
        if (
          root instanceof Element &&
          root.getAttribute(PHX_VIEW_REF) === this.view.id
        ) {
          this.collect([root], found);
        }
        if (!root.firstElementChild) return;
        this.collect(DOM.all(root, this.selector()), found);
        for (const template of DOM.all(root, "template")) {
          if (template instanceof HTMLTemplateElement) scan(template.content);
        }
      };
      scan(itemEl);
      return found;
    };

    for (const rowId of touched) {
      const itemEl = items.get(rowId);
      if (!itemEl) continue;
      const prevCids = state.cidsByRow.get(rowId);
      if (prevCids && this.pendingRemovalCIDs) {
        for (const cid of prevCids) this.pendingRemovalCIDs.add(cid);
      }
      const cids = scanItem(itemEl);
      if (cids.size > 0) {
        state.cidsByRow.set(rowId, Array.from(cids));
        this.skippedComponents = true;
        for (const cid of cids) this.view.rendered?.resetRender(cid);
        this.trackIgnored(cids, isJoinPatch);
      } else {
        state.cidsByRow.delete(rowId);
      }
    }

    const evicted: Element[] = [];
    items.forEach((itemEl, rowId) => {
      if (!finalSet.has(rowId)) evicted.push(itemEl);
    });
    return evicted;
  }

  private trackIgnored(cids: Iterable<number>, isJoinPatch: boolean) {
    for (const cid of cids) {
      if (this.pendingRemovalCIDs) {
        this.pendingRemovalCIDs.add(cid);
      } else if (
        this.view.rendered?.get()[COMPONENTS]?.[cid] &&
        (isJoinPatch || !this.hasComponent(cid))
      ) {
        // Joins run outside a removal batch, and during a rejoin an old
        // placement may still be in the DOM while the join morph is running.
        this.view.rendered.resetRender(cid);
        this.unmountedAlive.add(cid);
      }
    }
  }

  private collectIgnored(): Set<number> {
    const cids = new Set<number>();
    if (!this.skippedComponents) return cids;
    const selector = `[${this.view.binding(PHX_UPDATE)}="ignore"],[data-phx-update="ignore"],template`;
    for (const el of this.placements(selector)) {
      if (el.isConnected && !this.view.ownsElement(el)) continue;
      const stored: number[] | undefined = DOM.private(el, "ignoredCIDs");
      if (stored) {
        for (const cid of stored) cids.add(cid);
      }
      const streams:
        Map<string, { cidsByRow: Map<string, number[]> }> | undefined =
        DOM.private(el, "ignoredStreams");
      if (streams) {
        for (const st of streams.values()) {
          for (const rowCids of st.cidsByRow.values()) {
            for (const cid of rowCids) cids.add(cid);
          }
        }
      }
    }
    return cids;
  }

  // Classify candidate CIDs into alive vs. dead under a single liveness
  // invariant, updating `unmountedAlive` and renewing `resetRender` for any
  // unmounted CID still kept alive by `Rendered` or an ignored/template anchor.
  //
  // A CID in `Rendered` is alive iff it has a DOM placement (on the live page,
  // in the copy, parked, in a detached portal wrapper, or in a copy portal
  // template), is anchored on a live `phx-update="ignore"` or plain `<template>`
  // element, OR is transitively referenced in `Rendered` from the view root or
  // any placed/ignored CID. Everything else in `candidates` is dead.
  private classifyDead(
    candidates: number[],
    hadClone: boolean,
    expandDead: boolean,
    fromDiff: Set<number> | null = null,
  ): number[] {
    const components = this.view.rendered?.get()[COMPONENTS];
    if (!components || candidates.length === 0) return [];

    const unique = new Set<number>();
    for (const cid of candidates) {
      if (components[cid]) unique.add(cid);
    }
    if (unique.size === 0) return [];

    let present: Set<number> | null =
      unique.size >= 2 ? this.collectPresent() : null;
    const unmounted: number[] = [];
    for (const cid of unique) {
      const isPresent = present ? present.has(cid) : this.hasComponent(cid);
      if (isPresent) {
        const live = DOM.hasFading(this.view.id) && this.findLiveComponent(cid);
        if (live && DOM.isFading(live, this.view.id))
          this.view.rendered!.resetRender(cid);
        this.unmountedAlive.delete(cid);
      } else {
        unmounted.push(cid);
      }
    }
    if (unmounted.length === 0) return [];

    // Fast path: skip walking `Rendered` only when every unmounted candidate
    // came from a genuinely removed/replaced DOM element (not a diff-only CID
    // that might never have had a queryable element), no copy is/was active,
    // no ignored/template component anchor exists, and no unmounted CID is
    // currently tracked as alive.
    if (
      !hadClone &&
      !this.view.clone &&
      !this.skippedComponents &&
      !this.unmountedAlive.size &&
      !(fromDiff && unmounted.some((cid) => fromDiff.has(cid)))
    ) {
      return unmounted;
    }

    // Stream entries are cleared from `Rendered` after rendering, so start from
    // the view root, every DOM-placed component, and CIDs anchored on ignored
    // elements (never `Rendered[c]` directly, which holds dead entries until
    // `cids_destroyed` prunes them).
    present ??= this.collectPresent();
    const ignored = this.collectIgnored();
    const reachable = this.walkRendered(
      ignored.size ? [...present, ...ignored] : present,
      true,
    );

    const dead: number[] = [];
    for (const cid of unmounted) {
      if (reachable.has(cid)) {
        // The next render might place this component back on the page. A skip
        // marker has no existing element to reuse, and rendering consumes the
        // reset, so renew it on every patch while the reference stays hidden.
        this.view.rendered!.resetRender(cid);
        this.unmountedAlive.add(cid);
      } else {
        this.unmountedAlive.delete(cid);
        dead.push(cid);
      }
    }

    if (expandDead && dead.length > 0) {
      const expanded = this.walkRendered(dead, false);
      for (const cid of expanded) {
        if (!present.has(cid) && !reachable.has(cid) && !unique.has(cid)) {
          this.unmountedAlive.delete(cid);
          dead.push(cid);
        }
      }
    }

    return dead;
  }

  maybePushDestroyed(destroyedCIDs: number[]) {
    if (destroyedCIDs.length === 0) return;
    if (this.pendingRemovalCIDs) {
      for (const cid of destroyedCIDs) this.pendingRemovalCIDs.add(cid);
      return;
    }
    this.pushDead(destroyedCIDs, !!this.view.clone, null);
  }

  private pushDead(
    candidates: number[],
    hadClone: boolean,
    fromDiff: Set<number> | null,
  ) {
    const willDestroyCIDs = this.classifyDead(
      candidates,
      hadClone,
      true,
      fromDiff,
    );
    if (willDestroyCIDs.length === 0) return;

    const onError = (result, cids) => {
      if (!this.view.isDestroyed()) {
        this.view.logError(
          "component.destroy-push-failed",
          "Failed to push components destroyed",
          { error: result.error, cids },
          result.context,
        );
      }
    };

    // we must reset the render change tracking for cids that
    // could be added back from the server so we don't skip them
    willDestroyCIDs.forEach((cid) => this.view.rendered!.resetRender(cid));

    const rendered = this.view.rendered;
    const report = Symbol();
    willDestroyCIDs.forEach((cid) => this.destroyReports.set(cid, report));

    this.view
      .pushWithReply(null, "cids_will_destroy", {
        cids: willDestroyCIDs,
      })
      .then((result) => {
        if (result.type === "ok") {
          // we must wait for pending transitions to complete before determining
          // if the cids were added back to the DOM in the meantime (#3139)
          this.view.liveSocket.requestDOMUpdate(() => {
            // Skip CIDs superseded by a later report (#4543) and re-check the
            // same liveness invariant (including locks #4546 and ignored refs).
            const latest = willDestroyCIDs.filter(
              (cid) => this.destroyReports.get(cid) === report,
            );
            const completelyDestroyCIDs = this.classifyDead(
              latest,
              !!this.view.clone,
              false,
            );
            const destroyingSet = new Set(completelyDestroyCIDs);
            for (const cid of latest) {
              if (!destroyingSet.has(cid)) {
                this.destroyReports.delete(cid);
              }
            }
            if (completelyDestroyCIDs.length > 0) {
              this.view
                .pushWithReply(null, "cids_destroyed", {
                  cids: completelyDestroyCIDs,
                })
                .then((result) => {
                  completelyDestroyCIDs.forEach((cid) => {
                    if (this.destroyReports.get(cid) === report) {
                      this.destroyReports.delete(cid);
                    }
                  });
                  if (result.type === "ok" && this.view.rendered === rendered) {
                    rendered!.pruneCIDs(result.resp.cids);
                  } else if (result.type !== "ok") {
                    onError(result, completelyDestroyCIDs);
                  }
                });
            }
          });
        } else {
          willDestroyCIDs.forEach((cid) => {
            if (this.destroyReports.get(cid) === report) {
              this.destroyReports.delete(cid);
            }
          });
          onError(result, willDestroyCIDs);
        }
      });
  }
}
