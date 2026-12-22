# Final pre-merge review: `sd-stream-fixes` and `sd-view-clone-links-streams`

Reviewed 2026-12-21. Reviewer: Claude. Follows [review-claude-r5.md](review-claude-r5.md).

| Branch | Commit | Compared against |
| --- | --- | --- |
| `sd-stream-fixes` ("base") | `40b4d0dc` | `main` (`128963a8`), Round 5 base `eab5beec`, `0d320fc0`, `a9be01fb` |
| `sd-view-clone-links-streams` ("HEAD") | `7e5d17e2` | base, `main`, Round 5 HEAD `064aa750` |

DOM reuse across an unlocked `A → absent → B` gap is excluded, as [guarantees.md](guarantees.md) states. I did not count fresh mounts or dropped pre-gap stream rows across unlocked gaps as findings.

## Verdict

| Branch | Verdict | Blocking |
| --- | --- | --- |
| Base `40b4d0dc` | **Not merge-ready.** One regression against `main` that ordinary apps can hit. | [F2](#f2-unlock-removes-all-stream-rows-of-a-portal-inside-the-locked-element-base-high) |
| HEAD `7e5d17e2` | **Merge-ready after one small fix.** All Round 5 findings are fixed. One remaining case of the Round 5 "child reported before its parent" class. | [F1](#f1-a-child-that-only-the-copy-received-is-reported-before-its-visible-parent-head-medium-narrow-timing) |

I verified a candidate fix for each finding on scratch copies. All tracked tests pass with the fixes (base 27 suites / 496 tests, HEAD 39 suites / 795 tests).

| ID | Branch | Finding | Severity | Against `main` |
| --- | --- | --- | --- | --- |
| F2 | base | Unlocking an element removes every stream row of a portal whose `<template>` is inside it | High | Regression. Introduced between `a9be01fb` and `0d320fc0` |
| F3 | base | A portal created behind a lock loses its stream rows when a second diff arrives before the unlock | Medium | `main` is also wrong. The `40b4d0dc` fix covers one diff only |
| F4 | base | A never-mounted component nested in a row moves out of a locked stream without `mounted()` | Low | `main` is worse (stale row or empty shell) |
| F1 | HEAD | A child that only the copy received is reported destroyed while a lock keeps its parent visible | Medium, narrow timing | Not on `main` (no copy). Present since at least `064aa750` |

HEAD does not have F2, F3 or F4. It resolves streams through the view copy and has no private lock clones.

## Round 5 fixes

| Fix | Branch | Result |
| --- | --- | --- |
| R5-3: `findLiveElement` scans lock clones only for containers, explicit deletes and `data-phx-skip` | base | **Correct.** 8,000-row insert with 200 locked elements: 4,374 ms → 38.7 ms (Chromium, table below). Rows that only exist in a lock clone still update, delete, reinsert and move to another stream by delete, reset or limit (probe C1, 14 variants, same end state as HEAD) |
| Codex R5: deferred portal templates teleport only when connected | base | **Correct for one diff.** Breaks with a second diff: F3. The same unlock path has the older F2 |
| Codex R5: clone rows marked `"unmounted"` | base | **Correct for row roots.** Mounted once on transfer, no `phx-remove` for rows that never showed. Misses nested elements: F4 |
| R5-1: sweep portals again after destroying parked elements | HEAD | **Correct.** All five Round 5 variants and the Round 4 G5 probe now remove the content, destroy the hook and report the CIDs. Nested portals (portal in portal) are swept in all four of my variants. `064aa750` left the inner portal on the page even without a lock |
| R5-2: `withRenderedChildren` replaces `removedCIDs` | HEAD | **Correct for a child added after the parent left the copy.** All Round 5 B1 and B2 variants pass. The mirrored order is F1 |
| Present-parent filter (`6e35e3da`) | HEAD | Correct. A child inside `phx-update="ignore"` is not reported ahead of its visible parent |
| `parkDescendants` on portal tag change and parked wrapper ID change | HEAD | Correct in the tracked tests and in my E2 and E3 probes. The loop in `patchFromClone` terminates: each pass removes at least one parked entry, and entries added by `parkDescendants` are still in the copy |
| `waitingForRemoval` / `unseenChildren` | HEAD | Correct for replace, clear, restore and return. Does not cover F1 |
| `excludeIgnoredReferences`, `noteIgnoredContent`, `ignoredRemovals` | HEAD | Correct in 8 probe variants (D1, D2). `main` throws `missing component` or shows an empty `data-phx-skip` shell in the same sequences. No measurable cost (table below) |

Replaying the Round 4 suite (133 probes) and the Round 5 suite on HEAD gives the same output as `064aa750` except for the intended fixes above.

## New findings

### F2. Unlock removes all stream rows of a portal inside the locked element (base, high)

**Classification:** public guarantee (stream rows stay until deleted). Regression against `main`. Not on HEAD.

**Reproduction.** Probe `final_b_portal_stream_test.ts`, B1.

```html
<div id="L">
  <span id="txt">t0</span>
  <template id="tp" data-phx-portal="#target">
    <div id="wrap"><ul id="s" phx-update="stream">…a, b…</ul></div>
  </template>
</div>
```

1. An event locks `#L`.
2. Any diff that reaches `#L` arrives. A text change in `#txt` is enough. So is a stream insert, update or delete.
3. The lock is released.

| Diff in step 2 | `main`, `a9be01fb` | `0d320fc0`, `eab5beec`, `40b4d0dc` | HEAD |
| --- | --- | --- | --- |
| `#txt` changes | `[a, b]` | **`[]`**, `destroyed a`, `destroyed b` | `[a, b]` |
| insert `c` | `[a, b, c]` | **`[]`**, three hooks destroyed | `[a, b, c]` |
| delete `a` | `[b]` | **`[]`** | `[b]` |
| update `a` | `[a, b]` | **`[]`** | `[a, b]` |

The server does not send the rows again, so they stay lost until the next reset.

**How likely.** A form change locks the input and its form (`view.ts`, `pushInput`). `pushEvent` from a hook locks the hook element. The lock must outlast one diff. Examples: a search form with `phx-change` whose results are a stream in a `<.portal>` inside the form, when the user types a second character before the first reply arrives. A hook element that pushes events and contains a teleported stream, when a broadcast arrives before the reply.

**Cause.** The unlock morph (`undoRef !== null`) treats every stream container in the private clone as the complete list (`dom_patch.ts:437-455`, `:490-499`). That is true for containers in the clone itself. It is false for teleported content. The rows of a teleported stream only exist on the page. The clone's template holds an empty container, because `extractStreams` strips the rows and stream ops go directly to the teleported element. `teleport` (`dom_patch.ts:1397`) runs the same morph, so every row counts as deleted.

**Suggested fix.** Teleported content never uses complete-list replay:

```ts
const morph = (
  targetContainer,
  source,
  withChildren = this.withChildren,
  // Only a private lock clone holds the complete list of its streams.
  // Teleported content keeps its rows on the page.
  completeStreams = this.undoRef !== null,
) => {
```

Replace the three stream checks on `this.undoRef` in the morph callbacks with `completeStreams`, and call `morph(portalTarget, toTeleport.cloneNode(true), true, false)` in `teleport`. Verified: all 15 B1 variants match `main`, and 27 suites / 496 tests pass. A portal that is new at unlock still receives its rows, because its container does not exist on the page yet and is added as a whole.

### F3. A portal created behind a lock loses its rows on the next diff (base, medium)

**Classification:** review requirement (deferred work must reach the page on unlock). `main` is also wrong here: it teleports at once and destroys the rows. Not on HEAD.

**Reproduction.** Probe B2. `#L` is locked.

1. A diff adds a `<.portal>` with a stream `[a, b]` inside `#L`.
2. A diff inserts `c`.
3. A diff deletes `a`.
4. The lock is released.

| | Expected | `main` | `40b4d0dc` | `40b4d0dc` with the fix | HEAD |
| --- | --- | --- | --- | --- | --- |
| Rows after step 4 | `[b, c]` | `[]` | **`[]`** | `[b, c]`, each mounted once | `[b, c]`, each mounted once |

The tracked test for this case sends one diff and passes. With an existing portal that receives a new stream container behind the lock, the same loss applies to that container.

**Cause.** `onBeforeElUpdated` replaces the content of the deferred template on every diff: `fromEl.content.replaceChildren(toEl.content.cloneNode(true))` (`dom_patch.ts:634`). `toEl` never contains stream rows. The deferred template was the only place that held them.

**Suggested fix.** Carry the rows over when the template is not connected:

```ts
const content = toEl.content.cloneNode(true) as DocumentFragment;
if (!fromEl.isConnected) {
  // A template that waits in a private lock clone is the only place
  // that holds the rows of its streams.
  DOM.all(fromEl.content, `[${phxUpdate}="${PHX_STREAM}"][id]`, (old) => {
    const container = content.getElementById(old.id);
    const rows = Array.from(old.children).filter((row) =>
      row.hasAttribute(PHX_STREAM_REF),
    );
    if (container) container.prepend(...rows);
  });
}
fromEl.content.replaceChildren(content);
```

Verified together with the F2 fix: B2 gives `[b, c]`, and 496 tests pass. The sketch does not descend into a portal nested in the deferred template.

### F4. A nested never-mounted component moves out of a locked stream without `mounted()` (base, low)

**Classification:** public guarantee (a hook mounts when its element joins the page). `main` is worse. Not on HEAD.

**Reproduction.** Probe `final_c2_nested_skip_test.ts`. Stream `#a` is locked.

1. A diff inserts row `r2` into `#a`. The row contains LiveComponent 1 with a hook on its root. It only exists in the lock clone.
2. A diff deletes `r2` and inserts row `r3` with the unchanged component into the unlocked stream `#b`.

| | `main` | `40b4d0dc` | with the fix | HEAD |
| --- | --- | --- | --- | --- |
| Component in `#b > #r3` | content shown, stale empty `r2` appears in `#a` on unlock | content shown | content shown | content shown |
| `mounted()` | never | **never** | once | once |

**Cause.** The `"unmounted"` marker is only checked for a row that is itself transferred. A nested element found in a lock clone goes through `restoreStreamDescendants`, which adds it to `restoredNodes` (`dom_patch.ts:386-391`). `notifyAddedTree` then skips it.

**Suggested fix.** In `restoreStreamDescendants`, do not add the element to `restoredNodes` when the target container is connected, the element is not, and its row carries `"unmounted"`. Verified: one mount, 496 tests pass. The patch is in `probes-claude-final/base-fix.patch`.

### F1. A child that only the copy received is reported before its visible parent (HEAD, medium, narrow timing)

**Classification:** review requirement ("never ahead of a parent still visible behind a lock or fade", guarantees.md). Same class as R5-2. Present on `064aa750` too, so it is not a regression of the last four commits.

R5-2 covered a child that arrives after the parent left the copy. F1 is the other order.

**Reproduction.** Probe `final_a_cids_test.ts`, A1. Server model as in Round 5: `cids_will_destroy` marks, rendering a CID clears its mark, `cids_destroyed` deletes what is still marked.

1. `#A` is locked. It contains card CID 1.
2. A component diff gives the card a child: `{c: {1: {0: 2}, 2: {...}}}`. The copy shows the child. The page does not, because `#A` is locked.
3. A diff removes the card from `#A`. The card stays visible. HEAD sends `cids_will_destroy [2]`.
4. The reply arrives while `#A` is still locked. HEAD sends `cids_destroyed [2]`. The server deletes CID 2.
5. The server renders the card in `#B`. CID 1 was never marked and did not change, so the diff is `{1: 1}`.

| Client | Result |
| --- | --- |
| HEAD, steps in this order | `Cannot continue render due to missing component: 2`. The card keeps its old content in `#A`. The server has CID 1 without its child |
| HEAD, step 5 before step 4 | Correct |
| HEAD, card never returns | Correct: `[1, 2]` reported and destroyed |
| HEAD with the fix | Correct in all three orders. No report while the card is visible. `[1, 2]` together if the card never returns |

**How likely.** As for R5-2: the lock must outlast one `cids_will_destroy` and one `cids_destroyed` round trip. That needs a second event on the same element before the first reply, a lock held by another LiveView, or a long-running event. I did not reproduce it against a real server.

**Cause.** `patchClone` (`view.ts:1197-1214`) passes every CID of the removed copy subtree to `maybePushComponentsDestroyed`. The parent is present on the page and is skipped. The child is absent from the page and from the copy, so it is reported alone.

**Suggested fix.** Hold back children of a removed parent that is still on the page, and track them as `unseenChildren`:

```ts
removedCIDs.forEach((cid) => this.rendered!.resetRender(cid));
// A removed parent that a lock or fade keeps on the page leaves together
// with the children that only the copy received. Do not report such a
// child ahead of its parent.
const onPage =
  removedCIDs.length >= 2 ? this.collectPresentCIDs() : undefined;
const kept = new Set(
  removedCIDs.filter((cid) =>
    onPage ? onPage.has(cid) : this.hasComponent(cid),
  ),
);
const held = new Set(
  kept.size
    ? this.withRenderedChildren([...kept]).filter((cid) => !kept.has(cid))
    : [],
);
this.maybePushComponentsDestroyed(
  held.size ? cids.filter((cid) => !held.has(cid)) : cids,
);
for (const cid of removedCIDs) {
  if (held.has(cid)) clone.unseenChildren.add(cid);
  else if (!this.destroyingCIDs.has(cid)) clone.waitingForRemoval.add(cid);
}
```

The held child must go to `unseenChildren`, not `waitingForRemoval`. Otherwise it counts as retained at unlock and leaks when the server replaced it in the meantime.

Verified on a scratch copy:

- 39 suites / 795 tests pass, `tsc` passes.
- A1: 9 variants correct. A2 (child replaced or cleared while the parent waits, parent returns or not): no early report, the replaced child is destroyed at unlock, the new child survives.
- 4,000 extra seeds of `component_ownership_test.ts` pass.
- Cost in Chromium with an unrelated lock: +1 to +3.5 ms on the component benchmarks below (for example 6.1 → 7.6 ms for deleting 1,000 component rows). `collectPresentCIDs` now runs twice per diff. Pass the set down to `maybePushComponentsDestroyed` to avoid that.

## Other observations

None of these block a merge.

**Behavior**

- **Teleported content of a parked element is stale until unlock (HEAD).** A card with a `<.portal>` waits behind a locked destination. An update to a component inside the teleported content does not show until the destination unlocks (probe E1). The content then updates once. This follows the "lock surrounding the source" rule. I note it because the portal target itself is not locked.
- **Two `cids_will_destroy` messages for one removal (HEAD).** Removing a card with a portal reports `[1]` and then `[2]` in the same tick. `main` sends `[1, 2]`. Both end up destroyed.
- **Inherited:** a `phx-remove` component that returns during its fade without a lock is destroyed when the fade ends (`main`, base and HEAD). Tracked separately in guarantees.md.

**Code clarity and complexity**

- **CID removal state is spread over six fields (HEAD).** `destroyReports`, `destroyingCIDs`, `ignoredRemovals`, `skippedComponents` on `View`, and `waitingForRemoval`, `unseenChildren` on `ViewClone`. `maybePushComponentsDestroyed` now has three filter stages, and `update` starts with 25 lines of bookkeeping for one rare case. Each piece is commented and tested, but F1 shows that the rules are hard to hold in one's head. Consider moving them into one class with the invariant stated once: a CID is reported when it has no placement on the page, in the copy, parked, or in a `Rendered` subtree of a placed component.
- **`withRenderedChildren` has three modes** (plain, with a `present` filter, with `includeView`). The list of skipped keys (`s`, `r`, `p`, `kc`, `stream`) is duplicated in `reReportAbsentDiffCIDs`. Share one walker.
- **`update` calls `withRenderedChildren(touchedWaiting)` twice with the same loop body.** Extract a helper.
- **Base still cites the bug inventory in comments:** `dom_patch.ts:210` (Codex R2 #3), `:740` (N5), `:752` (B1/B2), `:1239` (R2-2), and `stream.ts:150-155` (N5 to N10). HEAD removed them. They conflict on merge otherwise.
- **`View.noteIgnoredContent` is public** only because `DOMPatch` calls it. Mark it `@internal` or pass a callback.
- Neither branch has a CHANGELOG entry. Base changes the order of operations for two streams in one container and adds a `<template data-phx-stream-id>` marker to rendered HTML. Both add `moveBefore`.

**Size**

Minified and gzipped (esbuild 0.20.2, `--minify`, `gzip -9`, `phoenix` external, 2026-12-21):

| | `main` | base | HEAD |
| --- | ---: | ---: | ---: |
| Size | 38,992 B | 41,597 B | 47,465 B |
| Against `main` | | +6.7% | +21.7% |

summary.md gives 44 to 45 KB for the lock branches. HEAD is now about 3 KB above that.

## Performance

Chromium 156.0.8078.79, headless, macOS, 2026-12-21. Median of 5 to 9 runs in one page load. The harness bundles each commit with esbuild and drives `view.update` with a stubbed channel. There is no server and no network. Use the ratios. All values are milliseconds.

| Scenario | `main` | base | `064aa750` | HEAD |
| --- | ---: | ---: | ---: | ---: |
| Insert 300 rows into 3,000 | 3.4 | 4.6 | 4.4 | 4.3 |
| Insert 300 rows (8 keyed descendants) into 3,000 | 10.2 | 11.7 | 11.4 | 11.4 |
| 50 single appends on 5,000 | 167 | 214 | 225 | 225 |
| Insert 8,000 rows | 34.6 | 38.6 | 35.8 | 36.6 |
| Delete 1,000 of 3,000 rows | 2.7 | 4.6 | 4.9 | 4.9 |
| Insert 300 rows into 3,000, unrelated lock | 3.3 | 4.1 | 13.1 | 13.2 |
| Insert 300 rows (8 keyed descendants) into 3,000, unrelated lock | 9.8 | 11.5 | 39.8 | 40.2 |
| 50 single appends on 5,000, unrelated lock | 166 | 215 | 346 | 354 |
| Insert 8,000 rows, unrelated lock | 35.7 | 38.1 | 75.0 | 74.2 |
| Delete 1,000 of 3,000 rows, unrelated lock | 2.6 | 4.4 | 15.0 | 15.3 |
| Remove a 200-row table (keyed depth 7), unrelated lock | 0.9 | 1.0 | 2.2 | 2.2 |
| Remove a 200-row table (keyed depth 13), unrelated lock | 1.0 | 1.0 | 2.4 | 2.4 |

Stream inserts with many locked elements (R5-3):

| Scenario | `main` | `eab5beec` | base | base with F2 to F4 fixes | HEAD |
| --- | ---: | ---: | ---: | ---: | ---: |
| Insert 8,000 rows, 1 locked element | 33.5 | 74.3 | 38.6 | 39.0 | 74.9 |
| Insert 8,000 rows, 20 locked elements | 33.5 | 497 | 38.2 | 37.9 | 73.8 |
| Insert 8,000 rows, 200 locked elements | 34.1 | 4,374 | 38.7 | 39.0 | 77.4 |
| Insert 300 rows into 3,000, 200 locked elements | 3.9 | 165 | 5.1 | 5.0 | 13.7 |

Component removal, to measure `withRenderedChildren` and `excludeIgnoredReferences`. "Hidden" means an ignored element whose server content contains a component, so `skippedComponents` is set:

| Scenario | `main` | base | `064aa750` | HEAD | HEAD with F1 fix |
| --- | ---: | ---: | ---: | ---: | ---: |
| Delete 1,000 of 2,000 component rows | 18.1 | 18.9 | 2.1 | 2.4 | |
| Same, hidden component | 17.9 | 18.3 | 2.4 | 2.7 | |
| Same, unrelated lock | 17.7 | 18.4 | 5.7 | 6.1 | 7.6 |
| Same, hidden component and unrelated lock | 17.6 | 18.5 | 6.0 | 6.2 | 7.3 |
| 500 parents each drop a child component (component-only diff) | 21.3 | 21.3 | 16.7 | 16.9 | |
| Same, hidden component | 21.5 | 21.4 | 16.5 | 16.9 | |
| Same, unrelated lock | 20.5 | 21.1 | 21.1 | 21.4 | 24.9 |
| 20 parents each drop a child, 2,000 components on the page | 1.5 | 1.5 | 1.4 | 1.3 | |
| Same, hidden component | 1.5 | 1.5 | 1.3 | 1.7 | |
| Same, unrelated lock | 1.5 | 1.6 | 4.9 | 4.9 | 6.1 |

- **No new performance cliff.** HEAD equals `064aa750` within noise. The new CID logic adds at most 0.4 ms. `ComponentPlaces` batches removed components, so `excludeIgnoredReferences` runs once per diff, not once per component patch.
- **Base against `main` without a lock:** 1.1 to 1.7 times slower on plain stream operations. Unchanged since Round 5.
- **HEAD against `main` with an unrelated lock:** 2 to 5.8 times slower. This is the known cost of the full-view copy. It does not grow with the number of locked elements.
- The "HEAD with F1 fix" column ran while a fuzzer used the machine. Treat it as an upper bound.

## What I checked

All results are from 2026-12-21. Unless marked otherwise they are jsdom results with synthetic diffs passed to `view.update`.

| Check | Result |
| --- | --- |
| `npx jest --coverage=false` at HEAD | 39 suites, 795 tests pass |
| Base's own tests on a `git archive` snapshot of `40b4d0dc` | 27 suites, 496 tests pass |
| `npx tsc --noEmit` at HEAD and on the base snapshot | passes |
| `prettier --check` and `eslint` on `assets/js/phoenix_live_view` and `assets/test`, `git diff --check` for both branches | clean |
| Tracked tests against HEAD with the F1 fix | 39 suites, 795 tests pass |
| Base's tests against base with the F2, F3 and F4 fixes | 27 suites, 496 tests pass |
| `component_ownership_test.ts`, seeds 50000 to 53999 | pass on HEAD and on HEAD with the F1 fix |
| `locks_test.ts`, seeds 70000 to 71499, one run per check | All six checks pass on HEAD: `unique ids`, `page without locks`, `page with locks`, `typed text`, `components`, `client state` |
| Round 4 probe suite (133 probes) and Round 5 suite on HEAD against `064aa750` | Differences only where intended: R5-1 and R5-2 fixed |

| Probe file | Area | Variants | Result |
| --- | --- | ---: | --- |
| `final_a_cids_test.ts` | Child seen by the copy only, parent kept by a lock | 12 | F1 |
| `final_b_portal_stream_test.ts` | Stream in a portal behind a lock, existing and new portal | 17 | F2, F3 |
| `final_c_unmounted_test.ts` | Rows that only exist in the deferred copy: update, delete, reinsert, move by delete, reset or limit, move back | 14 | Base and HEAD agree. `main` keeps deleted rows |
| `final_c2_nested_skip_test.ts` | Never-mounted component nested in a row | 2 | F4 |
| `final_d_ignore_test.ts` | Component hidden in an ignored element from the start, or moved into it, then region removed, reference removed, or moved back, with and without a lock | 8 | HEAD correct. `main` throws or shows an empty shell |
| `final_e_portal_test.ts` | Nested portals in a removed or parked card, parked card moving on, lock inside teleported content | 10 | HEAD correct. `064aa750` left the inner portal |

I also read these parts for the cases named and found no problem: termination of the `destroyUnusedParked` and `removeUnusedPortals` loops; `parkDescendants` with a detached wrapper and a nested LiveView; numeric non-CID values in `Rendered` that `withRenderedChildren` could misread (`magicId` is a string, `s`, `r`, `kc`, `p`, `stream` are skipped, `km` is never stored); stale `Rendered` entries of removed parents; `skippedComponents` reset on join; clone release paths (`dropPendingRefs`, `destroy`); how HEAD merged the base changes (it uses none of the `isConnected` or `"unmounted"` logic, which is right because nodes in its inert document report `isConnected`).

## Corrections for `summary.md` and `guarantees.md`

- summary.md: test counts for both branches are correct. I did not re-run the E2E suites.
- summary.md: the base entry "Deferred portal templates … preserving initial portal streams" holds for one diff only (F3), and the unlock replay removes rows of existing portals (F2).
- summary.md: bundle size. HEAD is 47.5 KB by my measurement, not 44 to 45 KB.
- summary.md: the Chromium table is still from `da80ae24`.
- guarantees.md, "Verify server cleanup": add that a child which only the copy received follows the same rule as a child added after the removal (F1).
- guarantees.md, portals: add that stream rows inside teleported content survive the unlock of an element that contains the portal's `<template>` (F2), also when the portal was created behind the lock and more diffs follow (F3).

## Scope and limits

- Every reproduction is a synthetic client diff. I ran no Phoenix server and no Playwright suite. The 249/249 and 244/244 E2E results in summary.md are not re-verified.
- F1 uses the model of the server's deletion marks from Round 5, written from `diff.ex`. Confirm it with a real LiveView.
- Benchmarks ran in Chromium only.
- Transitions are simulated by holding the `transitionRemoves` callback.
- The fuzzers still do not cover `phx-remove`, portals or nested LiveViews. F2 went unnoticed for three rounds for that reason. A fuzz step that puts a stream into a portal would have found it.
- I changed no tracked file and no branch.

## Files

Everything is in `.workspace/lock-issues/probes-claude-final/` (not tracked).

| File | Content |
| --- | --- |
| `tests/final_*_test.ts`, `tests/common.ts` | Probes |
| `base-fix.patch` | F2, F3 and F4 fixes against `40b4d0dc` (`dom_patch.ts`) |
| `head-fix.patch` | F1 fix against `7e5d17e2` (`view.ts`) |
| `src-basefix/`, `src-headfix/` | Sources with the fixes applied |
| `src-main/`, `src-base/`, `src-prevbase/`, `src-prevhead/`, `src-r3base/`, `src-firstbase/` | Snapshots of `128963a8`, `40b4d0dc`, `eab5beec`, `064aa750`, `0d320fc0`, `a9be01fb` |
| `bench/entry.ts`, `bench/run.mjs`, `bench/*.json` | Chromium benchmark harness and raw results |
| `fuzz-*.log`, `tracked-*.log` | Fuzzer and test logs |

```
P=.workspace/lock-issues/probes-claude-final
npx jest --config $P/jest.head.json            # working tree
npx jest --config $P/jest.base.json            # 40b4d0dc
npx jest --config $P/jest.main.json            # 128963a8
npx jest --config $P/jest.prevhead.json        # 064aa750
npx jest --config $P/jest.prevbase.json        # eab5beec
npx jest --config $P/jest.headfix.json         # HEAD with the F1 fix
npx jest --config $P/jest.basefix.json         # base with the F2 to F4 fixes
npx jest --config $P/jest.headfix-tracked.json # tracked tests on the fixed HEAD copy
npx jest --config $P/jest.basefix-tracked.json # base's tests on the fixed base copy
```

## Suggested order of work

1. Base: apply the F2 fix with a test for an existing portal (text change, insert, delete while locked). Then F3 and F4 with their tests. Remove the inventory labels from comments.
2. Merge base into HEAD. HEAD keeps its own `dom_patch.ts` logic. The new base tests should pass there unchanged, because HEAD already gives the right results in the probes.
3. HEAD: apply the F1 fix with a test for "child first, then parent removed, reply before return".
4. Update summary.md and guarantees.md as listed above.
5. Run the E2E suite once on the final commits, and one real-server check of the F1 and R5-2 sequences.
