# Per-Branch Notes — DOM Locking Investigation

Updated 2026-12-20. Ordered chronologically by architectural family, from the PR that triggered the investigation through the current `sd-lock-pending` branch. Diff counts are measured against each branch's merge-base with `main` (`git diff --shortstat main...<branch> -- assets/js/ lib/`).

---

## 0. Origin: `origin/sd-4525` (PR #4525)

- **Diff vs. merge-base:** 3 files, `+11 / -2`
- **What it tried:** Stop `Rendered.cloneMerge` from needlessly copying and re-rendering unchanged component subtrees on component diffs.
- **Why it opened the rabbit hole:** `main`'s accidental over-rendering had been masking lock bugs where `Rendered` cleared `newRender = false` on diffs that were dropped or hidden inside locked clones (`C3` and friends). Removing the accidental re-render exposed the broken locking invariants underneath.

---

## Family 1: Fixing / Replacing Per-Element Clones

### `sd-lock-fixes`
- **Commits:** 9 | **Diff vs. merge-base:** 6 files, `+785 / -188` (+597 net)
- **Approach:** Keep `main`'s per-element clones (`DOM.private(el, PHX_REF_LOCK)`), patch morphdom (`bd310a7b`), apply stream operations to clones, and patch edge cases one by one (focused inputs `5f98a403`, never-shown function components `c55e5e51`, nested locks `1831eb92`, cross-boundary lookups `390cde4e`).
- **What worked:** Fixed `E1–E4`, `E6`, `C1–C5`, `S1–S5`, `F1`, `N3` (independent fix `c55e5e51`).
- **Why it was abandoned:** Nested per-element clones still broke on `E5` (old parent leaving a lock), `E9` (two-step ack+reply), `P1–P2` (portals), `S6`, and cross-clone leakage where a locked element leaving another lock could show newer content before its own ack.

### `sd-lock-laws`
- **Commits:** 7 | **Diff vs. merge-base:** 14 files, `+1,822 / -501` (+1,321 net)
- **Approach:** Introduced the formal lock laws, the executable model, and the random session fuzzer (`assets/test/locks/`). Replaced nested clones with a single shadow copy (first of the whole page, then restricted in `780a42a3` to locked parts only) and split patching by update type.
- **What worked:** Solved `E1–E8`, `C1–C5`, `S1–S5`, `F1`, `P1`. Proved the model-based fuzzing methodology that drove every subsequent branch.
- **Why it was abandoned:** Full shadow copy was up to 10× slower; partial copy stayed ~20% slower; still failed on `E9` (two-step reply), `P2`, `C6`, `S6`, and re-mounted hooks on elements moving into a lock. Still pinned old morphdom (`N1`).

### `sd-lock-clones`
- **Commits:** 2 | **Diff vs. merge-base:** 5 files, `+1,120 / -138` (+982 net)
- **Approach:** Vendored morphdom as `morph.ts` and maintained one clone for only the outermost locked element.
- **What worked:** Fixed `E1–E6`, `E9`, `C1–C5`, `S1–S5`, `F1`, `P1`.
- **Why it was abandoned:** Severe regressions: components re-added to locked elements were destroyed (#4546), parent stream resets emptied child LV streams with the same ref, nested LiveViews and portals coming out of clones didn't join/teleport, 3 random-session failures, and severe initial-render perf regression (1,015 ms vs. 50 ms in jsdom due to per-key document queries).

---

## Family 2: No Clones — Re-render from `Rendered` on Unlock

### `sd-lock-rerender-laws`
- **Commits:** 2 | **Diff vs. merge-base:** 4 files, `+476 / -373` (+103 net)
- **Approach:** Earliest prototype of the re-render idea paired with the lock laws & fuzzer: drop clones entirely, track which roots were actually applied to the DOM (`acknowledge()`), and re-render from `Rendered` when a lock clears.

### `sd-lock-rerender`
- **Commits:** 35 | **Diff vs. merge-base:** 13 files, `+2,321 / -783` (+1,538 net) | **Min+Gzip:** 44.7 KB
- **Approach:** Full implementation of the re-render architecture:
  - `Rendered` tracks `applied` flags and only marks emitted roots applied in `acknowledge()` if `DOMPatch` didn't defer them.
  - Separate `Stream` state manager (`stream.ts`) with server-side support for filtered stream inserts (`legacyStreamInserts` fallback).
  - Fixed all 7 non-lock portal bugs (`a481af55`), `N1`–`N8`, `N10`, `N12`, `N14`, `C6`, and explored a full component-ownership policy for overlapping parents (`c8453d09`..`681aabd4`).
- **What worked:** Passed all 690 Jest tests and 249 Chromium e2e tests on `681aabd4`, fixed almost every lock and stream bug (`E1–E6, E8–E10, C1–C6, S1–S8, F1, P1–P2`).
- **Open issues / why it fell out of favor:**
  - **Enclosing function components re-render on every unrelated diff during a lock:** because a parent root can only emit `data-phx-skip` when all descendants are applied (`this.emitCount === emitCountBefore`), unrelated updates during a lock re-render wrappers around the lock, fire spurious `updated` hooks, and close open `<details>`.
  - **Slower empty replies** (+3.5 ms on 3,000 rows) because unlocking re-renders from `Rendered`.
  - **Complexity & edge cases:** largest diff (+1,538 net), required server changes for filtered streams, still had open negative-limit `N9` and rare parked-in-parked-column card stream losses.

### `sd-lock-rerender-opt`
- **Commits:** 6 | **Diff vs. merge-base:** 6 files, `+681 / -379` (+302 net)
- **Approach:** Optimization experiment on top of `sd-lock-rerender` prototyping targeted stream-container patches (`7ee21b48`) and cross-view ref release / portal parking (`f7b842ac`). Superseded once the investigation pivoted to view-clone and pending-patch approaches.

---

## Family 3: Minimal Pending-Patch Prototype

### `sd-relaxed-lock`
- **Commits:** 3 | **Diff vs. merge-base:** 4 files, `+335 / -148` (+187 net)
- **Approach:** Clean, tiny prototype asking: *what if we simply hold the server's `toEl` as a pending patch on each locked element instead of cloning the live DOM or re-rendering the view?*
- **What worked:** Proved the core primitive (`PendingPatch` map of `fromEl -> toEl`) works with a single morphdom pass and zero view cloning.
- **Limitations:** Intentionally minimal — did not handle streams under locks, cross-boundary parking for hooks/components/nested LVs, component-only diffs into locked subtrees, `PHX_SKIP` merging/stealing, single-step replies, or portals. Became the direct foundation for `sd-lock-pending`.

---

## Family 4: Full-View Inert Clone + Linked Replay

### `sd-view-clone-versions`
- **Commits:** 3 | **Diff vs. merge-base:** 9 files, `+977 / -254` (+723 net)
- **Approach:** First view-clone iteration: create a lazy copy of the view when locked, patch the copy with `DOMPatch`, and replay onto the page using per-element version numbers. Also introduced genuine-gap component retention (`9e0953ef`).

### `sd-view-clone`
- **Commits:** 7 | **Diff vs. merge-base:** 8 files, `+931 / -259` (+672 net)
- **Approach:** Dropped element versions and replayed the whole view clone through morphdom (`34dc8f3a`), later adding a fix (`861c4d07`) to leave untouched stream rows alone (`S9`).
- **Limitations:** Full-clone morphdom replay was expensive on empty replies (~6 ms on 3,000 rows) and could disturb client-mutated DOM and `phx-update="ignore"` regions.

### `sd-view-clone-cid-skip`
- **Commits:** 7 | **Diff vs. merge-base:** 8 files, `+898 / -259` (+639 net)
- **Approach:** Sibling experiment off `sd-view-clone` that skips unrelated branches when the clone only receives component diffs (`a48e5a14`).

### `sd-view-clone-visited`
- **Commits:** 13 | **Diff vs. merge-base:** 8 files, `+953 / -259` (+694 net)
- **Approach:** Marked visited elements on the clone during `patchClone` so replay only diffs changed branches. Added the `client state` random-session comparison (`0314fd36`).
- **Limitations:** Still ran a second morphdom pass from the copy to the page, which could only match by ID (losing client-added children, stopping at `phx-update="ignore"`, moving matched nodes into the source tree, and still costing ~6 ms on empty replies for 3,000 rows).

### `sd-view-clone-links`
- **Commits:** 18 | **Diff vs. merge-base:** 9 files, `+1,428 / -341` (+1,087 net; ~942 non-comment) | **Min+Gzip:** 44.0 KB
- **Approach:** Links every node in `ViewClone` bidirectionally to its live node on the page and replaces morphdom on replay with a custom second patcher (`ClonePatch`, ~280 lines) that walks straight to visited nodes. Adds `ComponentPlaces` for continuous moves and genuine-gap parking (`A → absent → B` before `cids_will_destroy` resolves).
- **What worked:**
  - Passed 752 Jest tests, 249 Chromium e2e tests, 24,000 `page with locks` fuzz runs, and 20,000 `client state` fuzz runs.
  - Empty reply cost dropped back to 0.1 ms (matching `main`).
  - Handles genuine-gap component reuse cleanly.
- **Open issues / trade-offs:**
  - **2–2.5× slower on locked updates** (32.5 ms vs. 13.0 ms on 3,000 rows; 17.1 ms vs. 6.6 ms on 2,000 rows) because every diff while locked must patch the full clone first.
  - **Two DOM patchers** (`morphdom` + `ClonePatch`) that must stay behaviorally aligned (form fields still delegate back to morphdom).
  - **Still open in `bugs.md`:** `C6`, `N5`, `N7`, `N8`, `N9`/`N10`, `N14`, `N19` return-across-gap stream order, and `N20` child LV updates while off-page.

---

## Family 5: Pending Patch + Pure Stream Simulator + Keyed Parking

### `sd-lock-pending` (current branch, `7027ac67`)
- **Commits:** 4 | **Diff vs. merge-base:** 6 files (`constants.ts`, `rendered.js`, `element_ref.ts`, `pending_patch.ts`, `dom_patch.ts`, `view.ts`), **+1,578 net non-comment lines** (`+1,929 / -351`) | **Min+Gzip:** 45.1 KB (`46,198 B`) | **Server changes:** None
- **Approach:** Extends `sd-relaxed-lock`'s single-patcher primitive into a full solution without cloning the view:
  - `PendingPatch.patches`: stores the latest server `toEl` per locked element, merges `PHX_SKIP` subtrees across consecutive diffs (`mergeSkipped`) and across locked/unlocked boundaries (`takeSkippedUpdate` with a lazy `magicIds` cache), and selectively subsumes descendant pending patches.
  - `PendingPatch.streams` + `simulateStream`: `Rendered.comprehensionToBuffer` emits a tiny `<template data-phx-stream-id="ref">` marker (6 lines in `rendered.js`, zero server changes). `extractStreams` peels stream ops off `toEl` (deduplicating `(container, ref)` markers), queues ops per container with per-ref reset scoping, and reconciles via an O(N) pure ID-array simulator + `DocumentFragment` batch insertion in `applyStream`.
  - `PendingPatch.parked` + `View.withDiscardBatch`: batches DOM removals across patch/flush boundaries, runs fixed-point reachability over connected patches, streams, and parked subtrees, parks referenced keyed elements/components/child views off-DOM, and prunes unreachable patches/stream queues while reporting never-shown LiveComponents to `cids_will_destroy`.
  - Single-step reply-with-diff (`releaseRefs` strips locks upfront without a vestigial `undoRef`, applies diff + `flushPending` inside one `withDiscardBatch`, then dispatches deferred undo events).
- **What worked:**
  - **Performance:** ~1.0× `main` on ordinary updates, locked updates (2k–3k rows and 2k components), empty replies, and bulk 2k/8k stream inserts (~1.0–1.1× `main`); ~1.5× `main` on clearing 8,000 stream rows (16.1 ms vs. 10.7 ms).
  - **Bugs fixed:** All 26 in-scope lock bugs (`E1–E6, E8–E10, C1–C6, S1–S9, P1–P2`), `F1`, `E7` (structural/lock), plus non-lock stream bugs `N5–N10`, `N12`, `N14`, and continuous-move `N19`/`N20`.
  - **Verification:** All 557 unit/integration Jest tests pass (including 97 tests in `locked_elements_test.ts`), **9,000/9,000** `components` fuzz seeds pass (1–9000), **9,000/9,000** `page with locks` fuzz seeds pass (1–9000, including Seeds 1390, 3668, 4222, 4653, 7586), and **0/500** `client state` seeds lose marks (Seed 91 fixed; only Seed 423 retains extra marks via `PHX_SKIP`).
- **Trade-offs / remaining items:**
  - Does not implement the separate genuine-gap parking branch goal (`A → absent → B` across separate diffs).
  - `PendingPatch` concentrates subtle cross-tree invariants (`PHX_SKIP` merging/stealing, subsumption, stream queue reachability, parked component targeting).
  - Non-lock items from `main` not yet pulled in: `N1` (`morphdom` bump), `N3`, and the 7 non-lock portal fixes.
  - E2E `issues/4212.spec.js` expects an intermediate `moved` event that direct-at-`:at` insertion avoids (same as `sd-lock-rerender`).

---

## Family 6: Decoupled Pure-Array Streams + Layered Lock Comparisons

### `sd-stream-fixes` (`538b2369`, off `main`)
- **Commits:** 10 (`a9be01fb` .. `1d52e9c4`, `538b2369`) | **Diff vs. `main`:** 5 JS/TS files (`constants.ts`, `rendered.js`, `stream.ts`, `dom_patch.ts`, `view.ts`), **0 `priv/static` changes** | **Server changes:** None
- **Approach:** Standalone extraction of the pure ID-array stream engine (`stream.ts`: `extractStreams`, two-pass `simulateStream` returning `repositioned`) + `<template data-phx-stream-id>` markers in `rendered.js` + `applyStream` with minimal reposition-only DOM moves, lazy per-patch CID index, portal-aware evicted & deferred-portal CID reporting, explicit `"fading"` marker, `completeStreams = false` in `teleport()`, recursive merge of disconnected deferred portal templates (preserving stream rows, `data-phx-skip` components, nested deferred templates, and reporting dropped CIDs), scoped private-lock-clone lookup (0 lock scans on normal bulk inserts), `"unmounted"` tracking for both row roots and nested descendants, consolidated `sweepUnusedPortals` (including `phx-remove` transitions and nested LiveView teardown), `DocumentFragment` bulk insert, and `child.isConnected`-guarded `moveBefore`.
- **Verification:** **27/27 Jest suites (508/508 tests**, including 46/46 in `stream_fixes_test.ts`); 244/244 Chromium E2E at `40b4d0dc` (re-run pending devcontainer availability).

### `sd-view-clone-links-streams` (`8057f857`, merges `sd-stream-fixes` `538b2369`)
- **Commits:** `4ca5775e` .. `6ed1bc5e`, `8057f857` (**0 `priv/static` changes** vs. `main`) | **47.5 KB** (47,533 B) min+gzip
- **Approach:** Layers `sd-view-clone-links` (`ViewClone`, `ClonePatch`, `ComponentPlaces`) onto `sd-stream-fixes`, incorporating Rounds 1–5 + Final + Verification Codex/Claude review fixes, dropping optional genuine-gap `pendingRemoval` parking (`A → absent → B` across separate diffs is deliberately excluded; `ViewClone` exists at most while `hasLocks() || !el.isConnected`), and unifying CID lifecycle & portal teardown:
  - Uses `simulateStream.repositioned` so delete+reinsert, reset, and limit-evict+reinsert all replay exact order via `ClonePatch.patchStream` while performing minimal DOM moves, anchoring appends before trailing non-stream children only, and skipping `!isUsed` fading siblings.
  - Syncs `PHX_STREAM_REF` in `ClonePatch.patchStream` on skipped component moves and shares a unified `StreamTransferState` (`pendingRemoves`, `streamRestorables`, `deferredStreamDiscards`) across sibling component patches.
  - **Single generic CID liveness invariant (`findDeadCIDs` + `walkRenderedCIDs` + `withRemovalBatch` + DOM-anchored root-only `ignoredCIDs`):** A CID in `Rendered` is alive iff mounted in DOM (live, copy, parked, or copy portal templates), anchored as a root on a live `phx-update="ignore"` or plain `<template>` element (synced via `DOM.copyIgnoredCIDs` across `ViewClone` and `ClonePatch`), OR transitively referenced in `Rendered` from the view root or a placed/anchored CID. Storing only graph roots lets `send_update` release dropped children under hidden parents cleanly, batching avoids per-CID `querySelector` scans, diff-only candidates skip the fast path, `withRemovalBatch` skips flushing on throw, `cids_destroyed` pruning is guarded by `this.rendered === rendered`, and unmounted-but-alive CIDs (`unmountedAlive`) renew `resetRender(cid)` until mounted or unreferenced.
  - **Tag-compatible parking & O(1) lookup (`ViewClone`):** `has(el)` matches `localName + key` so incompatible tag replacements destroy old roots immediately instead of overwriting `parked` and leaking hooks/CIDs; `parkedIndex` + leaf fast-paths eliminate `O(N²)` `querySelector` scans across parked roots.
  - **Consolidated portal teardown (`View.removeUnusedPortals`):** Direct `<template>` removal, parent removal, parked wrapper teardown, nested portals, and `phx-remove` transition completion all flow through `removeUnusedPortals` after same-diff claims settle, destroying hooks, nested LiveViews, and CIDs together.
  - Drops copies of already-fading (`phx-remove`) elements when constructing `ViewClone` (`dropFading`), runs `ViewClone.park` / `parkDescendants` in a single non-recursive pass (Chromium: 972.3 ms → 2.7 ms), and defers updates for parked child LiveViews (`!this.el.isConnected`) into `ViewClone` flushed top-down via `flushConnectedChildren()`.
  - Drops genuine-gap `pendingRemoval` (`8e8dfe18`, -207 net code lines).
- **Verification:** **40/40 Jest suites (845/845 tests)** including **15/15** `locks_test.ts` (500 seeds, 0 `client state` failures), **500/500** `component_ownership_test.ts`, **46/46** `stream_fixes_test.ts`, **38/38** `stream_review_test.ts`, **48/48** `locked_removal_test.ts`, **10/10** `hidden_component_regressions_test.ts`, **15/15** `portal_detach_test.ts`; **249/249** Chromium E2E confirmed by external reviewer.

### `sd-lock-pending-streams` (`f9eed836`, off `sd-stream-fixes`)
- **Commits:** 1 on top of `sd-stream-fixes` | **Lock-layer diff vs. `sd-stream-fixes`:** **+1,219 net non-comment lines** (`+1,558 / -339`); total vs. `main`: **+1,609** | **Min+Gzip:** 45.2 KB (`46,281 B`)
- **Approach:** Rebases `sd-lock-pending` onto `sd-stream-fixes`, delegating `PendingPatch.extractStreams` and `PendingPatch.simulateStream` directly to `stream.ts` for an exact apples-to-apples comparison of the locking layer against `sd-view-clone-links-streams`.
- **Verification:** 29/29 unit/integration Jest suites (568/568 tests, including `stream_fixes_test.ts` and `locked_elements_test.ts`).

