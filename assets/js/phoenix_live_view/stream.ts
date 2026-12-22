import { PHX_PORTAL, PHX_STREAM_ID } from "./constants";
import DOM from "./dom";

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
  parentContainerId?: string;
};

export type StreamSimulation = {
  ids: string[];
  touched: Set<string>;
  /** Existing IDs that left (via delete, reset, or limit eviction) and re-entered. */
  repositioned: Set<string>;
  refById: Map<string, string>;
  items: Map<string, Element>;
};

function stripPlainTemplateMarkers(root: Root) {
  DOM.all(root, "template", (tpl) => {
    if (!(tpl instanceof HTMLTemplateElement)) return;
    const content = tpl.content;
    if (!DOM.isPortalTemplate(tpl)) {
      DOM.all(content, `[${PHX_STREAM_ID}]`, (marker) => marker.remove());
    }
    stripPlainTemplateMarkers(content);
  });
}

function allWithPortals(
  root: Root,
  selector: string,
  templateByContent?: Map<DocumentFragment, Element>,
): Element[] {
  const matches: Element[] = [];
  if (root instanceof Element && root.matches(selector)) {
    matches.push(root);
  }
  DOM.all(root, selector, (el) => matches.push(el));
  DOM.all(root, `template[${PHX_PORTAL}]`, (tpl) => {
    if (DOM.isPortalTemplate(tpl)) {
      templateByContent?.set(tpl.content, tpl);
      matches.push(...allWithPortals(tpl.content, selector, templateByContent));
    }
  });
  return matches;
}

/**
 * Extracts stream operations from `root` using `<template data-phx-stream-id>`
 * markers emitted by `Rendered.comprehensionToBuffer`.
 *
 * Why markers? LiveView's wire format sends stream ops separately from HTML
 * (keyed by an opaque stream `ref`, not the container's DOM ID), and delete-only
 * or reset-only ops render zero `<li>` children. Emitting a marker inside the
 * comprehension links each stream op to its exact container without server
 * changes.
 *
 * Deduplicates `(container, ref)` markers so two disjoint comprehensions over
 * the same stream inside one container produce one `StreamOp` rather than a
 * second empty reset that wipes the first.
 *
 * Strips all markers and matched stream item children from `root`, leaving only
 * non-stream children (such as CSS `:only-child` empty-state rows) for normal
 * morphdom reconciliation.
 */
export function extractStreams(
  root: Root,
  rawStreams: Set<any>,
  reportError?: (
    code: string,
    message: string,
    metadata?: Record<string, any>,
    context?: Record<string, any>,
  ) => void,
): Map<string, StreamOp[]> {
  const byContainer = new Map<string, StreamOp[]>();
  if (rawStreams.size === 0) return byContainer;

  stripPlainTemplateMarkers(root);

  const rawByRef = new Map<string, any>();
  rawStreams.forEach((stream) => rawByRef.set(String(stream[0]), stream));

  const templateByContent = new Map<DocumentFragment, Element>();
  const markers = allWithPortals(root, `[${PHX_STREAM_ID}]`, templateByContent);
  const seenByContainer = new Map<Element, Set<string>>();
  const entries: Array<{ container: Element; ref: string; raw: any }> = [];
  const containerSet = new Set<Element>();

  for (const marker of markers) {
    const ref = decodeURIComponent(marker.getAttribute(PHX_STREAM_ID)!);
    const container = marker.parentElement;
    marker.remove();
    const raw = rawByRef.get(ref);
    if (!raw || !container) continue;
    if (!container.id) {
      reportError?.(
        "dom.stream-missing-id",
        'Stream container with phx-update="stream" must have a unique DOM id.',
        { el: container },
        { attribution: "app" },
      );
      continue;
    }

    let seenRefs = seenByContainer.get(container);
    if (!seenRefs) {
      seenRefs = new Set();
      seenByContainer.set(container, seenRefs);
    }
    if (seenRefs.has(ref)) continue;
    seenRefs.add(ref);
    containerSet.add(container);
    entries.push({ container, ref, raw });
  }

  // Record enclosing stream containers before detaching any outer stream items
  // so nested stream ops wait until their enclosing row finishes morphing.
  const parentContainerByEl = new Map<Element, string>();
  if (containerSet.size > 1) {
    for (const container of containerSet) {
      let cur: Node | null = container.parentNode;
      while (cur) {
        if (cur instanceof Element) {
          if (containerSet.has(cur) && cur.id) {
            parentContainerByEl.set(container, cur.id);
            break;
          }
          cur = cur.parentNode;
        } else if (cur instanceof DocumentFragment) {
          cur = templateByContent.get(cur) || null;
        } else {
          cur = null;
        }
      }
    }
  }

  for (const { container, ref, raw } of entries) {
    const [_ref, rawInserts, rawDeletes, rawReset] = raw;
    // `rawInserts` is newest-first; iterating in order lets the earliest insert's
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
        items.set(child.id, child);
        child.remove();
      }
    }

    const op: StreamOp = {
      ref,
      inserts,
      deleteIds: Array.from(rawDeletes),
      reset: rawReset !== undefined,
      items,
      parentContainerId: parentContainerByEl.get(container),
    };
    const list = byContainer.get(container.id) || [];
    list.push(op);
    byContainer.set(container.id, list);
  }

  return byContainer;
}

/**
 * Pure ID-array simulator for one or more `StreamOp`s against an ordered list
 * of existing stream item IDs (excluding non-stream children such as
 * empty-state rows).
 *
 * Computing final membership, order, and `touched` IDs before touching the DOM:
 * - Eliminates morphdom positive-`:at` reorder loops and mixed-`:at`
 *   ordering bugs.
 * - Prevents updating an item that a limit evicts in the same diff and
 *   prevents running `phx-remove` multiple times per row.
 * - Keeps non-stream empty-state rows completely outside positive and negative
 *   limits.
 * - Scopes real server resets (`op.ref !== ""`) to items belonging to `op.ref`
 *   so multiple independent streams can share a single container.
 * - For containers shared by multiple streams, evaluates all resets and
 *   deletes of a diff before its inserts (matching `main`'s semantics and
 *   preserving cross-ref transfers regardless of comprehension template order).
 * - Runs in O(N) for bulk appends and bulk `at: 0` prepends via `idSet` and a
 *   reversed `front` buffer.
 */
export function simulateStream(
  initialIds: string[],
  ops: StreamOp[],
  initialRefById?: Map<string, string>,
): StreamSimulation {
  let ids = initialIds.slice();
  const initialSet = new Set<string>(ids);
  const idSet = new Set<string>(ids);
  const touched = new Set<string>();
  const repositioned = new Set<string>();
  const refById = new Map<string, string>(initialRefById || []);
  const items = new Map<string, Element>();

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

  // Pass 1: apply all resets and deletes before any inserts (matching `main`).
  // Because `extractStreams` deduplicates `(container, ref)`, running all
  // outgoing resets/deletes first guarantees cross-ref transfers in a shared
  // container work regardless of comprehension template order (destination-first
  // or source-first).
  const prevIdsByOp = new Map<StreamOp, Set<string>>();
  for (const op of ops) {
    if (op.reset) {
      if (op.ref === "") {
        prevIdsByOp.set(op, new Set(ids));
        ids = [];
        idSet.clear();
        touched.clear();
        refById.clear();
      } else {
        const prevIds = new Set<string>();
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
        prevIdsByOp.set(op, prevIds);
        ids = kept;
      }
    }
    if (op.deleteIds.length > 0) {
      const del = new Set(op.deleteIds);
      let prevIds = prevIdsByOp.get(op);
      const kept: string[] = [];
      for (const id of ids) {
        if (del.has(id)) {
          if (!prevIds) {
            prevIds = new Set<string>();
            prevIdsByOp.set(op, prevIds);
          }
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

  // Pass 2: apply all inserts, limits, and `repositioned` tracking.
  for (const op of ops) {
    const prevIds = prevIdsByOp.get(op) || null;
    op.items.forEach((el, id) => items.set(id, el));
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
        if (initialSet.has(id)) repositioned.add(id);
        refById.set(id, op.ref);
        if (limit !== null) {
          if (limit < 0 && ids.length > -limit) {
            const evicted = ids.slice(0, ids.length + limit);
            ids = ids.slice(ids.length + limit);
            for (const evId of evicted) {
              idSet.delete(evId);
              touched.delete(evId);
              repositioned.delete(evId);
              refById.delete(evId);
            }
          } else if (limit >= 0 && ids.length > limit) {
            const evicted = ids.slice(limit);
            ids = ids.slice(0, limit);
            for (const evId of evicted) {
              idSet.delete(evId);
              touched.delete(evId);
              repositioned.delete(evId);
              refById.delete(evId);
            }
          }
        }
      }
    }
  }

  flushFront();
  return { ids, touched, repositioned, refById, items };
}
