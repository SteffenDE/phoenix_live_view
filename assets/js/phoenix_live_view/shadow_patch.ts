import {
  PHX_COMPONENT,
  PHX_PRUNE,
  PHX_STREAM,
  PHX_UPDATE,
  PHX_VIEW_REF,
} from "./constants";
import DOM from "./dom";
import DOMPostMorphRestorer from "./dom_post_morph_restorer";
import morphdom from "morphdom";
import {
  type MorphdomOptions,
  htmlKey,
  isKeptByContainer,
  isSkipped,
  mergeChildViewAttrs,
  mergeStickyAttrs,
  rootOptions,
} from "./morph_rules";
import StreamPatch from "./stream_patch";
import { detectInvalidStreamInserts } from "./utils";
import type Shadow from "./shadow";
import type View from "./view";

/**
 * Applies HTML and streams from the server to the shadow.
 *
 * This has no effect on the page, so there are no hooks, transitions, teleported or focused
 * elements to consider. DOMPatch does that when the page is updated from the shadow.
 */
export default class ShadowPatch {
  private phxUpdate: string;
  private streams: StreamPatch;
  private discarded: Element[] = [];
  private restorers: DOMPostMorphRestorer[] = [];

  constructor(
    private view: View,
    private shadow: Shadow,
    private content: {
      html: string | Node;
      streams: Set<any>;
      targetCID: number | null;
    },
    private isJoinPatch: boolean,
  ) {
    this.phxUpdate = view.binding(PHX_UPDATE);
    this.streams = new StreamPatch(content.streams, {
      all: (selector) => shadow.all(selector),
      byId: (id) => shadow.byId(id),
      // the shadow doesn't contain the content of other LiveViews
      ownsItem: () => true,
      discardItem: (item) => {
        if (item.parentElement) shadow.markRendered(item.parentElement);
        item.remove();
        this.discarded.push(item);
      },
    });
  }

  /** Returns the components that were removed. */
  perform(): number[] {
    const { shadow, streams } = this;
    const { html, targetCID } = this.content;
    const target = targetCID ? shadow.findComponent(targetCID) : shadow.root;
    // the component was already removed
    if (!target) return [];

    if (target === shadow.root) {
      shadow.markRendered(target);
    }
    streams.start();
    if (this.isJoinPatch) {
      streams.clear(shadow.all(`[${this.phxUpdate}=${PHX_STREAM}]`));
    }
    this.morph(target, html);
    this.restorers.forEach((restorer) =>
      restorer.perform((id) => shadow.byId(id)),
    );
    if (this.view.liveSocket.isDebugEnabled()) {
      detectInvalidStreamInserts(streams.inserts, this.reportError, (id) =>
        shadow.byId(id),
      );
    }
    return this.removedComponents();
  }

  private morph(target: Element, source: string | Node, withRoot = false) {
    const { phxUpdate, streams } = this;
    const options: MorphdomOptions = {
      ...rootOptions(target, withRoot),
      getNodeKey: (node) =>
        node instanceof Element ? htmlKey(node, this.isJoinPatch) : null,
      // skip indexing from children when container is stream
      skipFromChildren: (from) => from.getAttribute(phxUpdate) === PHX_STREAM,
      addChild: (parent: Element, child: Element) =>
        streams.addChild(parent, child),
      onBeforeNodeAdded: (el) =>
        el instanceof Element
          ? streams.beforeAdded(el, (item, source) =>
              this.morph(item, source, true),
            )
          : el,
      onNodeAdded: (el) => {
        if (el instanceof Element) streams.maybeReorder(el, true);
      },
      onBeforeNodeDiscarded: (el) =>
        !(el instanceof Element) ||
        el.hasAttribute(PHX_PRUNE) ||
        !isKeptByContainer(el, phxUpdate),
      onNodeDiscarded: (el) => {
        if (el instanceof Element) this.discarded.push(el);
      },
      onElUpdated: (el) => streams.maybeReorder(el),
      onBeforeElUpdated: (fromEl, toEl): any =>
        this.beforeElUpdated(fromEl, toEl),
    };
    morphdom(target, source, options);
  }

  private beforeElUpdated(fromEl: Element, toEl: Element): Element | false {
    const { phxUpdate } = this;
    DOM.cleanChildNodes(toEl, phxUpdate, this.reportError);
    if (isSkipped(toEl)) {
      this.streams.maybeReorder(fromEl);
      return false;
    }

    this.shadow.markRendered(fromEl);
    if (DOM.isPhxSticky(fromEl)) {
      mergeStickyAttrs(fromEl, toEl);
      return false;
    }
    if (DOM.isIgnored(fromEl, phxUpdate)) {
      DOM.mergeAttrs(fromEl, toEl, { isIgnored: true });
      return false;
    }
    if (DOM.isPhxChild(toEl)) {
      mergeChildViewAttrs(fromEl, toEl, this.view.root.id);
      return false;
    }

    // keep the stream ref
    DOM.copyPrivates(toEl, fromEl);
    DOM.applyStickyOperations(toEl);
    if (DOM.isPortalTemplate(fromEl) && DOM.isPortalTemplate(toEl)) {
      this.updatePortal(fromEl, toEl);
      return false;
    }
    if (DOM.isPhxUpdate(toEl, phxUpdate, ["append", "prepend"])) {
      this.restorers.push(
        new DOMPostMorphRestorer(
          fromEl,
          toEl,
          toEl.getAttribute(phxUpdate) as "append" | "prepend",
        ),
      );
    }
    DOM.syncAttrsToProps(toEl);
    return fromEl;
  }

  // In the shadow, the content of a portal stays in its template.
  private updatePortal(fromEl: HTMLTemplateElement, toEl: HTMLTemplateElement) {
    DOM.mergeAttrs(fromEl, toEl);
    const from = fromEl.content.firstElementChild;
    const to = toEl.content.firstElementChild;
    if (to && isSkipped(to)) {
      return;
    }
    if (from && to && from.id === to.id && from.tagName === to.tagName) {
      this.morph(from, to, true);
    } else {
      this.discarded.push(...fromEl.content.children);
      fromEl.content.replaceChildren(...toEl.content.childNodes);
    }
  }

  private removedComponents(): number[] {
    const selector = `[${PHX_VIEW_REF}="${this.view.id}"][${PHX_COMPONENT}]`;
    const cids = this.discarded
      .flatMap((el) => DOM.all(el, selector).concat(el))
      .filter((el) => el.matches(selector))
      .map((el) => parseInt(el.getAttribute(PHX_COMPONENT)!));
    return Array.from(new Set(cids)).filter(
      (cid) => !this.shadow.findComponent(cid),
    );
  }

  private reportError = (code, message, metadata, context?) =>
    this.view.logError(code, message, metadata, context);
}
