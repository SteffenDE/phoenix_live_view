# Blind review r1 (Fable): `sd-view-clone-links-streams` @ 47b147d6 vs `main`

Date: 2026-12-22. Scope: `git diff main...47b147d6 -- assets/js/`.

## Verdict

One blocker: **B1**, a regression in how the non-lock path finds stream containers. It silently drops stream items in cases that work on `main`.

I found no other blockers. The lock, portal, component, hook and nested LiveView lifecycles held up under 34,400 random sessions on the branch and the targeted probes listed below. The remaining findings are non-blockers.

## Method

- Read the full diff and the new files (`view_clone.ts`, `clone_patch.ts`, `component_places.ts`, `stream.ts`).
- Ran the Jest suite at HEAD: 40 suites, 879 tests, all pass.
- Wrote differential probes that run the same scenario against the branch sources and against `main` sources (extracted with `git archive main` into the probe directory). Traces are diffed.
- Extended the existing lock fuzzer and wrote a second, generic one (details below).
- Confirmed B1 and measured performance in headless Chromium with bundles of both source trees.

Independence: I did not open any file in `.workspace/` other than my own. One `ls` at the start printed five file names from `.workspace/`. The auto-loaded memory index contains a one-line pointer to an earlier verdict note; I did not open that note.

Not covered: the Playwright e2e suite, Elixir tests, uploads, live navigation, sticky LiveViews, Firefox and Safari. All correctness results except the Chromium run are from jsdom.

### Fuzzing summary

| Fuzzer | Domain | Sessions | Result |
| --- | --- | --- | --- |
| Stock `assets/test/locks` model, new seeds | components, streams, locks | 4,800 (len 15), 2,000 (len 40) | 0 failures |
| Extended lock model (`fuzz2/`) | adds hooks with lifecycle checks, `phx-remove` (sync and deferred on stream rows), a portal at the root or inside a lockable zone | 8,100 (len 15), 1,500 (len 40) | 0 failures |
| Generic page fuzzer (`gfuzz/`), locks vs no locks vs expected HTML | unkeyed DOM, text, keyed moves, tag changes, inputs, selects, `phx-update="ignore"`, portals, components, streams | 18,000 (len 30) | 16 failures, all N1 |
| Generic page fuzzer, branch vs `main` without locks | same | 3,000 (len 30) | identical DOM and hook calls after every step |

The extended lock model with deferred `phx-remove` on component roots fails on the branch. Those failures are N2, which is identical on `main`.

## Blockers

### B1. Stream operations go to the wrong element, or are dropped, when another element with the container's ID comes first in the document

**Where:** `assets/js/phoenix_live_view/dom_patch.ts:173-177` (`findScopedById`) and its use for stream containers at `dom_patch.ts:1022-1028`.

**Trace:**

1. `extractStreams` removes all stream items from the parsed HTML and keys the operations by `container.id` (`stream.ts:120-138`).
2. After the main morph, `perform` resolves each container with `findScopedById(containerId)`. Without a copy this is `document.getElementById(id)`, followed by an ownership check.
3. `getElementById` returns the first element with that ID in tree order.
   - If that element belongs to another LiveView, the ownership check fails, the result is `null`, and the loop skips the container (`continue`). When the loop ends, the leftover items are reported as unmounted and discarded (`dom_patch.ts:1039-1043`).
   - If that element belongs to this view but is the wrong one, `applyStream` inserts into it.
4. The server does not resend stream items, so the loss is permanent until a reset.

`main` has no global lookup for inserts. Morphdom adds stream children as part of the container's own subtree.

The lock path is not affected. `ViewClone.byId` (`view_clone.ts:199-207`) searches only the copy of this view, so the same page behaves differently depending on whether something is locked.

**Confirmed cases:**

| Case | `main` | Branch |
| --- | --- | --- |
| Two root LiveViews, each with `<ul id="messages" phx-update="stream">` | both lists render | second view's list stays empty, including its first render |
| The same nested LiveView rendered twice (`room-1`, `room-2`) with a static container ID | both lists render | second child's list stays empty from the join on |
| Parent and nested child use the same container ID | both render | one of the two stays empty |
| Container with `phx-remove` replaced by a container with the same ID and another tag (`ul` to `ol`) while the old one fades | new list has the item | item goes into the fading `ul`; the new `ol` is empty after the transition |

The first three cases need duplicate IDs across LiveViews. That is invalid HTML and LiveView asks for unique IDs, so this can be argued down. I list it as a blocker because it works on `main`, fails silently, also loses the initial render, and "same child LiveView rendered several times with a static container ID" is a plausible app shape. The fourth case uses valid server HTML but needs an unusual tag change.

**Reproduction:** `.workspace/lock-issues/blind-r1-fable-probes/repro_stream_container_lookup_probe.ts`

```
npx jest -c .workspace/lock-issues/blind-r1-fable-probes/jest.branch.config.mjs repro_stream_container_lookup   # 3 failed
npx jest -c .workspace/lock-issues/blind-r1-fable-probes/jest.main.config.mjs repro_stream_container_lookup     # 3 passed
```

Headless Chromium gives the same result for the two-root case: `main` 2 items, branch 0 (`browser/bench.mjs`, last two lines of output).

**Fix direction:** resolve the container inside the view instead of the document: search `view.el` and the view's portal wrappers (attached and detached), and skip elements that are pending removal or fading. This also fixes N5.

## Non-blockers

### N1. Transient duplicate IDs when a locked element inside a locked ancestor gets its ID reissued on another tag

`ClonePatch.create` (`clone_patch.ts:307-322`) retires a stale element with the same ID and a different tag, but skips it when the stale element is itself locked. If the server removes locked `div#k3` (kept visible by a locked ancestor) and later renders `section#k3` elsewhere, both are on the page until the acks arrive. The final page is correct.

All 16 generic-fuzzer failures are this pattern (for example config `basic` seed 352, `forms` seed 552). Run `FUZZ_CONFIG=basic FUZZ_SEED=352 npx jest -c …/jest.branch.config.mjs gmin_probe` for a minimized session. With the same tag the existing element is adopted and no duplicate appears.

### N2. Re-adding an element while its previous instance fades out removes it again (same on `main`)

When an element or component with `phx-remove` is removed and the server renders it again before the transition ends, morphdom's own key lookup reuses the fading element. The transition then removes it. For a component the client also sends `cids_will_destroy` and `cids_destroyed` for a CID that the server still renders.

The branch adds `fading` markers so `ComponentPlaces` and stream reconciliation skip such elements, but morphdom's keyed match does not. `main` produces the same DOM and the same CID messages, so this is not a regression. Probe: `fade1_probe.ts` (F1 to F4).

### N3. Updates applied while anything is locked cost 2.3x to 2.9x

Headless Chromium, Apple M5 Max, 2026-12-22, one page with a 10,000-row static table (about 70,000 nodes), median of 11 to 21 runs, two runs each:

| Scenario | `main` | Branch |
| --- | --- | --- |
| Small update, no locks | 119 to 121 ms | 121 to 122 ms |
| First update while something is locked | 119 to 120 ms | 328 to 342 ms |
| Later updates while locked | 119 to 121 ms | 273 to 274 ms |
| Two overlapping `phx-change` events with replies | 239 to 243 ms | 603 to 608 ms |
| Same as above with a `dom.onBeforeElUpdated` callback | 236 ms | 687 ms |

The cost is the copy of the whole view on the first locked diff, then one patch of the copy and one of the page. Overlapping `phx-change` events while typing and upload progress updates take this path. The page in this benchmark is a worst case because every patch walks all rows. Without locks the branch is on par with `main`.

Stream operations without locks, same setup: rendering, reset and bulk appends of 1,000 to 20,000 items are within about 20% of `main` in both directions, apart from one noisy bulk-append run (146 ms against 96 ms). Single appends or updates on a 20,000-item list take 16 to 17 ms against 11.6 ms on `main`. jsdom shows a 7x slowdown for rendering 5,000 new stream items; that is a jsdom artifact (`HTMLCollection` named lookup) and does not appear in Chromium (20.6 ms against 19.3 ms).

Memory: 6,000 lock, update, ack cycles on one view show no heap growth (`leak_probe.ts`).

### N4. Stream index and limit semantics changed for containers with non-stream children

`simulateStream` counts only stream items. `main` counted every child of the container. With a leading non-stream child, `at: 1` now inserts after the first stream item instead of before it, and a negative limit no longer evicts the non-stream child. The new behavior looks more correct, but it is a visible change. Probe: `streams1_probe.ts` X3.

### N5. Stream operations for a container inside a detached portal are dropped

While a portal target is missing, the branch keeps the teleported wrapper detached and reattaches it later. Stream inserts that arrive in between are lost, because the container lookup only searches the document (same root cause as B1). `main` throws `portal target … not found` in this situation, so this is a gap in the new behavior, not a regression. Probe: `portal2_probe.ts` PD1.

### N6. `phx:undo-lock` and `phx:undo-loading` are skipped when the reply's patch throws

`undoRefs` (`view.ts:2021-2058`) releases the locks, runs the update, then dispatches the undo events, without `try/finally`. If a hook throws in `updated()` during that patch, the events never fire and the `lockComplete` and `loadingComplete` promises from `phx:push` never resolve. `main` dispatched the events before the update. Probe: `undo1_probe.ts` U1.

Related: the events are now dispatched after the patch, so when the reply removes the locked element the event no longer bubbles to `window`. A listener on the element itself still runs (U2).

### N7. Duplicate IDs in app markup now move elements between streams

A new stream row whose ID exists in another stream container of the same view is taken out of that container (`takeStreamRestorable`, `dom_patch.ts:280-288`). This is the intended cross-container transfer, but with app-level duplicate IDs it changes what breaks. `main` also mishandles this input, in a different way. Probe: `streams1_probe.ts` X2 and X2b.

## Checked without findings

- Hooks: `mounted`, `updated`, `destroyed` order and counts under locks, parking, portals and stream moves. No double mounts, no updates after destroy, no unmounted hook elements on the page.
- Nested LiveViews: child inside a locked parent element, child moved into a lock (parked) and updated meanwhile, child removed or added while the parent is locked, lock inside the child, child inside a stream row across resets, parent destroyed while the child is parked (`nested1_probe.ts`). The branch fixes duplicate child elements that `main` produces.
- Portals: add, update, remove, removal through a parent, target replaced or removed, stream inside a portal, portal inside a component, component inside a portal, nested portals, lock around the template (`portal1_probe.ts`). Portal root with a changed ID leaves the old wrapper behind on both `main` and the branch.
- Components: rows with components, moves between stream containers, send_update to a locked row, re-add before the `cids_will_destroy` reply, nested component moved out of a removed parent, root tag change, component as a direct stream item (`comps1_probe.ts`). No early or missing CID reports.
- Forms: overlapping change events with a focused input, edits to other fields during a pending event, submit with `phx-disable-with` (`forms1_probe.ts`). Same values as `main`; the branch keeps `readonly` on a focused locked input where `main` drops it.
- Comments, SVG namespaces, table rows, selects, textareas, legacy `append` and `prepend`, `details`, custom elements under a lock (`misc1_probe.ts`).

## Probe files

All under `.workspace/lock-issues/blind-r1-fable-probes/`.

| File | Purpose |
| --- | --- |
| `repro_stream_container_lookup_probe.ts` | B1 reproduction with assertions |
| `jest.branch.config.mjs`, `jest.main.config.mjs`, `run.sh` | run a probe against both source trees and diff the traces |
| `main-js/` | `main` sources from `git archive` |
| `*_probe.ts`, `out.*.trace` | targeted scenarios and their traces |
| `fuzz_probe.ts`, `fuzz_loop.sh` | stock lock fuzzer with other seeds |
| `fuzz2/` | lock fuzzer with hooks, `phx-remove` and a portal |
| `gfuzz/` | generic page fuzzer, minimizer (`gmin_probe.ts`) and failure classifier (`gclass_probe.ts`) |
| `browser/bench.mjs`, `browser/bench_cb.mjs` | Chromium benchmark and B1 check |
