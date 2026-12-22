# Round 3 review: `sd-stream-fixes` and `sd-view-clone-links-streams`

Reviewed 2026-12-21. Reviewer: Claude. Follows [review-claude-r2.md](review-claude-r2.md) and [review-codex-r2.md](review-codex-r2.md).

| Branch | Commit | Compared against |
| --- | --- | --- |
| `sd-stream-fixes` ("base") | `20966302` | `main` (`128963a8`) and the Round 2 commit `5e9bc383` |
| `sd-view-clone-links-streams` ("HEAD") | `08c84d31` | base, `main`, and the Round 2 commit `2a2b2e79` |

## Verdict

**No blocker remains on either branch.** I found no crash, lost row, stale destroy report or component leak that `main` does not also have.

- **Base is merge-ready.** Every Round 2 finding that applies to base is fixed. One optional simplification is listed in [R3-4](#r3-4-the-ownership-check-in-simulatestream-is-not-needed-and-makes-deletes-inconsistent-both-branches-low).
- **HEAD is merge-ready after two small fixes that I would make first.** Both are Round 2 fixes that are incomplete or that regressed a case against the previous HEAD commit. Neither is a regression against `main`.
  - [R3-1](#r3-1-a-livecomponent-with-phx-remove-that-moves-into-a-portal-in-one-diff-becomes-an-empty-shell-head-without-a-lock-medium): the new fading rule breaks a continuous move into a portal without a lock. `2a2b2e79` handled it. A one-marker change fixes it and removes code; all 814 tests pass with it.
  - [R3-2](#r3-2-r2-4-is-fixed-only-without-a-lock-head-low): R2-4 is fixed on the direct patch path only. With any lock in the view, rows still move behind fading rows.
- One new cost needs a Chromium number before or shortly after merging: [R3-3](#r3-3-pruning-clonevisited-is-quadratic-when-a-locked-list-is-updated-and-then-deleted-head-low-to-medium).

## Round 2 findings

"Fixed" means I ran the original reproduction and at least one new variant, with the listed lock modes.

| Finding | Status at `20966302` / `08c84d31` | Evidence |
| --- | --- | --- |
| Codex R2 #1: H5 breaks unrelated renders | Fixed (HEAD) | With successful replies to both destroy messages, the four-diff sequence sends no report and the counter reaches 1 (`2a2b2e79`: throws `missing component: 1`). The C6 race still works in both phases: an edit before the first reply and an edit between `cids_will_destroy` and `cids_destroyed` each trigger one new report, and the component is pruned at the end. No lock and `#x` locked. |
| Codex R2 #2: destination-first transfer in one container | Fixed (both) | Both template orders, with siblings and `at: 1`, no lock and `#x` locked: one row, same element, correct position and stream ref. A later reset of each ref removes only its own rows. See R3-4 for the extra ownership check. |
| Codex R2 #3: CID inside a portal of an evicted row | Fixed (both) | Both replies completed: `[1, 2]` reported and pruned. Control with CID 2 also placed outside the row: only `[1]` reported, CID 2 stays. A row whose component root is the template, with a nested portal: `[1, 2, 3]`. No lock and `#x` locked on HEAD. |
| Codex R2 #4: nested LiveView restarts on a source-first move | Fixed (HEAD) | Eight combinations (source-first and destination-first, with and without `phx-remove`, no lock and `#x` locked): same child element, same `View`, registered, in the destination row. `2a2b2e79` destroyed the view in the source-first, no-lock case. Two tracked tests cover the full-diff and the sibling-component case. |
| Codex R2 #5 / Claude R2-2: fading component row | Fixed (both) | Six combinations on HEAD (same or other list; no lock, `#x`, `#a`) and two on base: the new row has its full content, no `data-phx-skip`, no destroy report. Tracked tests on both branches. Residual: R3-1. |
| Codex R2 #6: retention and lookup cost | Fixed, with one new cost | `clone.visited` holds 1 node after 20 insert/update/delete cycles under a lock (`2a2b2e79`: 21). 100 inserts in one diff with an ordinary `<template>` in the view run 5 template queries (`2a2b2e79`: 104). The pruning loop is quadratic in one case: R3-3. |
| Claude R2-1: client-inserted node under a lock | Fixed (HEAD) | `[i, ghost, j, k, n]` and `[m, i, ghost, j, k, n]` with no lock, `#x` and `#a`, node inserted before or after the lock. Tracked test. |
| Claude R2-3: parked child LiveView without a copy | Fixed (HEAD) | `hasComponent(1)` is true while parked, no destroy push. No tracked test. |
| Claude R2-4: rows move behind fading rows | Fixed on base. **Fixed on HEAD only without a lock.** | See R3-2. |
| Claude R2-5: fade cut short under an unrelated lock | Fixed (HEAD) | The fading row stays in `#a` until the transition ends. Tracked test. |
| Component-row performance | Fixed (both) | 300 component rows into 3,000: 0 full-document component queries per row. jsdom, 2026-12-21: HEAD 91 ms / 68 ms without a lock and 178 ms / 145 ms with `#x` locked (Round 2: 1,487 / 932 and 1,770 / 1,172). Base 72 ms / 56 ms. `main` 34 ms / 21 ms. HEAD still runs one row-scoped query per row. |
| `4212.spec.js` move assertion | Tightened | Asserts `[{type: "moved", id: "el-c"}]`. I did not run Playwright. |

## New findings

### R3-1. A LiveComponent with `phx-remove` that moves into a portal in one diff becomes an empty shell (HEAD without a lock, medium)

**Classification:** public guarantee (a component moved within one LiveView keeps its instance and content). Regression against `2a2b2e79`, introduced by the R2-2 fix. Same result as `main` and base, so not a regression against `main`.

**Reproduction.** CID 1 renders `<p id="card" phx-remove="[]" phx-hook="Hook">v1</p>`. One full diff moves it from `<div id="plain">` into `<template data-phx-portal="#target">`. The component did not change, so the diff has no `c` entry.

| Client | Result |
| --- | --- |
| `main`, `5e9bc383`, `20966302` | Empty `<p id="card" data-phx-skip>` in the portal for good. Old element fades, its hook is destroyed, none is mounted. |
| `2a2b2e79`, any lock mode | Same element moves. Content and hook are kept. |
| `08c84d31`, no lock | Same as `main`. |
| `08c84d31`, `#x` locked | Correct. |

The opposite direction (out of the portal) is correct everywhere.

**Cause.** `ComponentPlaces.isAlreadyFading` (`component_places.ts:20-25`) treats every element marked `"removing"` as fading unless it is in `pendingRemoves`. `View.update` only passes that list for sibling component patches (`view.ts:1052-1057`). In a full patch the list is `undefined`, so an element that was queued for removal earlier in the same diff counts as fading and `places.take` refuses it. Moves inside one morphdom tree still work because morphdom matches the key itself. A portal is patched by a separate `morph` call, so it depends on `places.take`.

**Suggested fix.** Use two markers. Keep `"removing"` for "queued or fading". Set a second marker (`"fading"`) in `DOMPatch.runPendingRemoves` when the transition starts, and test only that marker in `DOMPatch.isAlreadyFading`, `ComponentPlaces.isAlreadyFading`, `ViewClone.park`, `ViewClone.findExisting` and `ClonePatch.place`. This removes the three `pendingRemoves.includes(el)` scans and the fourth constructor parameter of `ComponentPlaces`. I applied this to a copy of HEAD: 37 suites and 814 tests pass, the R2-2 and Codex R2 #4 probes are unchanged, and this case moves the same element with and without a lock.

The same change is possible on base (`"pendingRemove"` marker), but base matches `main` here either way.

### R3-2. R2-4 is fixed only without a lock (HEAD, low)

**Classification:** public guarantee (removal plays in place) and review requirement (same result with and without locks).

Rows `[a1, b1, c1, d1, e1]` with `phx-remove`. `stream(:items, [a1, c1, e1], reset: true)`.

| Client | During the fade |
| --- | --- |
| base `20966302`; HEAD `08c84d31` without a lock | `[a1, b1, c1, d1, e1]`, no row moved |
| HEAD `08c84d31`, `#x` or `#a` locked (after the reply) | `[b1, d1, a1, c1, e1]` |
| `main`, `5e9bc383`, `2a2b2e79` | `[b1, d1, a1, c1, e1]` |

The second Round 2 sequence (`[a1, b1, c1]`, delete `b1`, delete and insert `a1` at 0) behaves the same way: correct without a lock, `[b1, a1, c1]` with `#x` or `#a` locked. The settled order is correct in all cases.

**Cause.** The fix is in `applyStream` (`dom_patch.ts:885-894`). `ClonePatch.patchStream` still compares the raw `child.nextSibling` with the anchor (`clone_patch.ts:237`). A reset marks surviving rows in `clone.moved`, and the rows that are about to be removed sit between them, so each survivor is moved. Skip siblings that are not in `isUsed` in that comparison, and add the locked case to the R2-4 test.

This is the same pattern as R2-1: one placement rule implemented in two patchers.

### R3-3. Pruning `clone.visited` is quadratic when a locked list is updated and then deleted (HEAD, low to medium)

**Classification:** performance regression against `2a2b2e79`, introduced by the H6 fix.

`dom_patch.ts:755-762` loops over all of `clone.visited` for every removed row and calls `child.contains(v)`. The set is small when the page catches up after each diff (unrelated lock: 2 entries). It grows when the list itself is locked, because updated rows wait in the copy.

List `#a` locked, update all rows (each row adds 3 nodes to `visited`), then delete half. jsdom, 2026-12-21:

| Rows | `visited` | `contains` calls | Delete at `08c84d31` | Delete at `2a2b2e79` |
| --- | ---: | ---: | ---: | ---: |
| 500 | 1,501 | 282,375 | 92 ms | 15 ms |
| 1,000 | 3,001 | 1,127,250 | 364 ms | 27 ms |
| 2,000 | 6,001 | 4,504,500 | 1,478 ms | 64 ms |

A browser's `contains` is much faster than jsdom's, so measure this in Chromium. The fix is one pass: collect the removed rows in a `Set`, then walk each visited node up to the container once.

### R3-4. The ownership check in `simulateStream` is not needed and makes deletes inconsistent (both branches, low)

**Classification:** complexity, and a small behaviour difference from `main`.

The Codex R2 #2 fix has two parts (`stream.ts:185-236`): resets and deletes of all ops run before any insert, and a delete only removes a row that the deleting stream owns. The second part applies only when the diff carries ops for more than one stream in the container.

Container with stream 0 rows `[i, j]` and stream 1 row `[k]`. Stream 1 deletes DOM id `i`.

| Diff | `main`, `5e9bc383` | `20966302`, `08c84d31` |
| --- | --- | --- |
| Only stream 1 changed | `[j, k]` | `[j, k]` |
| Stream 0 also appends `n` | `[j, k, n]` | `[i, j, k, n]` |

The result of one delete depends on whether another stream changed in the same diff. The two-pass order alone fixes Codex R2 #2: with the check removed from a copy of base, both transfer orders, the 28 tracked `stream_fixes_test.ts` tests and both fuzzers (800 seeds per mode) pass. I would remove `multiOp` and `ownedByOp`.

### R3-5. `destroyingCIDs` keeps a component that returned without being reclaimed (HEAD, nit)

Rows `i` (CID 1) and `k` (CID 3) are evicted by a limit before they are shown. The client reports `[1, 3]`. Row `i` is inserted again before the reply. After both replies, `view.destroyingCIDs` is `[1]` although CID 1 is on the page.

`view.ts:3364-3385` clears the set for the CIDs sent in `cids_destroyed`, or for all of `latest` when none is sent. CIDs in `latest` that are present again are skipped when at least one other CID is destroyed. I found no wrong report caused by the stale entry: a component cannot become absent again without a regular removal report. It does keep `reReportAbsentDiffCIDs` from taking its early return. Clear the set for every CID in `latest` that is not sent in `cids_destroyed`.

## Behaviour change to record

The two-pass order in `simulateStream` changes results for two streams in one container even when their ids are disjoint. Positions and limits of one stream's inserts are now evaluated after the other stream's deletes and resets from the same diff.

- `[a1, a2, b1]`, stream 0 appends `a3` with limit -3 while stream 1 deletes `b1`: `[a1, a2, a3]` (`5e9bc383`: `[a2, a3]`). `main` also gives `[a1, a2, a3]`, because it removes before it inserts.
- My one-list fuzzer used a sequential reference model in Rounds 1 and 2. Against that model the new code fails 27 of 400 simple seeds and 60 of 400 full seeds. Against a two-pass model it fails 0 of 1,500 seeds in each of the 8 combinations on HEAD and each of the 2 on base.

I consider the new order correct because it matches `main`. State it in the changelog or the `simulateStream` comment as the rule for shared containers, and note in `summary.md` that the "0 fuzz failures" figure assumes it.

## Complexity

The Round 2 fixes are mostly local. Four places are worth simplifying.

- **Fading rule.** There are three predicates (`DOMPatch.isAlreadyFading`, `ComponentPlaces.isAlreadyFading`, and the raw `"removing"` check in `ViewClone.park`, `ViewClone.findExisting` and `ClonePatch.place`). They differ in whether an element queued in the current diff counts. R3-1 comes from that difference. One marker set at transition start removes the difference.
- **Stream placement.** `applyStream` and `ClonePatch.patchStream` implement the same rules separately. R2-1 was fixed in the second, R2-4 only in the first (R3-2).
- **Deferred discards.** They are finalized in `DOMPatch.perform` with `!el.parentElement` (`dom_patch.ts:1027-1034`) and in `View.update` with `!el.isConnected` (`view.ts:1069-1078`). One helper would do.
- **Portal walks for unmounted items.** Base has `discardUnmountedItem` with its own recursion (`dom_patch.ts` at `20966302`, 25 lines) next to `allWithPortals` in `stream.ts`. HEAD uses `DOM.portalRoots`. The HEAD version replaces the base one on merge, so this only matters if base ships alone.

Smaller points:

- `View.resetComponentRenders` repeats the traversal of `componentIDsIn`.
- `ViewClone.portalRootsCache` is invalidated when a portal is added or patched, but not when a portal template is removed in the copy. `byId` could then return a node from the removed fragment during that update. I did not reproduce a wrong result.
- `this.rendered!.componentCIDs(diff)` is computed three times at the top of `View.update`.

## Inherited and unchanged

These are not new and not blockers. They are listed so that they stay visible.

- A component with `phx-remove` on its root, without a stream, that is removed in one diff and added elsewhere in a later diff during the fade is still reused by morphdom's keyed lookup and removed when the fade ends, with a destroy report (`main`, base and HEAD). The "do not reuse a fading element" rule does not reach morphdom's own lookup.
- When a fading row's id is inserted in another list, descendants with ids move out of the fading row, so it fades empty. In the same list without a lock they are mounted again instead. Both end correctly.
- Codex #5 (transient duplicate id for a tag change out of a locked source) and Codex #8 (base replays stale checkbox state on unlock) are unchanged and documented.
- The 8-pass limit in the drain loop still stops without a diagnostic.
- P3 (single-row operations are O(rows)) is unchanged.

## Corrections for `summary.md`

- "R2-4: reposition/reset placement skips fading siblings": true on base, and on HEAD only without a lock.
- "Unified the do-not-reuse-fading rule across …": the rule has three variants, and R3-1 is a regression from one of them.
- "0/50,000+ fuzz failures": holds with a reference model that applies all deletes and resets of a diff before its inserts. Say so.
- Add the R3-3 scenario to the Chromium benchmark list.

## Scope and method

I read the diffs `5e9bc383..20966302` and `2a2b2e79..08c84d31`, and the current `stream.ts`, `dom_patch.ts`, `clone_patch.ts`, `component_places.ts`, `view_clone.ts` and the update and cleanup code in `view.ts`.

Results, all from 2026-12-21:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` at HEAD | passes |
| `npx jest --coverage=false` at HEAD | 37 suites, 814 tests pass |
| Base's own test files against a `git archive` snapshot of `20966302` | 27 suites, 490 tests pass |
| Round 2 probes (`r2_a` to `r2_e`) at HEAD | 65 run; all Round 2 reproductions print the expected result except R2-4 with a lock |
| One-list fuzzer, two-pass model | 0 failures in 1,500 seeds for each of 8 combinations (HEAD) and 2 (base) |
| Two-list fuzzer | 0 failures in 300 seeds for each of 16 combinations (HEAD) and 4 (base) |
| `git diff --check` `main..HEAD` | clean |

Probes are in `.workspace/lock-issues/probes-claude-r3/` (not tracked). New files: `r3_a_test.ts` (correctness), `r3_b_test.ts` and `r3_c_test.ts` (cost). `d_fuzz_test.ts` gained the two-pass model (`MODEL=twopass`).

```
npx jest --config .workspace/lock-issues/probes-claude-r3/jest.head.json      # working tree
npx jest --config .workspace/lock-issues/probes-claude-r3/jest.base.json      # 20966302
npx jest --config .workspace/lock-issues/probes-claude-r3/jest.oldhead.json   # 2a2b2e79
npx jest --config .workspace/lock-issues/probes-claude-r3/jest.oldbase.json   # 5e9bc383
npx jest --config .workspace/lock-issues/probes-claude-r3/jest.main.json      # 128963a8
npx jest --config .workspace/lock-issues/probes-claude-r3/jest.headfix.json   # HEAD copy with the R3-1 fix
npx jest --config .workspace/lock-issues/probes-claude-r3/jest.noguard.json   # base copy without the R3-4 check
```

Limits:

- Every reproduction is a synthetic client diff passed to `view.update` in jsdom. I ran no server, no Playwright and no Chromium benchmark. The Chromium numbers and the 249/249 E2E result in `summary.md` are not re-verified here.
- Destroy replies are simulated promises that accept every requested CID, except where a test states otherwise.
- Timings are jsdom timings. Use the call counts and the ratios, not the milliseconds.
- The fuzzers still do not cover `phx-remove`, portals, nested LiveViews or client-inserted nodes. All findings in this round come from hand-written probes in those areas.
- Tracked files and the checked-out branch were not changed.

## Suggested order of work

1. R3-1: one `"fading"` marker set in `runPendingRemoves`. Add a test that moves a `phx-remove` component into a portal in one diff without a lock.
2. R3-2: skip rows that are about to be removed in `ClonePatch.patchStream`. Run the R2-4 test with `#outside` and the list locked.
3. R3-3: prune `clone.visited` in one pass, then measure "list locked, update 2,000 rows, delete 1,000" in Chromium.
4. R3-4 and R3-5: remove the ownership check; clear `destroyingCIDs` for returned components.
5. Record the shared-container order in the changelog and correct `summary.md`.
