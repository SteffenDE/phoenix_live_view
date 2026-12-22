# Round 5 review: `sd-stream-fixes` and `sd-view-clone-links-streams`

Reviewed 2026-12-21. Reviewer: Claude. Follows [review-claude-r4.md](review-claude-r4.md) and [review-codex-r4.md](review-codex-r4.md).

| Branch | Commit | Compared against |
| --- | --- | --- |
| `sd-stream-fixes` ("base") | `eab5beec` | `main` (`128963a8`) and the Round 4 commit `0d320fc0` |
| `sd-view-clone-links-streams` ("HEAD") | `064aa750` | base, `main`, and the Round 4 commit `8e8dfe18` |

DOM reuse across an unlocked `A → absent → B` gap is excluded, as [guarantees.md](guarantees.md) states. I did not count fresh mounts or dropped pre-gap stream rows across unlocked gaps as findings.

## Verdict

**Neither branch is merge-ready yet. Each needs small changes, and I verified a candidate fix for every one.**

**All six Round 4 fixes work for the cases they targeted.** Three of them introduced a new problem:

| Branch | Finding | Introduced by | Severity |
| --- | --- | --- | --- |
| HEAD | [R5-1](#r5-1-portal-content-of-a-removed-parked-element-stays-on-the-page-head-medium): portal content of a removed parked card stays on the page until the next diff | Codex R4 #4 fix | Medium, regression against `8e8dfe18` |
| HEAD | [R5-2](#r5-2-a-new-child-is-reported-before-its-still-visible-parent-head-medium-narrow-timing): a new child is reported while its parent is still visible; the server deletes a child that is in use if the parent returns | Codex R4 #3 fix | Medium, narrow timing, severe result |
| base | [R5-3](#r5-3-every-new-stream-row-searches-all-lock-clones-base-medium-performance): every new stream row and keyed descendant searches all lock clones | Codex R4 #1 fix | Medium, performance regression against `main` |

- **Base:** fix R5-3, then merge. The Codex R4 #1 fix itself is correct in all 9 lock variants I tried. R5-3 is not a correctness problem. An 8,000-row insert takes 2.1 times as long with one locked element on the page and 14 times as long with 20 (Chromium).
- **HEAD:** fix R5-1 and R5-2, then merge. HEAD does not have R5-3, because it resolves stream containers through the view copy.

With the candidate fixes applied to scratch copies, all tracked tests pass (HEAD: 38 suites, 766 tests; base: 27 suites, 492 tests), and the Round 4 probes from both reviewers give the same or better results.

I found no other regression in locks, single-diff moves, locked-source adoption, parking, nested LiveViews, streams or `phx-remove`.

## Round 4 fixes

| Fix | Branch | Result |
| --- | --- | --- |
| Codex R4 #1: `findLiveElement` searches private lock clones; `flushFrag` checks `isConnected` | base | **Correct.** A new stream container behind a lock gets its first rows, later inserts and deletes, and mounts each hook once after the ack. Checked with a lock on the section, an outer wrapper, both in ack order, the component root, and the parent of a component, for full and component-only diffs. Costs performance: R5-3. |
| Claude R4-1: `ViewClone.dropFading` | HEAD | **Correct.** The Round 4 fade probes (E1, E2, F1, G1) now end with the deleted row gone for a lock on an unrelated element, on the list and on its wrapper. `main` gets the last two wrong. A component in a fading element is reported once the fade ends. Re-adding the element during the fade creates a new element. |
| Claude R4-2: `ViewClone.park` in one pass | HEAD | **Correct.** One `park` call per removed element at every depth (was 768,256 for the 200-row table at keyed depth 13). Chromium: 972 ms → 2.7 ms. The new code parks the same elements as the old code. |
| Codex R4 #3: `clone.removedCIDs` | HEAD | **Fixes the leak, adds R5-2.** Locked source, parent removed, child added, parent never returns: both CIDs are destroyed. |
| Codex R4 #4: park teleported descendants before portal teardown | HEAD | **Fixes the hook loss, adds R5-1.** Moving a card out of a portal into a locked destination keeps the element, hook and child LiveView. |
| Codex R4 #5: `ViewClone.adopt` checks `portalFragments()` | HEAD | **Correct.** Locked portal source, portal removed, card inserted elsewhere: one card, same element, one mount. A newer lock on the card holds until its own ack. |

The documentation changes for R4-3 and R4-4 in guarantees.md and summary.md match the behavior.

## New findings

### R5-1. Portal content of a removed parked element stays on the page (HEAD, medium)

**Classification:** review requirement (cleanup, visible stale content). Regression against `8e8dfe18`.

**Reproduction.** A card (CID 1) contains a `<.portal>` whose content holds CID 2 and a hook.

1. An event locks `#B`.
2. A diff moves the card from `#A` to `#B`. The card is parked. Its teleported content stays visible, as intended.
3. The server removes the card.

| Step 3 arrives as | `8e8dfe18` | HEAD |
| --- | --- | --- |
| the reply to the event that locked `#B` | Portal content removed, hook destroyed, CIDs 1 and 2 reported | **Portal content stays, hook alive, CID 2 not reported.** Nothing happens until the next diff for this view |
| a diff while `#B` is still locked | Same as above, immediately | Portal content stays until the ack |

The same happens for a parked stream row that contains a portal. With the reply variant, no CID is reported at all.

The portal target is not locked, so the content should leave with the server update. A teleported modal would stay open with a live hook, and events from it target a component the server no longer renders.

**Cause.** `patchFromClone` now calls `removeUnusedPortals` before it destroys unused parked elements (`view.ts:1196-1207`). At that point the parked card still holds the portal `<template>`, so the teleported content counts as used. When the lock is already released, the copy is dropped in the same pass and nothing calls `removeUnusedPortals` again.

**Suggested fix.** Keep the early call, and repeat it after parked elements were destroyed:

```ts
const destroyUnusedParked = () => {
  const unused = Array.from(clone.parked).filter(
    ([, el]) => !isLocked || !clone.has(el),
  );
  unused.forEach(([key]) => clone.parked.delete(key));
  this.destroyElements(unused.map(([, el]) => el));
  return unused.length > 0;
};
// A destroyed parked element can hold the template of a portal.
if (destroyUnusedParked()) {
  this.removeUnusedPortals(true);
  destroyUnusedParked();
}
```

Verified on a scratch copy: all five probe variants match `8e8dfe18`, and the Codex R4 #4 probes still keep the hook. Add a test where the reply removes a parked card that has a portal.

### R5-2. A new child is reported before its still-visible parent (HEAD, medium, narrow timing)

**Classification:** review requirement ("a stale report must never destroy a component still in use"). Regression against `8e8dfe18`, which leaked the child instead.

The server assumes that the client reports a destroyed subtree as a whole. `diff.ex:871-878` revives a marked component with a full render, and that render is what clears the mark of each child. A parent that was never marked gets no full render, so a child that was marked alone stays marked.

HEAD now reports the child alone while a lock or a fade keeps the parent on the page.

**Reproduction.** Server model in the probe: `cids_will_destroy` marks, rendering a CID clears its mark, `cids_destroyed` deletes what is still marked.

1. `#A` is locked. A diff removes card CID 1 from `#A`. The card stays visible and is not reported.
2. A component diff gives the card a new child: `{c: {1: {0: 2}, 2: {...}}}`. HEAD sends `cids_will_destroy [2]`.
3. The reply arrives while `#A` is still locked. HEAD sends `cids_destroyed [2]`. The server deletes CID 2.
4. The server renders the card in `#B`. CID 1 was never marked and did not change, so the diff is `{1: 1}`.

| Client | Result |
| --- | --- |
| `8e8dfe18` | One card with its child. Leaks CID 2 only if the card never returns |
| HEAD | `Cannot continue render due to missing component: 2`. The server has CID 1 without its child |
| HEAD, step 4 before step 3 | Correct |
| HEAD with the fix below | Correct in both orders. If the card never returns: `cids_will_destroy [1,2]`, `cids_destroyed [1,2]` |

The same happens with a `phx-remove` card that is fading while an unrelated lock is held.

**How likely.** The lock must outlast one `cids_will_destroy` and one `cids_destroyed` round trip. With one event in one LiveView this cannot happen, because the server answers the event before the report. It can happen when a second event locks the same element, when another LiveView holds the lock (`JS.push(..., loading: ...)` across views), or when the parent is fading and a lock is held. I did not reproduce it against a real server.

**Suggested fix.** Report children with their parent, never before it. When a component leaves the page, add the children it has in `Rendered`:

```ts
// in maybePushComponentsDestroyed, before the presence filter
destroyedCIDs = this.withRenderedChildren(destroyedCIDs);
```

`withRenderedChildren` walks `rendered.get().c[cid]` for nested CIDs, with the same key filter as `addChildCIDs`. Then `clone.removedCIDs` and the `isRemovedInClone` branch can be deleted. Verified on a scratch copy: 38 suites and 766 tests pass, the Codex R4 #3 probes report `[1,2]` together for the lock and the fade case, and all six B1 probe variants are correct.

The walk runs for every destroyed component. Check the "delete 1,000 component rows" benchmark before adopting it, or limit it to parents that were removed while a copy existed.

### R5-3. Every new stream row searches all lock clones (base, medium, performance)

**Classification:** performance regression against `main` and `0d320fc0`. Not on HEAD.

`findLiveElement` now falls back to `searchClones` when `document.getElementById` misses (`dom_patch.ts:1151-1157`). `takeStreamRestorable` calls it for every new row and for every keyed descendant of a new row. A new row is a miss by definition. Each miss runs `querySelectorAll("[data-phx-ref-lock]")` on the view, then searches each lock clone by ID and by a nested lock query.

jsdom, 300 rows with 2 keyed descendants each into a list of 3,000:

| | `main` | `0d320fc0` | `eab5beec` | `eab5beec` with the fix |
| --- | ---: | ---: | ---: | ---: |
| Lock queries per patch, no lock | 0 | 0 | 900 | 0 |
| Lock queries per patch, one unrelated lock | 0 | 0 | 1,800 | 0 |

Chromium 156 (headless, macOS, 2026-12-21, median of 5 to 7 runs, synthetic diffs passed to `view.update`). The locked elements are unrelated `<span>`s before the list:

| Scenario | `main` | `0d320fc0` | `eab5beec` | `eab5beec` with the fix |
| --- | ---: | ---: | ---: | ---: |
| Insert 8,000 rows, no lock | 36.2 ms | 39.8 ms | 48.0 ms | 45.3 ms |
| Insert 8,000 rows, 1 locked element | 36.8 ms | 35.9 ms | **76.8 ms** | 41.8 ms |
| Insert 8,000 rows, 20 locked elements | 35.6 ms | 36.0 ms | **514 ms** | 39.0 ms |
| Insert 8,000 rows, 200 locked elements | 36.8 ms | 36.1 ms | **4,532 ms** | 41.8 ms |
| Insert 300 rows into 3,000, 20 locked elements | 3.6 ms | 4.5 ms | **22.8 ms** | 4.8 ms |
| Insert 300 rows into 3,000, 200 locked elements | 4.3 ms | 5.3 ms | **170 ms** | 5.5 ms |

A form submit locks the form, its inputs and its buttons (`view.ts`, `pushFormSubmit`), so 20 locked elements is an ordinary form. Without any lock the difference is within noise in Chromium. Chromium answers the attribute query very fast. jsdom takes 3.7 s instead of 57 ms for the first row of the jsdom table. I could not measure Firefox or WebKit.

**Suggested fix.** Only the stream container needs the clone search. Rows were resolved correctly before the change.

```ts
private findLiveElement(id: string, root: Element, isContainer = false) {
  ...
  return isContainer ? searchClones(root, true) : null;
}
// drain loop:
const liveContainer = this.findLiveElement(containerId, targetContainer, true);
```

Verified on a scratch copy of base: 27 suites and 492 tests pass, the 9 new-container probes and all 36 Codex R4 probes give the same results as `eab5beec`, and the timings return to the level of `0d320fc0` (last column).

### R5-4. Smaller points

- **Unsupported input changed behavior (HEAD).** A LiveComponent whose root is the direct child of a hand-written `<template data-phx-portal>` moves to another such template while a lock is held. `8e8dfe18` showed an empty `data-phx-skip` shell until the next edit. HEAD shows no card, also after the next edit. I did not trace it further. The likely cause is that the discard of the old template removes the element that the new template just adopted, because `dom_patch.ts:534-547` looks the element up by ID and does not check `data-phx-teleported-src`. `<.portal>` always renders a wrapper, so this stays unsupported. A switch of the same `<.portal>` between two parents in one diff works with and without a lock.
- `dom_patch.ts:541-546`: both branches call `teleportedEl.remove()`. Call it once and keep only `onNodeDiscarded` conditional.
- `clone.removedCIDs` only shrinks when a CID shows up in a later diff. This is harmless because every use checks the copy again. It disappears with the R5-2 fix.
- About 18 code comments cite review rounds ("Codex R4 #4", "R2-5", "Claude R4-1"). They mean nothing to a later reader. Describe the case instead.
- Neither branch has a CHANGELOG entry. Base changes the order of operations for two streams in one container and both add `moveBefore`.

## What I checked

All results are from 2026-12-21. Unless marked otherwise they are jsdom results with synthetic diffs passed to `view.update`.

| Area | Result |
| --- | --- |
| Round 4 probe suite (133 probes) at `8e8dfe18` and HEAD | Differences only where intended: R4-1 and R4-2 fixed, re-added fading modal is a new element, portal content inside an adopted card is kept. Two more differences are R5-1 and the unsupported-input change in R5-4. Probe C5 throws on both commits because the probe sends `{1: 1}` for a component it already pruned |
| Codex Round 4 probes (36) at `main`, `0d320fc0`, base, `8e8dfe18`, HEAD | #1 fixed on base. #3, #4 and #5 fixed on HEAD. #2 is unchanged and documented. The two stream follow-ups in its section 6 are unchanged on all five |
| New stream container behind a lock: 6 full-diff and 3 component-only variants | Base and HEAD correct. `0d320fc0` loses rows. `main` keeps a deleted row |
| Row that only exists in the clone of locked list A moves to list B, both container orders | Base and HEAD: one row in B, hook mounted once. `main` duplicates the row in one order |
| Parked card or stream row with a portal, removed by a reply, by a diff, without a lock | R5-1 |
| Child added while the parent is removed but visible, lock and fade, three reply orders | R5-2 |
| The same `<.portal>` switches parents in one diff, no lock and unrelated lock | Same wrapper, same inner element, hook kept, later edit applied |
| Fading element and a lock: stream row, plain modal, modal in a component, lock on the list, the wrapper, an unrelated element | Matches `main` or better in all cases |
| `park` rewrite | Same parked set as the old code. A fading descendant is skipped, its wanted descendants are still extracted, as before |

I also read the changed code for these cases and found no problem: `dropFading` with nested LiveViews, portals and a lock inside the fading element; `adopt` with a replaced portal wrapper; the `removeUnusedPortals` call sites (join, no copy, copy); `park` inside `patchField`; the missing `isConnected` guard on HEAD (not needed there, because a patch on the copy never notifies added elements).

## Performance

Chromium 156.0.8078.79, headless, macOS, 2026-12-21. Median of 5 to 9 runs in one page load. The harness builds each commit with esbuild and drives `view.update` with a stubbed channel, so there is no server and no network. Rows are `<div id>` with two keyed `<span>`s unless noted. Use the ratios; the absolute numbers differ from the harness behind summary.md.

| Scenario | `main` | `0d320fc0` | base | `8e8dfe18` | HEAD |
| --- | ---: | ---: | ---: | ---: | ---: |
| Insert 300 rows into 3,000 | 4.0 | 4.7 | 5.3 | 5.2 | 5.1 |
| Insert 300 rows (8 keyed descendants) into 3,000 | 10.6 | 13.6 | 14.2 | 13.3 | 13.2 |
| 50 single appends on 5,000 | 180 | 238 | 246 | 253 | 260 |
| Insert 8,000 rows | 36.9 | 38.0 | 46.2 | 39.3 | 40.6 |
| Delete 1,000 of 3,000 rows | 3.2 | 4.9 | 5.1 | 5.9 | 5.8 |
| Insert 300 rows into 3,000, unrelated lock | 3.6 | 4.6 | 6.0 | 14.9 | 14.5 |
| Insert 300 rows (8 keyed descendants) into 3,000, unrelated lock | 10.5 | 12.8 | 17.5 | 53.2 | 48.5 |
| 50 single appends on 5,000, unrelated lock | 183 | 238 | 243 | 390 | 379 |
| Insert 8,000 rows, unrelated lock | 37.9 | 38.0 | 80.5 | 81.9 | 85.9 |
| Delete 1,000 of 3,000 rows, unrelated lock | 3.0 | 4.9 | 5.8 | 17.4 | 17.8 |
| Remove a 200-row table (keyed depth 7), unrelated lock | 0.9 | 1.0 | 1.6 | 15.4 | 2.5 |
| Remove a 200-row table (keyed depth 13), unrelated lock | 1.0 | 1.1 | 1.7 | 972 | 2.7 |

All values are milliseconds.

- HEAD against `8e8dfe18`: unchanged except for the `park` fix.
- HEAD against `main` with an unrelated lock: 2.1 to 5.9 times slower. This is the known cost of the full-view copy (P1).
- HEAD does not grow with the number of locked elements (82 to 84 ms for 8,000 rows with 1, 20 or 200 locked elements).
- Base against `0d320fc0`: slower only where a lock exists (R5-3).

## Inherited and unchanged

- **`phx-remove` component across a gap without a lock.** The fading element is reused and then removed when the fade ends. The client destroys a component the server renders. Same on `main`, base and HEAD. guarantees.md lists it as tracked separately.
- **Only the last stream diff sent to an absent component survives** (R4-4, Codex R4 #2). Documented.
- **Base keeps the limits of `main` for cross-stream moves into an existing row** and for the unlock replay of private clones. HEAD fixes both.
- **A filtered transfer with an immediate limit eviction leaves the row in the source list** (Codex R4 section 6). Same on all five revisions.
- C6 on base is the same as on `main`. HEAD fixes it.

## Corrections for `summary.md` and `guarantees.md`

- summary.md, Round 4 fixes: the entries for Codex R4 #3 and #4 describe the mechanism that causes R5-2 and R5-1. Update them with the follow-up.
- summary.md: the Chromium table is from `da80ae24`, three commits before HEAD. The table above is for `064aa750` and `eab5beec` with a different harness.
- summary.md: the test counts for both branches are correct (HEAD 38 suites and 766 tests, base 27 and 492). I did not re-run the E2E suites.
- guarantees.md, "Verify server cleanup": add that the client reports a child together with its removed parent and never ahead of it, with the reason from `diff.ex:871-878`.
- guarantees.md, portals: add that content teleported by a parked element leaves the page when the server removes that element, also while the destination is still locked.

## Scope and method

I read guarantees.md, summary.md, both Round 4 reviews, the diffs `0d320fc0..eab5beec` and `8e8dfe18..064aa750`, the current `view_clone.ts`, `clone_patch.ts`, `component_places.ts` and `dom_patch.ts` on HEAD, the update, copy and destroy code in `view.ts`, `dom_patch.ts` on base, and the component deletion code in `diff.ex`.

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` at HEAD and on a snapshot of base | passes |
| `npx jest --coverage=false` at HEAD | 38 suites, 766 tests pass |
| Base's own tests on a `git archive` snapshot of `eab5beec` | 27 suites, 492 tests pass |
| Tracked tests against HEAD with the R5-1 and R5-2 fixes | 38 suites, 766 tests pass |
| Base's tests against base with the R5-3 fix | 27 suites, 492 tests pass |
| `prettier --check` and `eslint` on the lock-layer files, `git diff --check` for both branches | clean |

Probes are in `.workspace/lock-issues/probes-claude-r5/` (not tracked):

| File | Content |
| --- | --- |
| `tests/r5_a_portal_test.ts` | R5-1, portal switching parents |
| `tests/r5_b_cids_test.ts` | R5-2, with a server model for deletion marks |
| `tests/r5_c_base_test.ts` | R5-3 query counts, row moving out of a lock clone |
| `tests/r5_d_newstream_test.ts` | New stream container behind a lock |
| `tests-r4/`, `codex-r4/` | Copies of the Round 4 probes of both reviewers |
| `bench/entry.ts` | Chromium benchmark harness |
| `src-headfix/`, `src-basefix/` | HEAD and base with the suggested fixes |
| `src-main/`, `src-prevbase/`, `src-base/`, `src-prevhead/` | Snapshots of `128963a8`, `0d320fc0`, `eab5beec`, `8e8dfe18` |

```
P=.workspace/lock-issues/probes-claude-r5
npx jest --config $P/jest.head.json            # working tree
npx jest --config $P/jest.prevhead.json        # 8e8dfe18
npx jest --config $P/jest.base.json            # eab5beec
npx jest --config $P/jest.prevbase.json        # 0d320fc0
npx jest --config $P/jest.main.json            # 128963a8
npx jest --config $P/jest.headfix.json         # HEAD with the R5-1 and R5-2 fixes
npx jest --config $P/jest.basefix.json         # base with the R5-3 fix
npx jest --config $P/jest.headfix-tracked.json # tracked tests on the fixed HEAD copy
npx jest --config $P/jest.basefix-tracked.json # base's tests on the fixed base copy
```

Limits:

- Every reproduction is a synthetic client diff. I ran no Phoenix server and no Playwright suite. The 249/249 and 244/244 E2E results in summary.md are not re-verified.
- R5-2 uses a model of the server's deletion marks that I wrote from `diff.ex`. Confirm it with a real LiveView before relying on the exact failure.
- The benchmarks ran in Chromium only. Firefox did not start in my sandbox. R5-3 may cost more in engines that answer the attribute query more slowly.
- Transitions are simulated by holding the `transitionRemoves` callback.
- The fuzzers still do not cover `phx-remove`, portals or nested LiveViews. All three findings came from hand-written probes.
- I changed no tracked file and no branch.

## Suggested order of work

1. Base: restrict the clone search to stream containers (R5-3). Merge base into HEAD.
2. HEAD: repeat `removeUnusedPortals` after parked elements were destroyed (R5-1). Add the reply test.
3. HEAD: report rendered children with their parent and drop `removedCIDs` (R5-2). Add the test with the reply before the return.
4. Update summary.md and guarantees.md as listed above.
5. Run the E2E suite once on the final commits, and one real-server check of the R5-2 sequence.
