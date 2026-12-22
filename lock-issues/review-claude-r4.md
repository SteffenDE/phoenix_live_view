# Round 4 review: `sd-stream-fixes` and `sd-view-clone-links-streams`

Reviewed 2026-12-21. Reviewer: Claude. Follows [review-claude-r3.md](review-claude-r3.md).

| Branch | Commit | Compared against |
| --- | --- | --- |
| `sd-stream-fixes` ("base") | `0d320fc0` | `main` (`128963a8`) and the Round 3 commit `20966302` |
| `sd-view-clone-links-streams` ("HEAD") | `8e8dfe18` | base, `main`, and the Round 3 commit `da80ae24` |

Genuine-gap DOM reuse across an unlocked `A → absent → B` gap is excluded, as [guarantees.md](guarantees.md) now states. I did not count fresh mounts or dropped pre-gap stream rows across unlocked gaps as findings.

## Verdict

**Base is merge-ready.** It has no new finding. The one commit since Round 3 (`0d320fc0`) implements R3-4 and the `"fading"` marker as recommended.

**HEAD is not merge-ready yet. Two fixes are needed first.** Both are small, both are in `view_clone.ts`, and neither is caused by the `pendingRemoval` removal. Both also exist at `da80ae24`. Earlier rounds missed them.

- [R4-1](#r4-1-a-lock-taken-during-a-phx-remove-fade-brings-a-deleted-stream-row-back-head-high): a lock that starts while a stream row is fading out brings the deleted row back for good. This is a regression against `main`.
- [R4-2](#r4-2-viewclonepark-is-exponential-in-the-nesting-depth-of-keyed-elements-head-medium-to-high): removing a nested subtree while any lock is held costs 2^depth calls. A 200-row table at keyed depth 13 takes 15 s in jsdom.

I applied both fixes to a scratch copy of HEAD. All 38 suites (754 tests) pass against it, and the Round 4 probes for portals, locks and gaps print the same results as unpatched HEAD.

**Removing `pendingRemoval`, `expiredLock`, `detached` mode, `canWait` and `holdRemoved` caused no regression that I could find.** Single-diff moves, locked-source adoption, locked-destination parking, the destroy handshake, portals, nested LiveViews, streams and `phx-remove` behave as at `da80ae24`, except for the intended genuine-gap changes and one change to record ([R4-3](#r4-3-a-card-kept-visible-by-a-locked-source-keeps-its-element-but-loses-its-stream-rows-head-low-decision-to-record)).

**The three portal fixes in `8c103233` are correct.** See [Portal fixes](#portal-fixes-in-8c103233).

## New findings

### R4-1. A lock taken during a `phx-remove` fade brings a deleted stream row back (HEAD, high)

**Classification:** public guarantee (`stream_delete` removes the row). Regression against `main` and base. Also present at `da80ae24`.

**Reproduction.** Stream `#l` with rows `[a, b, c]`. Each row has `phx-remove` with a transition.

1. A diff deletes `b`. The row starts to fade.
2. During the fade, an event locks an unrelated button `#x`.
3. Any other diff arrives before the reply. It can be unrelated to the list.
4. The fade ends. The reply arrives.

| Client | Lock on | During the fade | After the fade and the reply |
| --- | --- | --- | --- |
| `main`, base | `#x` | `[a, b, c]` | `[a, c]` |
| HEAD, `da80ae24` | `#x` | `[a, b, b, c]` (duplicate ID) | `[a, b, c]` |
| `main` | `#l` or an ancestor | `[a, b, c]` | `[a, c, b]` |
| base, HEAD | `#l` or an ancestor | `[a, b, c]` | `[a, b, c]` |
| HEAD with the fix below | any of the three | `[a, b, c]` | `[a, c]` |

The row stays after later inserts and after the lock is released. On `main` the bug needs a lock that encloses the list. On HEAD any lock in the LiveView triggers it.

A realistic trigger: the user deletes row `b`, then clicks delete on `c` and `d` within the fade time. The reply for `c` arrives while `d` is still locked.

**Cause.** `ViewClone`'s constructor copies `view.el` as it is (`view_clone.ts:41-53`). A fading row is still on the page, so the copy contains it. The server already deleted it, and stream rows are not part of the rendered tree, so no later diff removes it from the copy. When the container is patched from the copy, `ClonePatch.place` skips the fading element and creates a new one (`clone_patch.ts:269-288`).

A second symptom has the same cause. An element inside a LiveComponent fades, a lock and a diff create the copy during the fade, the fade ends, and the server adds the element again while the lock is held. HEAD inserts the old element again. Its transition has finished, so sticky `JS.hide` state would still apply to it. With the fix a new element is created.

**Suggested fix.** Drop the copies of fading elements when the copy is created, for the view element and for each teleported element:

```ts
// in the constructor, after linkAll(this.el, view.el):
this.dropFading(view.el);
// in copyPortalsIn, after linkAll(copy, teleported):
this.dropFading(teleported);

// The server already removed an element that is fading out on the page.
private dropFading(onPage: Element) {
  DOM.all(onPage, `[${this.view.binding("remove")}]`, (el) => {
    if (DOM.private(el, "removing") === this.view.id)
      (this.inCopy(el) as Element | undefined)?.remove();
  });
}
```

Add a test that deletes a `phx-remove` row, locks an unrelated element during the fade, and sends one more diff.

The variant with a lock on the list also fails on `main` and base. The same idea would fix it there, but it is not a regression, so it does not block base.

### R4-2. `ViewClone.park` is exponential in the nesting depth of keyed elements (HEAD, medium to high)

**Classification:** performance regression against `main`. Also present at `da80ae24`.

`park` runs for every element that a patch from the copy removes from the page. For an element that is not in the copy, it calls itself for every descendant with an `id` or a magic ID (`view_clone.ts:187-206`). Each of those calls lists its own descendants again. A descendant at keyed depth `d` is visited 2^(d−1) times.

Every function component root has a magic ID, so keyed depth grows quickly. The cost applies to ordinary removals while any lock is held, for example a `push_patch` that replaces the page content while a second event is in flight.

jsdom, 2026-12-21. One update removes the content while `#x` is locked:

| Removed content | Keyed depth | `park` calls | HEAD | HEAD with the fix | No lock |
| --- | ---: | ---: | ---: | ---: | ---: |
| Chain of nested `div[id]` | 12 | 2,048 | 38 ms | 2 ms | 1 ms |
| Chain | 16 | 32,768 | 568 ms | 2 ms | 1 ms |
| Chain | 20 | 524,288 | 9,561 ms | 2 ms | 1 ms |
| 200-row table (row, component, button, icon) | 7 | 12,004 | 236 ms | 67 ms | 26 ms |
| Same table under 3 more keyed wrappers | 10 | 96,032 | 1,639 ms | 66 ms | 24 ms |
| Same table under 6 more keyed wrappers | 13 | 768,256 | 15,029 ms | 71 ms | 30 ms |

Chromium is faster per call, but the call counts are the same.

**Suggested fix.** The recursion is redundant. The top-level `DOM.all` already lists every descendant in document order, and a parked element is removed, so its descendants fail the `contains` check.

```ts
park(el: Element): boolean {
  const isFading = (el: Element) => DOM.private(el, "fading") === this.view.id;
  if (isFading(el)) return false;
  if (this.has(el)) {
    this.parked.set(ViewClone.keyOf(el)!, el);
    return true;
  }
  DOM.all(el, `[id], [${PHX_MAGIC_ID}]`, (child) => {
    if (
      el.contains(child) &&
      this.view.ownsElement(child) &&
      !isFading(child) &&
      this.has(child)
    ) {
      this.parked.set(ViewClone.keyOf(child)!, child);
      child.remove();
    }
  });
  return false;
}
```

This parks the same elements as the current code. The `isInside` parameter and the special case for a top-level `phx-remove` element are not needed.

### R4-3. A card kept visible by a locked source keeps its element but loses its stream rows (HEAD, low, decision to record)

**Classification:** behavior change against `da80ae24`. Not covered by the wording of the exclusion, which names unlocked gaps.

Column A is locked. A diff removes the card from A. The card stays visible. A later diff inserts it in B.

| Client | Card element and hook | Stream rows in the card |
| --- | --- | --- |
| `da80ae24` | Same element, hook stays mounted | `[a, b]` kept |
| HEAD | Same element, hook stays mounted, `updated()` runs | Empty |

`ViewClone.adopt` reuses the element. The server renders the card in full with an empty stream, and `ClonePatch.patchStream` removes the old rows because their copies left the copy with the old card.

The result is consistent: no duplicate, no leak, and later inserts work. `component_ownership_test.ts` now deletes its modelled comments on every split move, which matches this. guarantees.md only says that "the live element and any lock on it are still reused". Add that existing stream rows and portal content inside the card are rendered again from the server state. A portal inside such a card is mounted fresh while the card element is reused.

### R4-4. Only the last stream diff sent to an absent component survives (both branches, low, inherited)

**Classification:** inherited from `main`. It contradicts one sentence in guarantees.md and one in summary.md.

A component is removed from its parent. Before `cids_destroyed`, the server sends component-only diffs to it. The component returns.

| Stream diffs while absent | Expected rows from those diffs | `main`, base, HEAD | `da80ae24` |
| --- | --- | --- | --- |
| insert `c` | `c` | `c` | `a, b, c` |
| insert `c`, insert `d` | `c, d` | `d` | `a, b, c, d` |
| insert `c`, insert `d`, delete `c` | `d` | none | `a, b, d` |

`Rendered.mergeKeyed` replaces the stored stream operation and its entries with each merge (`rendered.js:218-262`). `da80ae24` applied each diff to the detached element (`patchWaiting`), which HEAD removed on purpose.

Without a lock the window is two round trips. With a locked source it lasts as long as the lock, because the client does not report a component that is still visible.

guarantees.md says that server edits made during the gap "render in full on return". summary.md says that `Rendered` "retains stream ops for absent components and renders them in full on return". Both hold for one stream diff per stream only. Correct the wording, or accumulate stream operations in `Rendered` in a separate change.

### R4-5. Smaller points (HEAD, nits)

- `patchClone` now passes `includePortals = true` for every removed element (`view.ts:1157-1160`). This adds one `template[data-phx-portal]` query per removed element that has children. Deleting 2,000 of 4,000 rows while the list is locked runs 8,007 selector queries (6,007 at `da80ae24`). One jsdom run each took 325 ms and 297 ms, so the cost is small.
- `patchClone` collects the component IDs of the copy for `presentInClone`, and `maybePushComponentsDestroyed` collects them again together with the page.
- `stream_review_test.ts:438` still mentions `pendingRemoval`.
- Neither branch has a CHANGELOG entry. Base changes stream behavior for shared containers (two-pass order) and both add `moveBefore`.

## What I checked after the `pendingRemoval` removal

All results are from jsdom on 2026-12-21, with synthetic diffs passed to `view.update`.

| Area | Result at `8e8dfe18` |
| --- | --- |
| Single-diff move out of a portal (to a plain element, another portal, a new stream row; both template orders; no lock and `#x`) | 12 of 12: same element, hook stays mounted, no report, later update reaches it |
| Single-diff move into a portal (both orders; no lock and `#x`) | 4 of 4 correct |
| Locked source keeps a removed card, card gets its own lock, returns in B | One card, same element, moved to B at once, lock kept until its own reply, both reply orders |
| Locked source keeps a removed card that never returns | Card stays visible and locked, leaves with A's reply, one report, CID pruned |
| A → locked B (parked) → removed → returns to A, to B, or never | Hook destroyed once at removal, one `cids_will_destroy`, no `cids_destroyed` if it returns, fresh mount with full content, no parked element left |
| Removed, then inserted in locked B; reply to `cids_will_destroy` before or after the unlock | Component kept (it is in the copy), fresh mount, no `data-phx-skip` shell |
| Card with its own lock removed across a gap | Fresh unlocked card, copy released at removal, late reply is a no-op |
| Parked card with an older lock, acked while parked | Stays parked, receives the deferred edits on unlock, same element |
| Edits to an absent component that never returns, with and without a new child component (C6) | One report per edit, one `cids_destroyed` per CID, nothing left in `Rendered`, `destroyingCIDs` empty. `main` and base leak the child CID |
| Card with a child LiveView, single diff, no lock, `#x`, B | Same child element and `View`, child update applied |
| Card with a child LiveView, gap, no lock, `#x`, A, B | Child destroyed and joined again, except with A locked, where the card and the child are adopted |
| Card with `phx-remove`, single diff, no lock, `#x`, A, B | Same element, no transition left over |
| Component row moved between two streams, single diff and gap, no lock, `#x`, `#a`, `#b` | One row, correct list, full content, no stale destroy |
| Card with a portal parked behind locked B, then kept or removed | Teleported content and its hook stay while parked; removed and reported once if the card is removed |
| Round 3 probe suite (182 probes) at `da80ae24` and HEAD | Same output except genuine-gap cases. 3 probes read the removed `pendingRemoval` field |
| Stream fuzzers, two-pass model | One list: 0 failures in 1,500 seeds for each of 8 combinations (HEAD) and 2 (base). Two lists: 0 in 300 seeds for each of 16 (HEAD) and 4 (base) |

I found no remaining reader of the removed state. `DOM.isLocked` has no other caller that depended on `expiredLock`. `undoRefs` no longer reaches a removed element, which matches `main`: its listeners for `phx:undo-lock` do not fire, and its attributes are garbage.

## Portal fixes in `8c103233`

- **Portal content in `patchClone`.** A component that only existed in a portal inside the copy is reported when the portal is removed (delete, reset, plain replacement). A component that is still on the page or elsewhere in the copy is filtered by `hasComponent`, so the wider scan causes no false report. Reset of change tracking uses the same list.
- **Parked portal template.** `removeUnusedPortals` keeps the teleported content when the parked root is the template itself, or contains it. A child LiveView never calls `removeUnusedPortals` while its element is detached, because `patchFromClone` returns first. I found no path that removes the teleported content of a parked child.
- **`DOM.portalRoots` leaf return.** Correct for elements, for a non-portal `<template>` and for an empty fragment.

One limit is unchanged and matches `main`: a LiveComponent whose root element is the direct child of a hand-written `<template data-phx-portal>` disappears when it moves into or out of that portal in one diff. `<.portal>` always renders a wrapper element, so this is unsupported input. I list it only because the cause is easy to hit when writing tests: `teleport` and `patchPortal` return early when the template root carries `data-phx-skip`.

## Inherited and unchanged

- **`phx-remove` component across a gap without a lock.** A component with `phx-remove` on its root is removed, then added elsewhere in a later diff during the fade. morphdom reuses the fading element. When the fade ends the element is removed, and the client sends `cids_will_destroy` and `cids_destroyed` for a component the server renders. Same on `main`, base, `da80ae24` and HEAD. With any lock held, HEAD mounts a fresh element and the result is correct. This is the one case I found that conflicts with "no stale `cids_destroyed`" in the gap checklist. Round 3 listed it.
- C6 on base is the same as on `main`. HEAD fixes it.
- Codex #5, Codex #8, the 8-pass limit of the drain loop and P3 are unchanged.

## Complexity and maintainability

The removal is a clear improvement. `ViewClone` has one job again, `DOMPatch` has no third lookup mode, and the destroy handshake no longer shares state with element lifetime. I would keep it.

Remaining duplication, none blocking:

- The selector `[data-phx-view="…"][data-phx-component]` is built in `View.componentSelector`, `View.afterElementsRemoved`, `ComponentPlaces.selector`, `ViewClone.findComponent` and `ViewClone.separateParkedComponents`.
- `DOM.private(el, "fading") === view.id` appears in five places (`DOMPatch`, `ComponentPlaces`, `ViewClone.park`, `ViewClone.findExisting`, `ClonePatch.place`). One `DOM` helper would do.
- `hasComponent` and `collectPresentCIDs` implement the same rule (page, copy, detached view element, parked elements) for one ID and for a set. They are consistent today.
- `rendered.componentCIDs(diff)` and `isComponentOnlyDiff(diff)` are computed in `update` and again in `patchClone`.
- Stream placement still exists twice (`applyStream`, `ClonePatch.patchStream`), and deferred stream discards are finalized in two places with different checks (`!el.parentElement`, `!el.isConnected`). Both were noted in Round 3. R4-1 is one more case where the copy and the page disagree about fading rows.

Lifetime wording: the copy exists at most while `hasLocks() || !el.isConnected`. It is created by the first diff in that state and released by the next patch from the copy. summary.md says "if and only if".

## Corrections for `summary.md` and `guarantees.md`

- summary.md: "`Rendered` retains stream ops for absent components and renders them in full on return" holds for one stream diff per stream (R4-4).
- summary.md: open consideration 1 (genuine-gap parking) is decided. The "Where `sd-view-clone-links` wins" entry about genuine-gap parking no longer applies to this branch.
- summary.md: the header says "Updated 2026-12-20" and the content is from 2026-12-21. The Chromium table is from `da80ae24`.
- guarantees.md, gap section: state what happens to stream rows and portal content when a lock kept the card visible (R4-3), and qualify "render in full on return" (R4-4).
- guarantees.md, gap section: "no stale `cids_destroyed`" has the inherited `phx-remove` exception above until it is fixed.

## Scope and method

I read `guarantees.md`, `summary.md`, `review-claude-r3.md`, the diffs `da80ae24..8e8dfe18`, `20966302..0d320fc0` and the lock-layer part of `sd-stream-fixes..8e8dfe18`, and the current `view_clone.ts`, `clone_patch.ts`, `component_places.ts`, `dom_patch.ts` and the update, clone and destroy code in `view.ts`.

Results, all from 2026-12-21:

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` at HEAD and on a snapshot of base | passes |
| `npx jest --coverage=false` at HEAD | 38 suites, 754 tests pass |
| Base's own tests on a `git archive` snapshot of `0d320fc0` | 27 suites, 490 tests pass |
| Tracked tests against HEAD with the R4-1 and R4-2 fixes | 38 suites, 754 tests pass |
| `eslint` on the lock-layer files, `prettier --check`, `git diff --check main..HEAD` | clean |

Probes are in `.workspace/lock-issues/probes-claude-r4/` (not tracked):

| File | Content |
| --- | --- |
| `r4_a_perf_test.ts`, `r4_h_parktree_test.ts` | R4-2 |
| `r4_e_fade_test.ts`, `r4_f_dbg_test.ts` | R4-1 |
| `r4_b_portal_test.ts` | Single-diff portal moves |
| `r4_c_locks_test.ts`, `r4_d_gap_test.ts`, `r4_g_more_test.ts` | Adoption, parking, destroy races, nested LiveViews, `phx-remove`, R4-3, R4-4 |
| `src-headfix/` | HEAD with both suggested fixes |

```
npx jest --config .workspace/lock-issues/probes-claude-r4/jest.head.json            # working tree
npx jest --config .workspace/lock-issues/probes-claude-r4/jest.prevhead.json        # da80ae24
npx jest --config .workspace/lock-issues/probes-claude-r4/jest.base.json            # 0d320fc0
npx jest --config .workspace/lock-issues/probes-claude-r4/jest.main.json            # 128963a8
npx jest --config .workspace/lock-issues/probes-claude-r4/jest.headfix-probe.json   # HEAD with both fixes
npx jest --config .workspace/lock-issues/probes-claude-r4/jest.headfix-tracked.json # tracked tests on the fixed copy
```

Limits:

- Every reproduction is a synthetic client diff in jsdom. I ran no server, no Playwright and no Chromium benchmark. The 249/249 E2E result and the Chromium numbers in summary.md are not re-verified for `8e8dfe18`.
- Timings are jsdom timings. Use the call counts and the ratios.
- Transitions are simulated by holding the `transitionRemoves` callback. Destroy replies are simulated promises.
- The fuzzers still do not cover `phx-remove`, portals or nested LiveViews. R4-1 was found by a hand-written probe.
- Tracked files and the checked-out branch were not changed.

## Suggested order of work

1. R4-1: drop fading elements from a new copy. Add the test.
2. R4-2: make `park` a single pass.
3. Record R4-3 and correct the R4-4 wording in guarantees.md and summary.md.
4. Optional: fix the inherited `phx-remove` gap case, and the R4-1 variant with a lock on the list, on base.
5. Run the Chromium benchmarks and the E2E suite once on the final commit.
