import {
  PHX_COMPONENT,
  PHX_MAGIC_ID,
  PHX_ROOT_ID,
  PHX_SESSION,
  PHX_SKIP,
  PHX_STATIC,
  PHX_STREAM,
} from "./constants";
import DOM from "./dom";
import morphdom from "morphdom";

/** Rules for patching a tree that apply to both the page and the shadow. */

export type MorphdomOptions = Parameters<typeof morphdom>[2] & {
  // morphdom's types are outdated
  onBeforeElUpdated: (fromEl: Element, toEl: Element) => boolean | Element;
};

// normally, we are running with childrenOnly, as the patch HTML for a LV
// does not include the LV attrs (data-phx-session, etc.)
// when we are patching a live component, we do want to patch the root element as well;
// another case is the recursive patch of a stream item that was kept on reset
export const rootOptions = (target: Element, withRoot: boolean) => {
  const isComponent = target.hasAttribute(PHX_COMPONENT);
  return { childrenOnly: !isComponent && !withRoot, keyedRoot: isComponent };
};

/** The key that is used to match an element with the HTML from the server. */
export const htmlKey = (el: Element, isJoinPatch: boolean): string | null => {
  // this is called for each element, and many don't have any attributes
  if (!el.hasAttributes() || DOM.isPhxDestroyed(el)) {
    return null;
  }
  // If we have a join patch, then by definition there was no PHX_MAGIC_ID.
  // This is important to reduce the amount of elements morphdom discards.
  if (isJoinPatch) {
    return el.id;
  }

  // If ID was touched by JavaScript hook, use PHX_MAGIC_ID for matching.
  // This ensures morphdom can match elements even when JS modifies their IDs.
  if (DOM.private(el, "clientsideIdAttribute")) {
    return el.getAttribute(PHX_MAGIC_ID);
  }

  return el.id || el.getAttribute(PHX_MAGIC_ID);
};

/** Unchanged content is not part of the HTML. */
export const isSkipped = (el: Element): boolean => el.hasAttribute(PHX_SKIP);

/** Children of these containers stay if they are not part of the HTML. */
export const isKeptByContainer = (el: Element, phxUpdate: string): boolean =>
  el.parentElement !== null &&
  !!el.id &&
  DOM.isPhxUpdate(el.parentElement, phxUpdate, [
    PHX_STREAM,
    "append",
    "prepend",
  ]);

export const mergeStickyAttrs = (fromEl: Element, toEl: Element) => {
  [PHX_SESSION, PHX_STATIC, PHX_ROOT_ID].forEach((attr) => {
    const toVal = toEl.getAttribute(attr);
    if (toVal && fromEl.getAttribute(attr) !== toVal) {
      fromEl.setAttribute(attr, toVal);
    }
  });
};

export const mergeChildViewAttrs = (
  fromEl: Element,
  toEl: Element,
  rootId: string,
) => {
  const prevSession = fromEl.getAttribute(PHX_SESSION);
  DOM.mergeAttrs(fromEl, toEl, { exclude: [PHX_STATIC] });
  if (prevSession) {
    fromEl.setAttribute(PHX_SESSION, prevSession);
  }
  fromEl.setAttribute(PHX_ROOT_ID, rootId);
};
