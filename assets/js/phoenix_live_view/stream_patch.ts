import { PHX_STREAM_REF } from "./constants";
import DOM from "./dom";

/** The tree that contains the stream items, either the page or the shadow. */
export interface StreamTree {
  all(selector: string): Element[];
  byId(id: string): Element | null;
  ownsItem(item: Element): boolean;
  /** Called for an item that was removed, but is added again by the same patch. */
  keepItem?(item: Element): void;
  /** Removes an item that is not added again by the same patch. */
  discardItem(item: Element): void;
}

type Insert = {
  ref: string;
  streamAt: number;
  limit: number | null;
  reset: boolean | undefined;
  updateOnly: boolean | undefined;
};

/** Applies the stream operations of one patch while morphdom updates the tree. */
export default class StreamPatch {
  readonly inserts: Record<string, Insert> = {};
  // items that were removed, but are added again
  private kept: Record<string, Element> = {};

  constructor(
    private streams: Set<any>,
    private tree: StreamTree,
  ) {}

  /** Must be called before the tree is updated. */
  start() {
    this.streams.forEach(([ref, inserts, deleteIds, reset]) => {
      inserts.forEach(([key, streamAt, limit, updateOnly]) => {
        this.inserts[key] = { ref, streamAt, limit, reset, updateOnly };
      });
      if (reset !== undefined) {
        this.tree
          .all(`[${PHX_STREAM_REF}="${ref}"]`)
          .forEach((item) => this.remove(item));
      }
      deleteIds.forEach((id) => {
        const item = this.tree.byId(id);
        if (item) {
          this.remove(item);
        }
      });
    });
  }

  /** Removes all items, except for those that are inserted again. */
  clear(containers: Element[]) {
    containers.forEach((container) => {
      // The owner of the container is known. The owner check for an item fails if streams
      // are nested and the parent was removed before, so we force the removal.
      Array.from(container.children).forEach((item) => this.remove(item, true));
    });
  }

  /** Returns the element to add for a new element, or false if it must not be added. */
  beforeAdded(
    el: Element,
    morph: (item: Element, source: Element) => void,
  ): Element | false {
    const item = this.kept[el.id];
    if (!item) {
      // don't add update_only nodes if they did not already exist
      return this.insertFor(el)?.updateOnly ? false : el;
    }
    // this is a stream item that was kept on reset, recursively morph it
    delete this.kept[el.id];
    morph(item, el);
    return item;
  }

  addChild(parent: Element, child: Element) {
    const insert = this.insertFor(child);
    if (!insert) {
      return parent.appendChild(child);
    }

    const { ref, streamAt } = insert;
    DOM.putStreamRef(child, ref);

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
  }

  maybeReorder(el: Element, isNew = false) {
    const insert = this.insertFor(el);
    if (!insert) {
      return;
    }
    const { ref, streamAt, reset } = insert;

    // we need to set the PHX_STREAM_REF here as well as addChild is invoked only for parents
    DOM.putStreamRef(el, ref);

    if (!reset && !isNew) {
      // we only reorder if the element is new or it's a stream reset
      return;
    }

    // check if the element has a parent element;
    // it doesn't if we are currently recursively morphing (restoring a saved stream child)
    // because the element is not yet added to the real dom;
    // reordering does not make sense in that case anyway
    const parent = el.parentElement;
    if (!parent) {
      return;
    }

    if (streamAt === 0) {
      DOM.moveBefore(parent, el, parent.firstElementChild);
    } else if (streamAt > 0) {
      const children = Array.from(parent.children);
      const oldIndex = children.indexOf(el);
      if (streamAt >= children.length - 1) {
        DOM.moveBefore(parent, el, null);
      } else {
        const sibling = children[streamAt];
        if (oldIndex > streamAt) {
          DOM.moveBefore(parent, el, sibling);
        } else {
          DOM.moveBefore(parent, el, sibling.nextElementSibling);
        }
      }
    }

    this.applyLimit(parent, insert.limit);
  }

  private applyLimit(container: Element, limit: number | null) {
    if (limit === null) {
      return;
    }
    const children = Array.from(container.children);
    if (limit < 0 && children.length > limit * -1) {
      children
        .slice(0, children.length + limit)
        .forEach((child) => this.remove(child));
    } else if (limit >= 0 && children.length > limit) {
      children.slice(limit).forEach((child) => this.remove(child));
    }
  }

  private remove(item: Element, force = false) {
    // make sure to only remove elements owned by the current view
    // see https://github.com/phoenixframework/phoenix_live_view/issues/3047
    // and https://github.com/phoenixframework/phoenix_live_view/issues/3681
    if (!force && !this.tree.ownsItem(item)) {
      return;
    }

    // we need to store the node if it is actually re-added in the same patch
    // we do NOT want to execute phx-remove, we do NOT want to report it as discarded
    if (this.inserts[item.id]) {
      this.kept[item.id] = item;
      item.remove();
      this.tree.keepItem?.(item);
    } else {
      this.tree.discardItem(item);
    }
  }

  private insertFor(el: Element): Insert | undefined {
    return el.id ? this.inserts[el.id] : undefined;
  }
}
