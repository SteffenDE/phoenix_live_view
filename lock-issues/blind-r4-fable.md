# Blind review R4 (Fable): `sd-view-clone-links-streams` at `baa40b42`

Date: 2026-12-22. Reviewed `git diff main...HEAD -- assets/js/` without reading anything in `.workspace/`.
No tracked file was edited, no branch was switched, no subagent was used.

## Verdict

- **One confirmed release blocker**: a performance regression that affects every DOM patch, locked or not (B1). The fix is small and I verified a prototype.
- **No correctness blocker found.** About 20,000 randomized sessions and 60 hand-built scenarios found no wrong final DOM, no duplicate IDs at rest, no hook leak, no crash, and no CID leak on the branch.
- Several behavior changes relative to `main` are listed as non-blockers. Most are fixes of `main` bugs. Two deserve a conscious decision (N3, N6).

## Confirmed release blocker

### B1. `DOM.isFading` in `getNodeKey` makes every patch 1.4x to 4.6x slower than `main`

**Where**

- `assets/js/phoenix_live_view/dom_patch.ts:585-592`: `getNodeKey` calls `DOM.isFading(node, view.id)` for every node.
- `assets/js/phoenix_live_view/dom.ts:905-910`: `isFading` walks the whole ancestor chain and reads an expando (`DOM.private(cur, "fading")`) on each ancestor.
- `node_modules/morphdom/src/morphdom.js:143-160` and `:223-229`: morphdom calls `getNodeKey` for every node in `indexTree`. It also re-runs `indexTree(fromEl)` for every updated element, because `onBeforeElUpdated` returns an element (`dom_patch.ts:947`, `return fromEl`). That re-indexing also exists on `main` and already costs O(nodes x depth).

The new ancestor walk multiplies that cost by the depth again. The cost is paid on every patch of every view, with or without locks, even when no element is fading. Fading elements only exist while a `phx-remove` transition runs.

`applyStream` adds a second, smaller cost: it calls `isAlreadyFading(child)` for every child of the stream container on every stream operation (`dom_patch.ts:988`).

**Measurements** (headless Chromium 156, macOS arm64, minimum of 2 or 3 runs, 2026-12-22, synthetic pages)

Depth sweep with 3,000 rows or stream items. "depth+N" means N extra wrapper `<div>` levels around the list. Typical application pages nest content 10 to 20 levels deep.

| Workload | depth+0 | depth+8 | depth+16 | depth+24 |
| --- | --- | --- | --- | --- |
| Title change, 3,000-row table (per patch, main -> branch) | 43 -> 60 ms (x1.40) | 63 -> 136 ms (x2.17) | 83 -> 240 ms (x2.89) | 103 -> 379 ms (x3.70) |
| Title change, 3,000-item stream page | 3.2 -> 5.2 ms (x1.63) | 13.6 -> 39 ms (x2.88) | 24.8 -> 89 ms (x3.60) | 34.6 -> 159 ms (x4.60) |
| Single stream append, 3,000 items | 2.7 -> 6.0 ms (x2.19) | 13.5 -> 41 ms (x3.05) | 24.4 -> 92 ms (x3.78) | 35.2 -> 164 ms (x4.65) |

2,000 keyed rows at depth+10:

| Workload | main | branch | ratio |
| --- | --- | --- | --- |
| Remove all rows, add back (x3) | 144 ms | 283 ms | x1.97 |
| Replace rows with different IDs (x4) | 190 ms | 367 ms | x1.93 |
| Change text of all rows (x5) | 214 ms | 475 ms | x2.22 |
| Shuffle keyed rows (x4) | 90 ms | 191 ms | x2.12 |
| Locked form: change all rows (x5), then ack | 215 ms | 662 ms | x3.08 |
| Locked form: replace rows (x4), then ack | 201 ms | 543 ms | x2.70 |
| Locked form: shuffle rows (x4), then ack | 96 ms | 272 ms | x2.84 |

CPU profile (depth+16, 3,000-item stream page, 50 title changes): `main` 1,625 ms, branch 5,792 ms. 95.3% of the branch time is self time of `indexTree`, which has `getNodeKey` and `isFading` inlined.

**Proof of cause.** I stubbed `isFading` to `return false` in a copy of the bundle (`browser/lv_new_nofade.js`). All unlocked workloads returned to parity with `main` (x0.86 to x1.07; single stream operations x1.07 to x1.30).

**Fix, verified on an untracked copy of the sources** (`blind-r4-fable-probes/patched-src/`)

1. Keep a counter of fading elements and return early from `DOM.isFading` when it is zero. Increment where `runPendingRemoves` sets the private (`dom_patch.ts:1575`), decrement where it is deleted (`dom_patch.ts:1583`). Result: parity with `main` for unlocked patches (x1.02 to x1.05), locked patches x1.78 to x1.98.
2. Optional, larger win: return `true` instead of `fromEl` at `dom_patch.ts:947`. The branch no longer returns a cloned tree from `onBeforeElUpdated`, so morphdom's per-element re-index is not needed. With both changes the branch is faster than `main` and no longer depends on depth: x0.55 to x0.72 for the keyed-row workloads, x0.04 to x0.79 in the depth sweep (for example 24.8 ms -> 1.5 ms per patch on the depth+16 stream page). Locked workloads drop to x1.25 to x1.48.

Validation of the prototypes: the full Jest suite passes with change 1 and with changes 1+2 (918 of 918 tests each). With changes 1+2, 1,500 lock fuzz sessions (seeds 800000 to 801499) passed all six model checks. The stream differential (3,000 sessions), lock differential (600), component differential (300) and nested LiveView differential (600) gave the same result pattern as the unpatched branch: no crash, no duplicate ID, no invariant violation, final DOM equal to `main` in the lock differential. The counter prototype loses only the fast path if a transition callback never runs; a real implementation should reset it when a view is destroyed.

## Non-blockers

### Performance

**N1. A diff that arrives while any lock is held costs about twice a normal patch.** The diff is applied to the `ViewClone` and then to the page. After the B1 fix the measured factor is x1.8 to x2.0 (x1.25 to x1.5 with the optional change). The first diff under a lock also clones the whole view (`view_clone.ts:44-62`): `importNode` plus two `WeakMap` entries per node. `main` cloned only the locked subtree. Overlapping events are common during fast typing with latency, so this path is hot on large pages. Flat 5,000-row table, 30 overlapping change events with reply diffs: 65 ms -> 144 ms per reply with `isFading` stubbed.

**N2. Single stream operations scan the whole container.** `applyStream` builds `liveMap`, `initialIds`, several `Set`s and a `Map` copy for every operation (`dom_patch.ts:977-1007`, `stream.ts:200-211`). With `isFading` stubbed, one append to a 5,000-item stream costs 5.0 ms against 3.9 ms on `main` (x1.3). `main` is also O(n) here.

**N3 (perf part). Component diffs that touch two or more CIDs** run `collectPresentCIDs` (`view.ts:3579`), a `querySelectorAll` over all components. 0.13 ms -> 0.42 ms per update with 2,000 components. Negligible in absolute terms.

### Behavior changes relative to `main`

**N3. Leading non-stream children move behind stream items when a stream container is rendered fresh.** `stream_leading_child_probe.ts`:

| Case | main | branch |
| --- | --- | --- |
| Live navigation or container added by an update: `<ul phx-update="stream"><li id="header">` + items | `header,i1,i2` | `i1,i2,header` |
| Dead render, then join | `i1,i2,header` | `i1,i2,header` |

`main` is inconsistent between the two paths. The branch always places stream items before a leading non-stream child (`dom_patch.ts:980-1000`, `nonStreamAnchor`). The documented empty-state pattern (`class="only:block hidden"` first child) is not affected visually. A visible leading child (header row, sentinel) changes position after live navigation. Decide whether this is intended and mention it in the changelog.

**N4. Positive `:at` and limits no longer count non-stream children.** `main` indexes into all children and its limit can evict the empty-state element. The branch counts stream items only (`stream.ts:277-325`). The guide says non-stream items "are affected by the `:at` option"; that sentence needs an update.

**N5. Multiple inserts with limits in one diff can end with a different DOM than `main`.** 291 of 1,500 bulk sessions (`stream_diff_probe.ts`, `CFG=bulk`). Example: container `[b-4, b-5]`, one diff inserts `b-6`, `b-8`, `b-5` with `at: 0, limit: 2`. `main` ends with `[b-8, b-6]`, the branch with `[b-5, b-8]`. The branch matches applying the inserts one after another. In the same cases `main` calls `updated()` on hooks of evicted items and never calls `destroyed()`; the branch calls `destroyed()`. I consider the branch correct.

**N6. The client sends extra `cids_will_destroy` messages.** 42 of 600 lock-free sessions (`comp_diff_probe.ts`). The branch reports a CID whenever a component diff arrives for a component with no DOM placement and no reference in `Rendered` (`view.ts:3408-3443`, `classifyDeadCIDs`). This happens when `send_update` reaches a component that the client already reported but the server has not deleted yet. The final DOM and the set of destroyed CIDs matched `main` in all 600 sessions and nothing leaked. The server ignores marks for unknown CIDs. One theoretical risk: a component inside a stream item whose DOM was detached by client code without `phx-update="ignore"` would now be destroyed on `send_update`. I did not construct that case.

**N7. Transient duplicate IDs while an element fades out and the server re-adds it.** Scenario R-A in `scen_misc_probe.ts`: during the transition the page holds the fading `#m` and a new `#m`. After the transition only the new one remains. `main` reuses the fading element and then removes it, so the element is missing at the end. Diffs wait for transitions in `requestDOMUpdate`, so this needs a patch that bypasses it, for example an ack without diff that runs `patchFromClone` (`view.ts:2102-2104`, `2192-2196`).

**N8. Undo events fire after the patch and in more cases.** `phx:undo-lock:<ref>` and `phx:undo-loading:<ref>` are dispatched after the reply diff is applied (`view.ts:2187-2199`); `main` dispatched before. The branch also dispatches for locked elements that were moved or parked (3 to 4 of 500 sessions in `lock_diff_probe.ts`), where `main` dispatched nothing and left `lockComplete` promises pending.

**N9. Hooks see fewer redundant callbacks.** In the rejoin and overlapping-lock scenarios `main` calls `beforeUpdate`/`updated` twice for one visible change; the branch calls them once. Mount and destroy balance was identical or better on the branch everywhere.

**N10. While the source of a portal is locked, the teleported content is held back too** (scenarios P-B, P-D, P-E, P-K). `main` updated or removed the teleported content immediately. Final states match.

### Pre-existing on `main`, not caused by the branch

- morphdom re-indexes the subtree of every updated element (see B1). This is where `main` spends 70% to 90% of patch time on deep pages.
- Bugs of `main` that the branch fixes, seen in the differentials: duplicate IDs while locked, stale teleported content after unlock (P-G), exception when a portal target is removed and re-added (P-H), stale or destroyed nested LiveView content after parent locks (34 of 1,200 sessions), wrong `phx-update="prepend"` order under a lock, leftover `phx-click-loading` class with nested locks, hooks mounted twice.

## What was checked

All runs on 2026-12-22, jsdom via Jest unless noted. "Differential" means the same steps ran against `main` (copy from `git archive main`) and the branch.

| Check | Size | Result on the branch |
| --- | --- | --- |
| Repo Jest suite | 918 tests | pass |
| `tsc --noEmit` (sources and tests), ESLint, Prettier | | clean |
| Existing lock model fuzzer on new seeds (6 checks) | 9,000 sessions of 15 steps, 2,800 of 40 steps | no failure |
| Lock fuzzer with hooks on components, stream items and zones; checks hook exists, `mounted - destroyed == 1`, no stray hooks | 1,200 sessions | no failure |
| Stream differential without locks: `at` 0/-1/n, limits, `update_only`, reset, delete, non-stream children, with and without dead render | about 12,000 sessions | identical for plain cases; differences are N3, N4, N5 |
| Lock differential on a hooked page with a form, moving blocks, tag changes, typing | 1,000 sessions | final DOM always equal; no duplicate IDs; differences are N8 and fixed `main` bugs |
| Component differential without locks, DOM and CID messages | 600 sessions | DOM equal; N6 |
| Nested LiveView differential: parent and child locks, moves, removals, child diffs while parked | 1,200 sessions | no invariant violation, no crash, no duplicate ID |
| Portal scenarios with locks, retargeting, nested portals | 11 | final state equal or `main` bug fixed |
| Forms (text, checkbox, select, textarea, focus), `phx-update` ignore/append/prepend, `phx-remove`, sticky JS classes, text nodes, SVG, table, details | 33 | final state equal except N7 and fixed `main` bugs |
| Rejoin with form-recovery locks | 7 | DOM equal |
| Browser benchmarks and CPU profiles | headless Chromium 156 | B1, N1, N2 |

## Not covered

- Playwright e2e tests. They need rebuilt `priv/static` bundles, which are tracked files.
- Firefox and Safari. Performance numbers are from Chromium only and from synthetic pages.
- Uploads, live navigation with sticky LiveViews under locks, `phx-trigger-action`, and JS transitions driven through the real `requestDOMUpdate` queue were only read, not exercised.
- The differential harness calls `view.update`, `putRef` and `undoRefs` directly. It does not go through `pushWithReply` or the channel.

Note for anyone extending the fuzz runs: one Jest process retains about 0.4 to 0.5 MB per session after forced GC, with or without lock steps. A bare `createHTMLDocument` + `importNode` loop does not grow. The growth comes from the harness (one `LiveSocket` per session in jsdom), not from `ViewClone`. Run large seed ranges in batches of about 1,500 sessions.

## Probes

Directory: `.workspace/lock-issues/blind-r4-fable-probes/`. Run Jest probes from the repo root with `npx jest -c .workspace/lock-issues/blind-r4-fable-probes/jest.config.mjs <name>`.

| File | Purpose |
| --- | --- |
| `main-src/` | Copy of `main` sources for differentials |
| `harness.ts`, `scen.ts` | Shared setup for both implementations |
| `fuzz_locks_probe.ts` | Existing model fuzzer on other seeds (`FUZZ_RUNS`, `FUZZ_SEED`, `FUZZ_LEN`) |
| `hookfuzz/` | Copy of the model fuzzer with hooks and a hook lifecycle check |
| `stream_diff_probe.ts` | Stream differential (`CFG`, `LAYOUT`, `DEAD`, `N`, `SEED`) |
| `stream_leading_child_probe.ts` | Repro for N3 |
| `lock_diff_probe.ts`, `comp_diff_probe.ts`, `child_diff_probe.ts` | Lock, component and nested LiveView differentials |
| `scen_portal_probe.ts`, `scen_misc_probe.ts`, `scen_rejoin_probe.ts` | Hand-built scenarios |
| `mem_probe.ts`, `mem2_probe.ts` | Heap growth attribution (run with `node --expose-gc node_modules/.bin/jest ... --runInBand`) |
| `bench_probe.ts` | jsdom benchmark (slow; prefer the browser one) |
| `browser/run.mjs`, `bench.js`, `depth.js`, `extra2.js` | Chromium benchmarks: `node run.mjs <N> <reps> [depth.js or extra2.js]`; `NEWJS=lv_new_nofade.js` or `NEWJS=lv_phoenix_live_view_v2.js` selects a variant bundle |
| `browser/profile.mjs`, `profile2.mjs`, `micro.mjs` | CPU profiles and tree-walk micro-benchmark |
| `patched-src/`, `jest.patched.*.mjs`, `jest.config.v2.mjs` | Prototype of the B1 fix and configs that run the repo tests and probes against it |
