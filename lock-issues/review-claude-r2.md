# Round 2 review: `sd-stream-fixes` and `sd-view-clone-links-streams`

Reviewed 2026-12-21. Reviewer: Claude. Follows [review-claude.md](review-claude.md) and [review-codex.md](review-codex.md).

| Branch | Commit | Compared against |
| --- | --- | --- |
| `sd-stream-fixes` ("base") | `5e9bc383` | `main` (`128963a8`) and the Round 1 commit `99d8b6d2` |
| `sd-view-clone-links-streams` ("HEAD") | `2a2b2e79` | base, `main`, and the Round 1 commit `45814b0f` |

## Verdict

The Round 1 blockers are fixed. I found no new hard blocker against `main`, but I would fix two things before merging and decide on a third.

- **All Round 1 reproductions pass** on the branch they were reported against: B1, B2, B4, H1, H3, H4, H6, Codex #1, #2, #3, #4, #6, #7, P2 and P4. Both fuzzers report 0 failures at 1,000 to 2,500 seeds per mode.
- **The H2/B3 fix is incomplete and regresses one case** (R2-2). A fading stream row whose root is a LiveComponent, re-inserted before the fade ends, is now either lost with a destroy report (HEAD) or rendered as an empty `data-phx-skip` shell (base and HEAD). The cross-list variant worked at both Round 1 commits. `main` also fails this sequence, so it is not a regression against `main`.
- **The B1 fix for client-inserted nodes covers only the direct patch path** (R2-1). With any lock in the view, HEAD appends a row before a client-inserted node, in the middle of the list. The wrong order stays after the lock clears.
- **P1 is fixed for ID lookups only.** Each inserted row that is or contains a LiveComponent still triggers one full scan of the document (base, HEAD) or of the copy (HEAD with a lock). `main` runs no query for the same insert. Measure this in Chromium before merging.

The two deliberate trade-offs (Codex #5, H5) are reasonable. Details are in [Deliberate trade-offs](#deliberate-trade-offs).

## Scope and method

I read the full diffs `99d8b6d2..5e9bc383` and `45814b0f..2a2b2e79`, and the current `stream.ts`, `dom_patch.ts`, `clone_patch.ts`, `view_clone.ts`, `component_places.ts` and the update, cleanup and parking code in `view.ts`.

At HEAD (`2a2b2e79`), 2026-12-21:

- `npx tsc --noEmit` passes.
- `npx jest --coverage=false` passes 37 suites and 802 tests.

I did not switch branches, so I did not run base's own Jest suite. Base, `main` and both Round 1 commits were tested as `git archive` snapshots through probe configs.

Probes are in `.workspace/lock-issues/probes-claude-r2/` (not tracked). They contain the Round 1 probes plus five new files (`r2_a` to `r2_e`).

```
npx jest --config .workspace/lock-issues/probes-claude-r2/jest.head.json      # working tree
npx jest --config .workspace/lock-issues/probes-claude-r2/jest.base.json      # 5e9bc383
npx jest --config .workspace/lock-issues/probes-claude-r2/jest.main.json      # 128963a8
npx jest --config .workspace/lock-issues/probes-claude-r2/jest.oldbase.json   # 99d8b6d2
npx jest --config .workspace/lock-issues/probes-claude-r2/jest.oldhead.json   # 45814b0f
```

Limits:

- Every reproduction is a synthetic client diff passed to `view.update` in jsdom. I ran no server, no Playwright and no Chromium benchmark.
- Timings are jsdom timings. jsdom's selector engine is much slower than a browser's. Use the query counts, not the milliseconds.
- The fuzzers still do not cover `phx-remove`, portals, nested LiveViews or client-inserted nodes. All new findings come from hand-written probes in exactly those areas.

## Status of the Round 1 findings

"Verified" means I re-ran the original reproduction and at least one new variant.

| Finding | Status | Evidence and notes |
| --- | --- | --- |
| B1 fading row moves to the front | Fixed for deletes. Two gaps. | Delete keeps `[a1,b1,c1,d1,e1]` with 0 moves (none, `#x`, `#a`). Gaps: R2-1 (client-inserted node under a lock) and R2-4 (reset or reposition next to a fading row). |
| B2 O(distance) moves | Fixed | Last-to-front, 40→10 and 5→30 each move 1 row on base and HEAD without a lock. With a lock, HEAD moves the row once in the copy and once on the page. |
| B3 reused fading row hidden by `JS.hide` | Fixed for plain rows. Regressed for component rows. | Plain row: new element in the target list, old one finishes its fade. Component row: R2-2. |
| B4 container without `id` | Fixed as specified | `dom.stream-missing-id` is logged. Rows are still appended as plain children (`[i,j,k]`; `main`: `[j,k]`). No tracked test. |
| B5, B6 | Addressed | Comment corrected, unused parameters removed. The 8-pass cut-off remains and still drops leftover operations without a diagnostic; their CIDs are now reported. |
| H1 limit eviction plus reinsert under a lock | Fixed | `[c1,n1,a1]` in all three lock modes. Tracked test exists. Fuzzers: 0 failures. |
| H2 fading row transferred under an unrelated lock | Fixed for plain rows. Not for component rows. | Plain row ends in `#b` in all modes. See R2-2 and R2-5. No tracked test. |
| H3 / Codex #6 parked child LiveView | Fixed. One narrow regression. | Hook mounts after reattachment with `isConnected` true. Grandchild joins. See R2-3. |
| H4 never-shown evicted component | Fixed | `mounted h1` runs on return. `pendingRemoval` stays empty. |
| H6 `clone.moved` growth | Fixed | `WeakSet`. `visited` has 1 entry after 200 insert/delete cycles. |
| Codex #1 component-only root tag change | Fixed | New root keeps `data-phx-stream`. Later delete, reset and limit eviction all remove it, with no lock, `#x` and `#a` (9 combinations). The tracked test covers delete without a lock only. |
| Codex #2 stream ref on a skipped component move | Fixed | Ref is synced in `ClonePatch.patchStream`; destination reset clears the row. No tracked test names this case. |
| Codex #3 source-first transfer with `phx-remove` | Fixed on HEAD | Both patch orders, with and without `#x` locked: same row element, same card element, card hook not restarted, unrelated fading row `k` and its component still destroyed once, report `[4]` only, destination reset clears the row. Base keeps the card but remounts the row's own hook in source-first order (base does not claim this fix). |
| Codex #4 nested stream in an evicted row | Fixed | Reports `[1,2]`. A component that also has a valid placement elsewhere in the same diff is not reported (`[1,3]`, pane keeps its component). Same with `#x` locked. |
| Codex #7 nested LiveViews in a discarded row | Fixed | Two sibling child views, with and without `phx-remove`, with and without `#x` locked: both destroyed and unregistered. `main` leaves one or both registered. |
| P1 copy lookups per row | Partly fixed | ID lookups are O(1). Component lookups are not. See [Performance](#performance). |
| P2 pending removal scan | Fixed | 600 pending removals: the second locked update takes 13 ms and 8 `querySelectorAll` calls (Round 1: 310–430 ms, about 1,210 calls). |
| P4 full-document queries | Partly fixed | `removeUnusedPortals` returns early. `hasLocks()` still queries the document on every update. |

## New findings

### R2-1. With a lock in the view, an appended row lands before a client-inserted node (HEAD, medium)

**Classification:** review requirement ("Compare client state with and without locks"). The direct patch path on the same commit gives the correct order. Present at `45814b0f` too; Round 1 tested this only without a lock.

**Reproduction.** `[i, j, k]` in `#a`. Client code inserts `<div class="ghost">` before `j` (a drag placeholder, for example). Lock `#x` or `#a`. Append `n`. Acknowledge. Then prepend `m` without a lock.

| Path | After append | After prepend |
| --- | --- | --- |
| `main`, base, HEAD without a lock | `[i, ghost, j, k, n]` | `[m, i, ghost, j, k, n]` |
| HEAD, `#x` or `#a` locked | `[i, n, ghost, j, k]` | `[m, i, n, ghost, j, k]` |

The result is the same whether the node was inserted before or after the lock. With a trailing empty-state row the order is correct in all modes.

**Cause.** `ClonePatch.patchStream` anchors a new last item at `getFirstOther()`, the first child without `data-phx-stream` (`clone_patch.ts:175-182`, used at `:217` and `:227`). `applyStream` was changed to use only trailing non-stream children (`dom_patch.ts:693-712`). The copy has the right order; the replay onto the page does not. Use the same trailing-only rule in `patchStream`, and add the case to `stream_review_test.ts`.

### R2-2. A fading LiveComponent row that is inserted again is lost or rendered empty (both branches, medium)

**Classification:** review requirement ("Check transition boundaries", "Verify server cleanup": a stale report must never destroy a component still in use). Incomplete fix for H2/B3. The cross-list case is a regression against both Round 1 commits. Not a regression against `main`, which loses the row in every case.

**Reproduction.** Lists `#a` and `#b`. Each stream row is the root element of a LiveComponent (`<.live_component :for={{id, item} <- @streams.items} id={id} />`) and has `phx-remove`. Diff 1 deletes `i1` from `#a`. While it fades, diff 2 inserts `i1` again (same CID, because the server has not processed a destroy yet), into `#a` or into `#b`. Then the transition ends.

| Case | `main` | `99d8b6d2` | base `5e9bc383` | `45814b0f` | HEAD `2a2b2e79` |
| --- | --- | --- | --- | --- | --- |
| Same list, no lock | lost, report `[1]` | lost, report `[1]` | empty shell | lost, report `[1]` | empty shell |
| Other list, no lock | lost, report `[1]` | correct | empty shell | correct | lost, report `[1]` |
| Same list, `#x` locked | — | — | — | lost, report `[1]` | lost, report `[1]` |
| Other list, `#x` locked | — | — | — | lost, report `[1]` | lost, report `[1]` |
| Either, `#a` locked | — | — | — | correct | correct |

- "Lost, report `[1]`": the row is removed when the fade ends and the client sends `cids_will_destroy [1]` for a component the server renders in the list.
- "Empty shell": the list permanently shows `<p id="i1" data-phx-component="1" data-phx-skip="" data-phx-stream="0"></p>` with no content. The stray `data-phx-skip` stays on the page. The next change to that component repairs the content.

**Cause.** The new rule ("do not reuse an element that is already fading") is applied in some lookups and not in others, and the renderer does not know about it.

1. `Rendered` still treats the component as present, because the fading element is on the page. It emits a `data-phx-skip` placeholder for the unchanged component. `applyStream` no longer reuses the fading element (`isAlreadyFading`, `dom_patch.ts:202-204`, `:701`), so the placeholder itself is inserted as the new row.
2. On HEAD, `ComponentPlaces.take` (`component_places.ts:48-67`, called first in `takeStreamRestorable`, `dom_patch.ts:245`) has no fading check. It returns the fading element for another list. `cancelPendingRemove` now only clears `"removing"` for elements queued in the current diff (`dom_patch.ts:206-212`), so the reused row is removed when the old transition ends.

Plain rows are not affected: they are rendered completely every time, and their descendants with IDs are moved out of the fading row.

**Suggested direction.** Decide the rule once and apply it in every lookup (`applyStream`, `takeStreamRestorable`, `ComponentPlaces.existing`/`take`, `ViewClone.findExisting`). For components, either keep reusing a fading component root and cancel its removal (the Round 1 behaviour, wrong only for `JS.hide`), or call `rendered.resetRender(cid)` for components in an element when its fade starts, so that a later insert renders them completely. Add a test with a LiveComponent as the stream row.

A plain LiveComponent with `phx-remove` on its root that is removed and added elsewhere during the fade is also lost on all three clients (`main` included). That is inherited and outside these branches, but the same rule would fix it.

### R2-3. Presence checks ignore the DOM of a parked child LiveView that has no copy yet (HEAD, low)

**Classification:** review requirement ("A stale report must never destroy a component still in use"). Regression against `45814b0f`. I reproduced the wrong check, not a full server trace.

A child LiveView parked behind a parent's lock is detached. It gets a copy only when its first diff arrives. Until then `hasComponent`, `collectPresentCIDs` and the reply handler in `maybePushComponentsDestroyed` (`view.ts:3139-3152`, `:3198-3205`, `:3270-3275`) search `document`, the copy and parked subtrees of the same view. None of them contains the child's live DOM.

Probe: child view with component CID 1, parked, no diff yet. `child.hasComponent(1)` is `false` (`45814b0f`: `true`). `child.maybePushComponentsDestroyed([1])` sends `cids_will_destroy [1]` (`45814b0f`: nothing).

Callers that can run while parked are asynchronous: the end of a `phx-remove` transition inside the child, and the reply to an earlier `cids_will_destroy`. A wrong destroy needs a component that left a fading element for another place in the child, the child being parked before the fade ends, and the lock outlasting one round trip. This is rare. The Round 1 code avoided it by also searching a detached `this.el`; adding that to the two presence helpers is enough.

### R2-4. Rows next to a fading row still move behind it on reset or reposition (both branches, low)

**Classification:** public guarantee (removal plays in place). B1 is fixed for plain deletes only.

| Sequence (rows have `phx-remove`) | `main` | base and HEAD, all lock modes |
| --- | --- | --- |
| `[a1,b1,c1,d1,e1]`, `stream(:items, [a1,c1,e1], reset: true)` | `[b1,d1,a1,c1,e1]` | `[b1,d1,a1,c1,e1]`, 2 rows moved |
| `[a1,b1,c1]`, delete `b1`, delete and insert `a1` at 0 | `[a1,b1,c1]` | `[b1,a1,c1]` |

The first case matches `main`, so it is not a regression, but it is the most common way to combine `phx-remove` with streams (filter changes). The second differs from `main`.

**Cause.** A repositioned row is "in place" only if its raw `nextElementSibling` is the anchor (`dom_patch.ts:855-858`). A fading row between them forces a move. Compare against the next sibling that is a current stream row instead.

### R2-5. Under an unrelated lock, a fading row is removed at once when its ID is inserted elsewhere (HEAD, low)

Lists `#a = [i, j]`, `#b = []`, `phx-remove` on rows, `#x` locked. Diff 1 deletes `i` (fade starts). Diff 2 inserts `i` into `#b`.

- No lock: `#a` shows the fading `i` until the transition ends, `#b` has the new `i`.
- `#x` locked: the fading `i` leaves `#a` during diff 2. The final state and the hook callbacks are correct.

**Cause.** The second replay visits `#a` again, finds the fading row unused, and `ViewClone.park` parks it because the copy contains the key `i` again (`view_clone.ts:196-200`, called from `dom_patch.ts:500`). The fade is cut short. A fading element should not be parked.

## Deliberate trade-offs

### Codex #5: transient duplicate ID when a filtered row changes its tag while leaving a locked source

I agree with deferring it. Probe (`p#i` in `#a`, then `article#i` in `#b`, one stream ref):

| Lock | Before the reply | After the reply | Hooks |
| --- | --- | --- | --- |
| none, `#x`, `#b` | one `i` (or none while `#b` is locked) | one `i` in `#b` | new mounted once, old destroyed once |
| `#a` | one `i` in each list | one `i` in `#b` | old destroyed at the reply |

A later delete removes the row in every mode. `main` shows both rows without any lock and keeps them after a reply. The duplicate exists only while the source is locked, and the stale copy is the locked content the user is acting on. Record it as a known limitation.

### H5: re-reporting components that are absent from the page

Acceptable, with a changelog note. Probe: a component rendered into an existing `phx-update="ignore"` container never reaches the DOM. Each later component-only diff for it sends `cids_will_destroy [1]` (two diffs, two pushes). Base and `main` send none.

Consequences to state in the note:

- The server deletes such a component after the first component-only diff, and its state is lost. On `main` it stays alive until the parent stops rendering it.
- A component that is gone from the page but keeps receiving `send_update` faster than one round trip is reported again on every diff. Each new report supersedes the previous one, so the component is only deleted once the updates pause. `main` leaks it permanently in the same situation, so this is still an improvement. While it lasts, HEAD also keeps the copy alive (`clone.pendingRemoval` is not empty) and every update takes the copy path.

### Codex #8: base replays stale checkbox state on unlock

Unchanged and inherited from `main`. Keep it listed if base ships without the lock layer.

## Performance

jsdom, 2026-12-21. Compare call counts.

### Component rows still cost one full scan each (base and HEAD)

Insert 300 rows into a list of 3,000 rows. Every row wraps a LiveComponent (`<li><div data-phx-component>`), or is one.

| Client | Time | Queries during the insert |
| --- | --- | --- |
| `main` | 33 ms / 20 ms | 0 |
| base, no lock | 1,439 ms / 938 ms | 300 `document.querySelector` |
| HEAD, no lock | 1,487 ms / 932 ms | 300 `document.querySelector`, 304 `querySelectorAll` |
| HEAD, `#x` locked | 1,770 ms / 1,172 ms | 912 `querySelectorAll` on the copy |
| `45814b0f`, `#x` locked | 6,761 ms / 2,801 ms | 2,114 + 600 |

(Times are wrapped rows / component-root rows.)

**Cause.** `takeStreamRestorable` falls through to `DOM.findComponent` or `clone.findComponent` for every new element with `data-phx-component` (`dom_patch.ts:269-282`). A new component is never found, so each call scans everything. `ViewClone.findComponent` still uses `this.all(selector)[0]` (`view_clone.ts:147-150`). On HEAD, `ComponentPlaces` already holds a CID index for the diff; on base one lazily built CID map per patch would do.

Plain rows are fine: 300 into 3,000 takes 40 ms without a lock and 114 ms with one, 7 queries (Round 1: 887 ms, 610 queries).

The cost is O(new component rows × document size). A browser will be far faster than jsdom, but the existing Chromium benchmarks do not cover this shape (they insert plain rows, or delete components). Add "insert 300 component rows into 3,000" to the benchmark before merging.

### P3 is unchanged

Single-row operations on a 5,000-row list remain O(rows): about 10 ms per operation on HEAD, 7 ms on base and 4 ms on `main` in jsdom. `summary.md` reports 2.48 ms against 1.52 ms in Chromium. This is a known, measured cost and not a new finding. Fading rows add nothing (2,000 fading rows: no change).

## Complexity and test coverage

The fixes are small and mostly local. Three places now carry the same rule twice, and two of the new findings come from exactly that.

- **Fading elements.** Five lookups decide whether an existing element can be reused: `applyStream`, `takeStreamRestorable`, `ComponentPlaces.take`, `ViewClone.findExisting` and morphdom's keyed lookup. Three apply the new rule, two do not (R2-2). `ViewClone.park` has no rule (R2-5).
- **Stream item placement.** `applyStream` and `ClonePatch.patchStream` both implement "items go before trailing non-stream children" and "only move what the server moved". They disagree on the first (R2-1).
- **Unmounted items.** The `places ? places.discardUnmounted(el) : this.trackAfterDiscarded(el)` branch appears twice (`dom_patch.ts:743-751`, `:987-997`).
- **Batch thresholds.** `size >= 2 ? set : single query` appears in six places in `view.ts`. Always building the set would remove the branches at no measurable cost.
- `shouldMove` tests `node.parentElement !== liveContainer` twice (`dom_patch.ts:845-858`).
- A comment in `stream_review_test.ts:121-126` still describes the removed detached-root search ("Searching `this.el` when `!this.el.isConnected`").

Tracked regression tests exist for B1, B2, H1, H3/Codex #6, H4, Codex #1 (delete, no lock), Codex #3, Codex #4 and Codex #7. I found none for H2, B3, B4, Codex #2, or Codex #1 through the copy. The H2/B3 behaviour is the part that regressed (R2-2).

`issues/4212.spec.js` now asserts the exact order and the exact events for the insert. For the move it still only checks that some `moved` event exists. Assert `[{type: "moved", id: "el-c"}]` so that a return of B2 fails the test.

## Corrections for `summary.md`

- "H2 + B3 … fixed cleanly": true for plain rows only. See R2-2.
- "B1 (… + client-added node positioning)": true without a lock only. See R2-1.
- "P1 … O(1) `getElementById`": ID lookups only. Component lookups still scan.
- The P1 row compares a Chromium time (8.5 ms) with a jsdom time (887 ms). Compare like with like.

## What held up

- One-list fuzzer: 0 failures in 2,500 seeds per mode on HEAD (no lock, unrelated lock, list locked, row locked; with and without limits and resets) and on base without locks.
- Two-list fuzzer: 0 failures in at least 1,000 seeds for each of the 16 combinations on HEAD (plain and component rows, with and without limits, four lock modes) and 2,500 seeds for each of the 4 combinations on base.
- The 76 Round 1 probe tests run without error at HEAD, and every Round 1 reproduction listed in the status table prints the expected result.
- A parked child LiveView runs no hook while detached, mounts the new hook once after reattachment with the element in the document, and joins a grandchild added while parked.
- The shared removal list for sibling component patches does not swallow removals: an unrelated row deleted in the same diff still fades, its hook and component are destroyed once, and only its CID is reported.
- Reports for evicted and unconsumed items do not include a component that has another valid placement in the same diff.

## Suggested order of work

1. R2-2: choose one rule for fading elements and apply it in every lookup, including `ComponentPlaces`. Add a test with a LiveComponent stream row, same list and other list, with and without an unrelated lock.
2. R2-1: use the trailing-only anchor in `ClonePatch.patchStream`. Add the client-inserted node case under a lock.
3. Component lookups: replace the per-row `findComponent` calls with one CID index, then benchmark component-row inserts in Chromium.
4. R2-3, R2-4, R2-5: small local changes (search a detached `this.el` in the presence helpers; skip fading siblings when checking "in place"; do not park a fading element).
5. Add the missing tests (H2, B3, B4, Codex #2, Codex #1 through the copy) and tighten the 4212 move assertion.
