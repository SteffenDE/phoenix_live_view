# LiveView DOM Locking Exploration — Summary

Updated 2026-12-22. Companion documents:
- [branches.md](branches.md) — detailed notes for every lock branch
- [bugs.md](bugs.md) — bug inventory, triage, and historical results
- [guarantees.md](guarantees.md) — public API guarantees vs. review requirements vs. branch goals

---

## Why this problem is hard

When a user triggers an event (`phx-click`, `phx-submit`, `JS.push(..., loading: ...)`), LiveView locks one or more elements (`data-phx-ref-lock`) until the server replies. While a lock is active, other server diffs can still arrive. That means **two server versions exist on the page at once**, and stateful things with identity can cross the boundary between them:

1. **Keyed elements & hooks** (`id`, `phx-hook`, `phx-update="ignore"`, client-mutated IDs)
2. **LiveComponents & function components** (`data-phx-component`, `data-phx-id` / `PHX_MAGIC_ID`, and `data-phx-skip` change tracking)
3. **Streams** (`phx-update="stream"` — delta-only wire ops, untouched rows with client state, limits, resets, multi-stream containers)
4. **Portals & nested LiveViews** (`template[data-phx-portal]`, `data-phx-session` child views, cross-view locks)

Across **14 branches** and **4 architectural families**, every full solution converged to roughly **~950–1,500 net lines of JS/TS** and **~44–45 KB minified+gzipped** (vs. `main`'s 39.7 KB). This strongly reflects a **conservation of complexity**: moving the state between a shadow DOM, `Rendered`, or a `PendingPatch` map changes *where* the invariants live and *what performance profile you get*, not the total amount of state reconciliation required.

---

## Architecture Comparison

| Family / Branch | Core Mechanism | Patchers | Server Changes | Diff vs. Merge-Base (`assets/js/`, `lib/`) | Min+Gzip | Locked 2k/3k Perf vs. `main` | Bulk 8k Stream Insert | Genuine-Gap Parking |
| --- | --- | :---: | :---: | --- | ---: | --- | --- | :---: |
| **`main`** | Per-element private DOM clone (`DOM.private(el, PHX_REF_LOCK)`) | 1 (`morphdom`) | None | baseline | 39.7 KB | 1.0× (broken on locks) | 21.7 ms | No |
| **`sd-lock-fixes` / `laws` / `clones`** | Patched nested clones / shadow copy / vendored morphdom | 1 | None | +597 to +1,321 net | — | 1.2×–10× | — | No |
| **`sd-lock-rerender`** | No clones; track `applied` roots in `Rendered` (`acknowledge()`), re-render view on unlock + separate `Stream` model | 1 (`morphdom`) | Minor (filtered stream inserts) | +1,538 net (13 files) | 44.7 KB | ~1.0× update, slower empty reply (+3 ms), re-renders enclosing fn components | Fast | No (used ownership policy) |
| **`sd-relaxed-lock`** | Minimal prototype: store server's `toEl` as pending patch | 1 (`morphdom`) | None | +187 net (4 files) | — | ~1.0× | — | No (no streams/parking) |
| **`sd-view-clone-links`** | Lazy full-view DOM clone (`ViewClone`) linked 1:1 to live DOM + second patcher (`ClonePatch`) | **2** (`morphdom` + `ClonePatch`) | None | +1,087 net (9 files; ~942 non-comment) | 44.0 KB | **2.0–2.5× slower** while locked; 1.0× reply | 17.6 ms | **Yes** (`ComponentPlaces`) |
| **`sd-lock-pending`** (`7027ac67`) | Hold server's `toEl` per locked element + pure ID-array stream queue (`simulateStream`) + fixed-point keyed parking (`PendingPatch`) | **1** (`morphdom`) | **None** | +1,578 net non-comment (6 files; +1,929 / -351) | 45.1 KB | **~1.0×** update & reply (even with 3k rows / 2k components) | **~1.0–1.1× `main`** insert; **~1.5× `main`** clear | No (continuous moves only) |

---

### Bulk 8,000-row stream benchmark (`main` vs. `sd-lock-pending`, headless Chromium)

| Operation (8,000 stream rows) | `main` | `sd-lock-pending` (`7027ac67`) |
| --- | ---: | ---: |
| Insert 8,000 rows | 29.0 ms (14.6 ms*) | 31.9 ms (15.7 ms*) |
| Clear 8,000 rows | 10.7 ms (6.2 ms*) | 16.1 ms (~13.2 ms*) |
| Insert 8,000 rows while locked* | 13.0 ms | 15.1 ms |
| Unlock 8,000-row list* | 8.1 ms | 9.4 ms |

*\*Independent Chromium numbers from review benchmark.*

---

## Apples-to-Apples Comparison on Shared `sd-stream-fixes` Base

With streams factored out into **`sd-stream-fixes` (`538b2369`)**, both locking architectures sit on the same base branch. After resolving Rounds 1–5 + Final + Verification adversarial reviews from Codex Astra 6.3 (`review-codex*.md`) and Claude Fable 5.2 (`review-claude*.md`), fixing the post-R3 portal findings (`8c103233`), **dropping optional genuine-gap `pendingRemoval` parking (`A → absent → B` across separate diffs)**, and **unifying CID lifecycle under a single reachability invariant (`cd8859f5`, `d30febed`)**:

| Branch | Base | Min+Gzip (`phoenix` ext.) | Jest Suites | `locks_test.ts` (500 seeds) | `component_ownership_test.ts` (500 seeds) | Chromium E2E |
| --- | --- | ---: | --- | --- | --- | --- |
| **`main`** (`128963a8`) | — | **39.0 KB** | — | — | — | — |
| **`sd-stream-fixes`** (`538b2369`) | `main` | **42.1 KB** | **27/27 (508/508)** | — | — | 244/244 at `40b4d0dc` *(re-run pending devcontainer)* |
| **`sd-view-clone-links-streams`** (`4c407db9`) | `sd-stream-fixes` | **55.0 KB** (54,987 B) | **40/40 (951/951)** | **15/15 PASS** (0 `client state` diffs) | **500/500 PASS** | **250/250** *(Chromium E2E at R5)* |
| **`sd-lock-pending-streams`** (`f9eed836`) | `sd-stream-fixes` (`a9be01fb`) | **45.2 KB** | 29/29 (568/568) | 13/15 (1 extra-marks `client state` seed) | — | 243/244 (`4212`) |

### Post-R3 Portal Fixes, Dropping Genuine-Gap `pendingRemoval`, and Rounds 4–5 Fixes
- **Portal fixes (`8c103233`):**
  1. Scanned portal `<template>` contents in `patchClone` (`componentIDsIn(..., true)`) so never-mounted portal components removed before unlock are reported to `cids_will_destroy` instead of leaking on the server.
  2. Reused `this.parkedElements(selector)` in `removeUnusedPortals` so a parked root that is itself `<template data-phx-portal>` keeps its teleported content, hooks, and child LiveViews alive until unlock.
  3. Added leaf early-return (`!el.firstElementChild`) to `DOM.portalRoots`.
- **Dropping genuine-gap `pendingRemoval` (`8e8dfe18`, -207 net non-comment lines in `assets/js/`):**
  - Removed `view.pendingRemoval`, `clone.pendingRemoval`, `ViewClone.holdRemoved`, `DOM.isLocked`'s `"expiredLock"`, `view.patchWaiting`, `view.canWait`, `view.indexComponents`, `view.reclaimComponent`, `view.clearPendingRemovals`, `ComponentPlaces.isComplete`, and `DOMPatch`'s `detached` mode.
  - Moved `pruneVisited()` onto `ViewClone` and unified `View`'s CID collection helpers (`componentSelector`, `collectCIDs`).
  - `ViewClone` now exists at most while `this.hasLocks() || !this.el.isConnected` (created on the first diff in that state and released on the next patch from the copy once unlocked). Single-diff component moves (`ComponentPlaces.detached`) and locked-destination parking (`clone.parked`) remain 100% intact.
  - Note (R4-3 / R4-4): `Rendered.mergeKeyed` retains only the latest stream diff per stream for an absent component (matching `main`), and locked-source adoption after a split remove+insert reuses the card element/hook/lock while re-rendering inner stream rows from server state.
- **Rounds 4–5 fixes (`review-codex-r4/r5.md` & `review-claude-r4/r5.md`):**
  - **Base (`eab5beec` + `40b4d0dc`, Codex R4 #1, R5 #3/#4/#5, Claude R5-3):**
    - `findLiveElement` searches active private lock clones (including portal template contents inside them) **only** for stream containers and explicit cross-stream transfers/skips (`searchDeferredClones`), keeping bulk inserts at **0 lock scans** (~41 ms for 8,000 rows with 200 locked elements in Chromium vs. 4,532 ms before).
    - Deferred portal templates inside private lock clones only teleport once connected (`el.isConnected`), preserving initial portal streams and preventing premature CID teardown.
    - Private lock clone stream rows skip `phx-remove` commands while detached, mark themselves `"unmounted"`, and mount their hooks once when transferred to a connected stream.
  - **HEAD (`064aa750` + Round 5 commit, Claude R4-1/R4-2/R5-1/R5-2, Codex R4 #3/#4/#5, R5 #1/#2):**
    - `ViewClone.dropFading` drops copies of already-removing (`phx-remove`) elements on copy creation so locks taken mid-fade cannot resurrect deleted rows.
    - `ViewClone.park` / `parkDescendants` run in a single non-recursive pass (200-row nested table removal in Chromium: **972.3 ms → 2.7 ms**, 360× faster).
    - `ViewClone.adopt` checks active `portalFragments()` rather than any `DocumentFragment`.
    - Portal wrapper teardown parks surviving descendants in `dom_patch.ts` (`onBeforeNodeDiscarded`), `view.ts` (`removeUnusedPortals`, looping for nested portals and re-swept after destroying obsolete parked hosts in `patchFromClone`), and `clone_patch.ts` (`patchPortal` via `parkDescendants` before replacing a tag-changed wrapper).
    - Replaced `clone.removedCIDs` with `View.withRenderedChildren(cids, present)` inside `maybePushComponentsDestroyed`, filtering out present parents first so children inside `phx-update="ignore"` are never destroyed ahead of a still-visible parent (`6e35e3da`).
    - Parked surviving keyed descendants (even inside detached wrappers where `closestViewEl` is null) before destroying obsolete parked wrappers in `patchFromClone`, keeping hooks and nested LiveViews connected when a parked wrapper changes ID (`6e35e3da`).
    - Tracked intermediate children replaced under `clone.waitingForRemoval` (walking `Rendered` only when a diff actually touches a waiting parent or one of its unseen children, O(diff) on unrelated diffs) and released unreferenced ones once the last lock clears (`6e35e3da`).
    - Added `View.excludeIgnoredReferences` in `maybePushComponentsDestroyed` (both before `cids_will_destroy` and before `cids_destroyed` confirmation), guarded by `noteIgnoredContent` (`skippedComponents`) so pages with ordinary client-side `phx-update="ignore"` widgets pay zero `Rendered` traversal overhead; deferred CIDs renew `resetRender(cid)` and are tracked in `ignoredRemovals` for re-evaluation on subsequent updates so components returning from ignore render in full and final removals from ignore don't leak (`05cd9977`, `16ea9d1b`). Also keeps the check active while `clone.waitingForRemoval.size > 0` so a locked parent that dropped the last ignored region from the copy cannot have its hidden child destroyed ahead of it (`7e5d17e2`).
    - **Final review fixes (`review-codex-final.md` & `review-claude-final.md`):**
      - **Base (`1d52e9c4`):** `teleport()` passes `completeStreams = false` so unlocking an element containing a portal `<template>` never wipes teleported stream rows (Claude F2); `onBeforeElUpdated` carries stream rows across updates to disconnected deferred portal templates (Claude F3 / Codex #2b); `discardDeferredPortalContent` reports CIDs inside discarded private-clone portal templates without firing app removal callbacks (Codex #2a); `restoreStreamDescendants` skips `restoredNodes` for nested descendants of `"unmounted"` clone rows so hooks mount once on transfer (Claude F4 / Codex #3); direct portal removal & `transitionPendingRemoves` destroy nested child views and sweep unused portals (Codex #4); stripped remaining inventory labels from comments.
      - **HEAD (`cd8859f5`, -82 raw JS/TS lines, -344 B gzipped vs. `7e5d17e2`):**
        - **Unified CID lifecycle under a single generic reachability invariant** (`findDeadCIDs` + `walkRenderedCIDs` + `withRemovalBatch`), deleting `destroyingCIDs`, `ignoredRemovals`, `clone.waitingForRemoval`, `clone.unseenChildren`, `touchedWaiting`, `reReportAbsentDiffCIDs`, `excludeIgnoredReferences`, `resetHiddenComponents`, and duplicate walkers. A CID is alive iff mounted in DOM (live, copy, parked, or copy portal templates) OR transitively reachable in `Rendered` from the view root or a mounted CID. Automatically solves Claude F1 (copy-only child when locked parent leaves copy), Codex #5 (component first introduced inside `phx-update="ignore"`), and all prior ignored/locked-parent CID cases with one batched `cids_will_destroy` per update.
        - **Tag-compatible parking + displaced parked safety (Codex #1):** `ViewClone.has` checks `localName + key` so successive same-ID tag replacements destroy obsolete roots immediately instead of overwriting `parked` and leaking hooks/CIDs; `setParked` also tracks any displaced entry for teardown.
        - **O(1) parked descendant lookup (Codex #7):** Replaced `O(N²)` `querySelector` scans over `clone.parked` with a lazy `parkedIndex` + leaf fast-paths in `findParkedDescendant`, `separateParkedComponents`, and `parkedElements` (0 queries for 200 leaf parked roots vs. 40,000).
        - **Consolidated portal teardown (Codex #4):** Removed half-duplicate direct portal teardown from `DOMPatch.onBeforeNodeDiscarded` so direct `<template>` removal, parent removal, parked removal, and `phx-remove` transition completion all flow through `View.removeUnusedPortals` (preserving same-diff claims and destroying nested LiveViews).
    - **Verification round fixes (`review-codex-verify.md` & `review-claude-verify.md`):**
      - **Base (`538b2369`, V-B1a/V-B1b & nested deferred portals):** `onBeforeElUpdated` merges disconnected deferred portal templates recursively (preserving stream rows, `data-phx-skip` components/magic subtrees, and nested deferred templates) and reports dropped CIDs without reporting surviving ones.
      - **HEAD (`d30febed`, `6ed1bc5e`, `8057f857`, V-H1a/V-H1b, Codex §3 & post-d30febed cleanup):** Diff-only CID candidates skip the `findDeadCIDs` fast path so components inside plain `<template>` tags or parser-dropped roots (nested `<form>`) are kept alive via `Rendered`; `withRemovalBatch` skips flushing if a patch throws; `noteIgnoredContent(fromEl, toEl)` anchors only root hidden CIDs on both `phx-update="ignore"` elements and plain `<template>` elements (guarding `template instanceof HTMLTemplateElement` against foreign namespaces, synced via `DOM.copyIgnoredCIDs` across `ViewClone` and `ClonePatch.create`, without replacing unchanged template content on updates); `placements(selector)` unifies `collectPresentCIDs` and `collectIgnoredCIDs` (-11 net source lines); `cids_destroyed` pruning is guarded by the originating `Rendered` instance.

### Blind Multi-Agent Review Rounds (R1–R7) & Extraction (`47b147d6` → `4c407db9`)

Following the initial Astra 6.3 assessment (`astra-assessment.md`) and **7 blind review rounds** across Fable 5.2, Opus 5.6, Astra 6.3, and Gemini Carbon (`blind-r1-*.md` through `blind-r7-*.md`), all confirmed release blockers were fixed and verified:

- **Pre-blind fixes (`47b147d6`):** Pinned `morphdom` to `d0397c55` (`N1`), integrated `N3` (`Rendered` skip fix), fixed portal target replacement CID loss, clone stream transfers, and taken-component detachment.
- **Blind R1 (`196b6d25`):** Fixed `body`/`html` parsing, scoped stream container lookup (`findScopedById`), portal target/retarget/detached lifecycle, fading ancestors, hooked portal `targetOf`, and O(1) live magic-ID indexing in `ViewClone`.
- **Blind R2 (`0f6797d5`):** Routed `applyJoinPatch` through `ViewClone` when `hasLocks()`, fixed parked child joins/portals/routing, `delete` + `update_only` row handling, zero-scan stream lookup, portal-first drain, template `hasChanged`, and same-stream component restore.
- **Blind R3 (`baa40b42`):** Fixed retained stream rows losing moved hooks/child LiveViews, nested stream update ordering before parent morphs, detached portal locks surviving reconnect, and sticky/child view teardown.
- **Blind R4 (`c53319a2`):** Fixed fading `getNodeKey` collision (returning a unique key instead of `null`), replaced per-node `DOM.isFading` ancestor walk with O(1) `fadingCounts` + `return true` in `onBeforeElUpdated` (**making unlocked patches ~1.4–2× faster than `main` in Chromium**), fixed list-to-stream mode switches, portal skip/root-ID transitions, ignored-stream CIDs, and sticky navigation.
- **Blind R5 (`3ba73bb6`):** Fixed `<select>` streams, ignored `ComponentPlaces`/CIDs, detached portal hook mounting, cross-view lock cleanup, and moved stream row deletes.
- **Blind R6 (`ab4f5de4`):** Fixed `ComponentPlaces.detach` portal scope (`DOM.portalRoots` only when `this.clone` is active), stream-to-ordinary claims, disjoint stream resets, and nested view boundaries; dropped `removedStreamNodes` tracking as contrived client-side DOM mutations under locks are out of scope.
- **Blind R7 (`2bd69951`):** Guarded `patchFromClone` against cross-view re-entrancy when destroying a child LiveView that locked a parent element, and added `DOMPatch.destroyChildViews` on join stream cleanup. (Fable R7's `cids_destroyed` starvation under continuous `send_update` was confirmed intentional per `lib/phoenix_live_view/diff.ex:878`.)
- **Module extraction (`4c407db9`):** Extracted `CIDTracker` (`assets/js/phoenix_live_view/cid_tracker.ts`, 646 lines) and `PortalManager` (`assets/js/phoenix_live_view/portal_manager.ts`, 235 lines) from `view.ts` (4,133 → 3,332 lines; −801 lines). Total diff vs. `main` across `assets/js/phoenix_live_view/`: **16 files, +4,995 / −734 lines** (40/40 Jest suites, **951/951 tests passing**; `tsc`, `eslint`, and `git diff --check` clean).

*\*248/249 on initial parallel pass (`issues/3530.spec.js` console-log timing flake); `issues/3530.spec.js` passed 5/5 on rerun and tightened `issues/4212.spec.js` (`[{ type: "moved", id: "el-c" }]`) passed. Opus R5 later confirmed 250/250 Chromium E2E passing with a HEAD bundle.*

### Latest Chromium Benchmarks (`sd-view-clone-links-streams` `da80ae24`)

| Scenario (median ms, headless Chromium) | `main` | `sd-view-clone-links-streams` |
| --- | ---: | ---: |
| Insert 8,000 stream rows | 18.6 ms | **23.4 ms** |
| Delete half of 2,000 streamed components | 23.4 ms | **4.8 ms** (4.9× faster than `main`) |
| Insert 300 plain rows into 3,000-row list (unrelated lock — P1) | 1.8 ms | **8.5 ms** |
| Insert 300 component rows into 3,000-row list (no lock — R2 Perf) | 3.9 ms | **7.8 ms** |
| Insert 300 component rows into 3,000-row list (unrelated lock — R2 Perf) | 3.3 ms | **15.9 ms** |
| Delete 1,000 of 2,000 updated rows while list locked (R3-3) | — | **3.0 ms** (ack **8.9 ms**) |
| 50 single-row appends on 5,000-row list (P3) | 75.9 ms (1.52 ms/op) | **124.0 ms (2.48 ms/op)** |

### Round 3 Resolution (`review-codex-r3.md` & `review-claude-r3.md`)
- **All Round 3 findings resolved (`0d320fc0` & `da80ae24`):**
  - **Codex R3 #1 + Claude R3-3:** Removed mid-patch `clone.visited` deletion in `applyStream` and moved pruning to a single O(V) pass at the end of `patchClone` (`v.isConnected` fast-path + detached root set for portals/`pendingRemoval`). Preserves deferred edits on moved locked descendants and cuts R3-3 from 4.5M `contains` calls to **0** (**3.0 ms** in Chromium).
  - **Codex R3 #2 + Claude R3-5:** Indexed newly rendered children inside patched `pendingRemoval` parents (`patchWaiting`), walked newly introduced child CIDs under already-destroying parents in `reReportAbsentDiffCIDs` (keeping never-removed ignored-region components untouched), and cleared returned CIDs from `destroyingCIDs`.
  - **Codex R3 #3:** `DOM.portalRoots(el)` now includes `el.content` when `el` itself is `<template data-phx-portal>`, and portal template removal invalidates `clone.portalRootsCache`.
  - **Claude R3-1:** Replaced all `pendingRemoves.includes` fading checks (and `ComponentPlaces`'s 4th param) with a single `"fading"` private marker set when `runPendingRemoves` actually begins transitions — fixing `phx-remove` LiveComponent moves into portals without a lock.
  - **Claude R3-2:** `ClonePatch.patchStream` skips `!isUsed` siblings when comparing `nextSibling !== anchor`, keeping fading rows in place on reset/reposition under locks too.
  - **Claude R3-4:** Removed `multiOp`/`ownedByOp` from `simulateStream` (two-pass resets/deletes-before-inserts matches `main` and works consistently regardless of whether another stream changed in the same diff).
- **Documented trade-offs & scope notes:**
  - **Codex #5:** Transient duplicate ID when a filtered row changes HTML tag while leaving a locked source (settles cleanly on unlock).
  - **Codex #8 & standalone base scope:** Standalone `sd-stream-fixes` inherits `main`'s private-clone unlock checkbox replay and `main`'s cross-stream move limits on existing destination rows / sibling component patches; all are fixed on `sd-view-clone-links-streams`.
  - **Shared-container two-pass semantics:** For two streams sharing one container, all resets and deletes of a diff are evaluated before its inserts (matching `main`; Claude's 0-failure fuzz runs assume this two-pass model).

---

## Front-Runner Trade-offs: `sd-lock-pending` vs. `sd-view-clone-links`

### Where `sd-lock-pending` wins
- **Single DOM patcher (`morphdom`):** Eliminates `ClonePatch` (~280 lines) and any risk of subtle drift in attribute/form/hook/portal handling between two patchers.
- **No full-view clone overhead:** Updating 2,000–3,000 rows or 2,000 components while an unrelated button is locked stays **~1.0× `main`** (6.8 ms vs. 17.1 ms on `links`; <0.1 ms vs. 2.8 ms on component-only diffs).
- **Pure-array stream engine fixes non-lock stream bugs too:** `simulateStream` + `applyStream` fixes **`N5`**, **`N6`**, **`N7`** (positive `:at` hang), **`N8`** (mixed `:at` order), **`N9`/`N10`** (both positive and negative limits ignoring empty-state rows), **`N12`**, **`N14`**, and **`C6`** — several of which remain open on `sd-view-clone-links`.
- **Detached child LiveView updates (`N20`):** `findComponent` and `findLiveElement` fall back to querying a detached `this.el`, allowing updates to reach a parked child LiveView while its card waits for a locked destination.

### Where `sd-view-clone-links-streams` wins
- **Conceptually uniform shadow state:** Because `DOMPatch` runs normally on the inert clone, `data-phx-skip` never has to be merged or stolen across separate pending trees — the clone itself *is* the complete latest server tree.
- **Zero `client state` diffs on the lock fuzzer:** Passes 20,000/20,000 `client state` fuzz runs (whereas `sd-lock-pending` has 1 benign diff in 500 seeds — Seed 423 + the `E7` named test — where `sd-lock-pending` retains *more* client marks than unlocked via `PHX_SKIP`; 0 seeds lose client state).

---

## Open Considerations Before Merging

1. **Genuine-gap parking (`A → absent → B` across separate diffs):** **Decided — deliberately excluded** on `sd-view-clone-links-streams` (`8e8dfe18`), cutting ~207 net code lines and keeping `main`'s immediate teardown timing.
2. **Independent non-lock fixes:**
   - **`N1`** (`morphdom` `1f62b767` → `d0397c55`), **`N3`** (`Rendered` skip fix), and **non-lock portal fixes** are all **included** on `sd-view-clone-links-streams`.
3. **Changelog / behavior notes vs. `main`:**
   - Stream `:at` and `:limit` count stream items only (ignoring non-stream children such as empty-state placeholders); leading non-stream children in a stream container always stay after stream items (matching docs).
   - Unlocked patches are ~1.4–2× faster than `main` in Chromium (via O(1) `fadingCounts` and `return true` in `onBeforeElUpdated`); patches while a lock is active pay a one-time full-view copy (~0.6 ms/1k nodes) and ~2–3× per diff until unlock.
   - Rebuild committed `priv/static` bundles and run full Playwright E2E (Chromium/Firefox/WebKit) + Elixir tests before final merge.
4. **E2E test `issues/4212.spec.js`:**
   - Tightened on `sd-view-clone-links-streams` (`[{ type: "moved", id: "el-c" }]`) and passing in Chromium E2E.
