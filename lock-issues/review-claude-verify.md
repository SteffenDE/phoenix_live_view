# Verification review: fixes on `sd-stream-fixes` and `sd-view-clone-links-streams`

Reviewed 2026-12-21. Reviewer: Claude. Follows [review-claude-final.md](review-claude-final.md) and [review-codex-final.md](review-codex-final.md).

| Branch | Commit | Compared against |
| --- | --- | --- |
| `sd-stream-fixes` ("base") | `1d52e9c4` | `40b4d0dc`, `main` (`128963a8`) |
| `sd-view-clone-links-streams` ("HEAD") | `cd8859f5` | `7e5d17e2`, base, `main` |

Codex #6 (portal target behind a lock) is deferred and not counted. DOM reuse across an unlocked `A → absent → B` gap is excluded, as [guarantees.md](guarantees.md) states.

## Verdict

| Branch | Verdict | Open |
| --- | --- | --- |
| Base `1d52e9c4` | **Merge-ready for the six named fixes.** All of them hold. One gap of the same class as F3 remains in the code that updates a deferred portal template. | [V-B1](#v-b1-a-second-diff-replaces-the-content-of-a-deferred-portal-wholesale-base-medium) |
| HEAD `cd8859f5` | **Merge-ready after one small fix.** All named fixes hold. The new rule "a CID in the diff without an element is dead" is a regression against `main` and `7e5d17e2`. | [V-H1](#v-h1-a-cid-in-the-diff-that-has-no-element-is-reported-dead-head-regression) |

| ID | Branch | Finding | Severity | Against `main` |
| --- | --- | --- | --- | --- |
| V-H1a | HEAD | A component without a queryable element (inside a plain `<template>`, or with a root the HTML parser drops) is destroyed on the server. The next full render throws `missing component` | Medium to high | Regression. New in `cd8859f5` |
| V-H1b | HEAD | A component first rendered inside an ignored element of a retained stream row is destroyed right after it mounts, and again on every re-render of the row | Low to medium | Behavior change. `main` and `7e5d17e2` keep it and leak it |
| V-B1a | base | A portal created behind a lock shows an empty `data-phx-skip` shell for its LiveComponent after a second diff re-renders the template | Medium, narrow timing | Regression from `40b4d0dc`. `main` shows the content |
| V-B1b | base | A component removed from a deferred portal that stays is never reported | Low (server leak) | Regression from `40b4d0dc`. `main` reports it |

I verified a candidate fix for V-H1a and for V-B1a on scratch copies. Tracked tests pass with each (39 suites / 816 tests, 27 suites / 505 tests).

## Fixes on base `1d52e9c4`

| Fix | Result | Evidence |
| --- | --- | --- |
| F2: `completeStreams = false` in `teleport()` | **Correct.** | All 15 B1 variants (lock on `#L`, unrelated lock, no lock; text, insert, delete, text and insert, update) give the same rows and the same hook calls as `main`. A later insert still works. Portal removed and added again behind the lock gives the new rows |
| F3 / Codex #2b: rows kept across diffs of a disconnected template | **Correct for one level.** | B2 gives `[b, c]`. Seven more sequences behind the lock match HEAD: update a row, reset, empty reset, limit `-2`, two prepends, delete all, three diffs. Rows mount once on unlock. A portal nested in the deferred portal still loses its rows on the second diff (`main` is also wrong) |
| Codex #2a: `discardDeferredPortalContent` | **Correct for removal of the template.** | Four shapes (component in a stream row, direct child, nested portal, parent removed): `cids_will_destroy [1]`, `cids_destroyed [1]`, no hook callbacks. `40b4d0dc` sent nothing. Removal of content while the template stays is V-B1b |
| F4 / Codex #3: nested never-mounted mounts | **Correct.** | Component nested in a row, and nested two levels deeper with a child component, moved from a locked stream to a free stream in one diff or in two diffs: each hook mounts once, no report. Same as HEAD. `40b4d0dc` mounted none of them |
| Codex #4: nested LiveView teardown on direct portal removal | **Correct.** | Template removed, parent removed, portal nested in a portal, with and without a lock on the source: the child LiveView is destroyed. A child with the same ID added later (directly or in a portal) gets a new `View`. A child moved out of the portal in the same diff is kept, with the destination before or after the portal |
| Codex #4: `sweepUnusedPortals` when a `phx-remove` transition ends | **Correct without a lock and with an unrelated lock.** | Teleported content and its hook are removed when the fade ends. With a lock on the element that contains the fading host, the host itself stays on the page on `main` and base (see inherited items) |

Performance is unchanged against `40b4d0dc` (tables below).

### V-B1. A second diff replaces the content of a deferred portal wholesale (base, medium)

**Classification:** review requirement (deferred work must reach the page on unlock; a removed component must be released). Regression against `main`, introduced by the deferral in `40b4d0dc`. F3 fixed the same statement for stream rows only. Not on HEAD.

`onBeforeElUpdated` ends with `fromEl.content.replaceChildren(content)` for a portal template (`dom_patch.ts:627-642`). For a template that waits in a private lock clone, the old content is the only copy. Two things are lost.

**a. Unchanged components become empty shells.** Probe `b1_base_portal_test.ts`, B4. `#L` is locked.

1. A diff adds a `<.portal>` inside `#L`. Its wrapper contains LiveComponent 1 (`<p id="card" phx-hook>details</p>`).
2. A diff changes a text next to the portal in the same template. Component 1 is unchanged, so the new template content holds `<p data-phx-component="1" data-phx-skip>`.
3. The lock is released.

| | `main` | `40b4d0dc`, `1d52e9c4` | with the fix | HEAD |
| --- | --- | --- | --- | --- |
| Component after step 3 | `details`, hook mounted (after two extra mount and destroy pairs) | **empty `data-phx-skip` element, no hook** | `details`, mounted once | `details`, mounted once |

The shell stays until the server sends the component again. The same happens when the changed text is in a nested template next to the component.

**b. Removed components are not reported.** Probe `b3_base_content_test.ts`, B10. Step 2 instead empties the wrapper, or replaces component 1 with component 2. Base sends no `cids_will_destroy` for 1. `main` and HEAD send it. The server keeps component 1 until the LiveView ends.

**How likely.** As for F3: the lock must outlast two diffs, and the first one adds the portal. For (a) the portal must contain a LiveComponent.

**Suggested fix.** Treat the deferred content like the page: keep what the new content only references. A sketch for (a), after the row loop:

```ts
// An unchanged component or nested template arrives as an empty
// `data-phx-skip` placeholder. The deferred template holds the only copy.
DOM.all(content, `[${PHX_SKIP}]`, (shell) => {
  const cid = shell.getAttribute(PHX_COMPONENT);
  const magic = shell.getAttribute(PHX_MAGIC_ID);
  const selector = cid
    ? `[${PHX_VIEW_REF}="${view.id}"][${PHX_COMPONENT}="${cid}"]`
    : magic
      ? `[${PHX_MAGIC_ID}="${magic}"]`
      : null;
  const kept = selector && fromEl.content.querySelector(selector);
  if (kept && !kept.hasAttribute(PHX_SKIP)) shell.replaceWith(kept);
});
```

Verified: B4 shows `details` with one mount, 27 suites / 505 tests pass, `tsc` passes. The patch is `probes-claude-verify/base-fix.patch`. It does not cover (b). For (b), report the components that are in the old content and not in the new one. Do not report the whole old content: the second phase of the handshake (`findComponentOrClone`) cannot see into a template of a lock clone and would confirm a component that is still there. Morphing the deferred content in place would solve (a) and (b) together.

### Other base observations

None of these block a merge.

- **A component that leaves a deferred portal before the unlock shows an empty shell** (B6 "moved-out"). The card moves from the deferred portal to a free element in the next diff. Base renders `data-phx-skip` without a hook. `main` throws `missing component` in the same sequence. HEAD is correct.
- **Inherited from `main`, unchanged:**
  - A visible component that moves into a portal deferred behind a lock is confirmed destroyed (B5). `findComponentOrClone` does not look into template content.
  - A component-only edit of a component inside a deferred portal is lost (B4 "component-edit").
  - A `phx-remove` element inside a locked element stays on the page when the reply arrives during its fade. The transition runs on the element in the lock clone.
  - A mounted component that moves from plain content into a new stream row without a lock loses its content and child (B7m, no lock).

## Fixes on HEAD `cd8859f5`

| Fix | Result | Evidence |
| --- | --- | --- |
| Claude F1: copy-only child of a visible locked parent | **Correct.** | All 9 A1 variants: no report while the card is visible, `[1, 2]` together when it never returns, no `missing component`. A2 (child replaced or cleared while the parent waits): the replaced child is destroyed, the new one survives |
| Codex #5: component first rendered inside `phx-update="ignore"` | **Correct when a diff introduces the reference.** | 48 variants (single or parent and child; 0, 1, 2, 5 ticks; move out, remove the reference, `send_update` then move; with and without an unrelated lock): full render and one mount on return, `[1]` or `[1, 2]` destroyed on removal. A reference hidden at join or after a rejoin is not tracked (same as `main`, see below) |
| Codex #1: tag-compatible parking, `displacedParked` | **Correct.** | Six tag sequences for one DOM ID (`p > article > div`, `p > article > p`, five steps, same tag) under an unrelated lock: same hooks, reports and final CIDs as `main` without a lock. Card parked in a locked destination and replaced there (four sequences, unlock or remove then unlock): every obsolete CID destroyed, no detached hook. Plain keyed elements without components: same. A rejoin drops parked and displaced elements and their hooks |
| Codex #7: lazy `parkedIndex`, leaf fast paths | **Correct.** | 100 and 300 parked siblings, leaf or with three keyed children; new siblings only, parked siblings adopted alternating with new ones, a second update. `querySelector` calls on detached elements: 0 (was 10,000 to 360,000). `querySelectorAll`: 102 to 902, linear. jsdom time for 300 nested: 1,047 ms → 66 ms |
| Codex #4: `View.removeUnusedPortals` | **Correct.** | Same eight teardown variants as on base, with and without a lock, including the fade with a lock on the source. All ten E probes (nested portals, parked hosts) give the same result as `7e5d17e2`, now with one `cids_will_destroy [1, 2]` instead of two messages |
| Unified lifecycle: `findDeadCIDs`, `walkRenderedCIDs`, `withRemovalBatch`, `unmountedAlive`, one `destroyReports` map | **Correct for removed elements, locked and fading parents, edits while absent and rejoins. Wrong for CIDs that only the diff names: V-H1.** | See below |

### Lifecycle checks against `diff.ex`

Server model: `cids_will_destroy` marks (`diff.ex:340`), rendering a CID clears the mark and forces a full render (`diff.ex:871-885`), `cids_destroyed` deletes what is still marked (`diff.ex:357`).

| Case | Result on HEAD |
| --- | --- |
| Edit while absent (`send_update` replaces the child of a removed parent), mark before render and render before mark, never returns or returns, no lock, unrelated lock, lock on the source (12 variants) | Correct. Never returns: every CID deleted. Returns: `[1, 3]` alive, new child shown. The later report replaces the earlier one. Same end state as `7e5d17e2` |
| Fading parent (`phx-remove`) receives a new child by `send_update`, replies before or after the fade | Correct. The fading element is patched, so the child has an element. `[2, 1]` reported together when the fade ends. Same as `main` |
| Fading parent returns during the fade | `missing component`, same as `main` and `7e5d17e2`. Inherited, tracked in guarantees.md |
| Locked parent, then fade after unlock | Read in code: the child stays in `unmountedAlive` through the fade because the fading parent is still on the page, then both are reported in the batch of `afterTransitionsDiscarded` |
| Rejoin while `cids_will_destroy` or `cids_destroyed` is in flight, CIDs numbered again | Correct. The old reply sends nothing. A later removal of the new CID 1 is reported and confirmed once |
| Ignored regions | Correct for references that a diff introduces. See Codex #5 |
| `component_ownership_test.ts`, seeds 200000 to 203999 | Pass |
| `locks_test.ts`, seeds 90000 to 91499, one run per check | All six checks pass |
| Round 4 suite (133 probes), Round 5 suite (39), final suite (63) on `7e5d17e2` and `cd8859f5` | Same output except: F1 fixed, one `cids_will_destroy` message where there were two, and the wrapper-less portal case below |

### V-H1. A CID in the diff that has no element is reported dead (HEAD, regression)

**Classification:** public guarantee (a LiveComponent keeps its server state). Regression against `main` and `7e5d17e2`.

**Cause.** `update` passes every CID of the diff to `withRemovalBatch` as a candidate (`view.ts:1030`, `:1111`). Before, only CIDs of removed elements were candidates, plus CIDs that already had a report. `findDeadCIDs` then returns every candidate without an element when there is no copy, no skipped ignored content and no tracked CID (`view.ts:3266-3276`). The comment says that no such CID "can still be kept alive solely by a `Rendered` reference". That is false whenever the client cannot query the element.

**a. No queryable element.** Probes `h1_unplaced_test.ts` and `h1b_form_test.ts`.

```html
<div id="w">
  <template id="tpl"><.live_component module={Card} id="card" /></template>
  <span id="txt">t0</span>
</div>
```

1. The server sends the render with component 1. HEAD sends `cids_will_destroy [1]`, then `cids_destroyed [1]`. The server deletes the component.
2. Any diff that renders the view again (`#txt` changes) throws `Cannot continue render due to missing component: 1`.

| Placement of the component | `main`, `7e5d17e2` | `cd8859f5` | with the fix |
| --- | --- | --- | --- |
| Inside a plain `<template>` | no report | **destroyed, then throws** | no report |
| Root is a `<form>` inside another form (the parser drops the tag) | no report | **destroyed, then throws** | no report |
| Root is a `<tr>` outside a table | no report | **destroyed, then throws** | no report |
| Inside a `<div>` (control) | no report | no report | no report |
| Row of an `update_only` insert that is not on the page | `main` leaks, `7e5d17e2` destroys | destroyed | destroyed |

A component that joins hidden this way is hit by the first diff that carries its CID, for example a `send_update`.

**How likely.** A LiveComponent inside `<template x-if>` or `<template x-for>` (Alpine), inside a declarative shadow root, or with a `<form>` root inside another form. The last one is invalid HTML but common, and it renders on `main`.

The batch also runs in `finally` when the patch throws. A diff with a missing portal target and a new component then destroys that component (probe T8). `7e5d17e2` reported nothing after a throw.

**Suggested fix.** A CID that only the diff names may never have had an element. Decide it by `Rendered`, not by the fast path:

```ts
// in withRemovalBatch: remember which candidates come from the diff
this.pendingDiffCIDs ??= new Set();
for (const cid of extraCIDs) {
  this.pendingRemovalCIDs!.add(cid);
  this.pendingDiffCIDs.add(cid);
}

// in findDeadCIDs: no fast path for them
if (
  !hadClone &&
  !this.clone &&
  !this.skippedComponents &&
  !this.unmountedAlive.size &&
  !(fromDiff && unmounted.some((cid) => fromDiff.has(cid)))
) {
  return unmounted;
}
```

The full patch is `probes-claude-verify/head-fix.patch` (11 changed lines). Verified:

- All H1 variants match `main`. Evicted and `update_only` rows are still reported, because `Rendered` does not reference stream rows.
- 39 suites / 816 tests pass, `tsc` passes.
- `component_ownership_test.ts`, seeds 200000 to 201999, pass.
- My other 260 probe variants and the Round 4 suite give the same output as `cd8859f5`.
- No measurable cost (tables below). The slow path only runs for a diff that names a CID without an element.

**b. Hidden component in a retained stream row.** Probe `h7_stream_ignore_test.ts`. Codex reported this case independently; I reproduced it with my own probe.

1. A stream row `<article id="row"><div id="ig" phx-update="ignore"></div></article>` is on the page.
2. `stream_insert` renders the row again with a new component 1 inside `#ig`. The element is not added, because `#ig` is ignored.

| | `main`, `7e5d17e2` | `cd8859f5`, also with the fix above |
| --- | --- | --- |
| After step 2 | no report | `cids_will_destroy [1]`, `cids_destroyed [1]` |
| Row rendered again | same component | new component 2, destroyed again |
| Row deleted | component leaks | nothing left to release |

There is no crash, because the server renders a new component in full. The component loses its state on every render of the row. The fix above does not cover this: `Rendered` drops stream rows after each render, so reachability cannot see the reference. Two options:

- Accept it and document it. The component never has an element, and HEAD no longer leaks it when the row is deleted.
- Anchor hidden references in the DOM: when a patch skips an ignored element, remember the CIDs of its new content for that element, and count them as alive while the element is connected.

### Other HEAD observations

None of these block a merge.

**Behavior**

- **A hidden reference is only tracked from a diff.** A component that is inside an ignored element at join, or that was tracked before a rejoin, is not in `unmountedAlive`. Moving it out later shows an empty `data-phx-skip` shell (rejoin case) or the stale dead-render element without a hook (join case). Removing the reference sends no report. `main` and `7e5d17e2` behave the same (probes I2, I3).
- **A CID that changes in place is never reported.** Component 1 `<p id="card">` replaced by component 2 `<p id="card">` updates the same element. No element is removed, so CID 1 is never a candidate. `main` has the same leak (`p > p > p`: CIDs 1, 2, 3 alive). With a lock on the container, HEAD now also reaches it for `p > article > p`: the locked `<p>` is updated in place to CID 3 and CID 1 stays alive on the server (probe P1, `lock=from`). The new batch could close this: add the old CID as a candidate when `onBeforeElUpdated` sees a different `data-phx-component`.
- **A teleported root without a wrapper that moves into a stream row in the same diff is removed by the sweep.** It keeps `data-phx-teleported-src`, so `removeUnusedPortals` treats it as content of the removed portal. `7e5d17e2` kept the element (and remounted its hook). `main` removes it too. `<.portal>` always renders a wrapper, so only a hand-written `<template data-phx-portal>` with a component as its root is affected.
- **The copy stays until the reply when the locked element was inside removed portal content.** `patchFromClone` reads `hasLocks()` before the sweep removes the teleported content. `7e5d17e2` released the copy at once. No visible effect.

**Code clarity**

- `findDeadCIDs` also changes state: it calls `resetRender` and edits `unmountedAlive`. The name suggests a query. Consider `classifyCIDs` or split the bookkeeping from the decision.
- The fast path encodes an assumption about every way a component can lack an element. V-H1 shows that the list is not closed. Say in the comment which candidates may take the fast path (CIDs of elements that this patch removed) instead of which states exclude it.
- `withRemovalBatch` flushes in `finally`. After an exception the DOM is incomplete, and a report based on it is a guess. Skip the flush when `fn` throws.
- The two state fields that remain (`unmountedAlive`, `skippedComponents`) and the single `destroyReports` map are much easier to follow than the six fields in `7e5d17e2`. `view.ts` is 78 lines shorter.

## Performance

Chromium 156.0.8078.79, headless, macOS, 2026-12-21. Median of 5 to 9 runs in one page load. Same harness as the final review (esbuild bundle, `view.update` with a stubbed channel, no server). Another review used the machine at the same time, so the absolute values are higher than in the final review. Use the ratios. All values are milliseconds.

HEAD, streams and component removal:

| Scenario | `main` | `7e5d17e2` | `cd8859f5` | with V-H1 fix |
| --- | ---: | ---: | ---: | ---: |
| Insert 300 rows into 3,000 | 4.0 | 5.2 | 5.2 | |
| 50 single appends on 5,000 | 185 | 260 | 251 | |
| Insert 8,000 rows | 38.7 | 39.3 | 38.2 | |
| Delete 1,000 of 3,000 rows | 3.3 | 5.7 | 6.3 | |
| Insert 300 rows into 3,000, unrelated lock | 3.8 | 15.8 | 15.5 | |
| Insert 8,000 rows, unrelated lock | 38.1 | 93.1 | 83.6 | |
| Delete 1,000 of 3,000 rows, unrelated lock | 3.1 | 19.0 | 19.3 | |
| Delete 1,000 of 2,000 component rows | 20.3 | 2.9 | 2.4 | 2.4 |
| Same, unrelated lock | 19.7 | 6.6 | 6.7 | 6.5 |
| Same, hidden component | 19.6 | 2.9 | 2.8 | 2.8 |
| 500 parents each drop a child (component-only diff) | 24.2 | 18.2 | 18.2 | 18.0 |
| Same, unrelated lock | 23.5 | 23.2 | 23.5 | 23.2 |
| 20 parents each drop a child, 2,000 components on the page, unrelated lock | 1.6 | 5.4 | 4.7 | 4.7 |

HEAD, cost of the batch on updates that remove nothing. The page has 2,000 components. "Hidden reference" means one component inside an ignored element, so `unmountedAlive` is not empty:

| Scenario (20 updates) | `main` | `7e5d17e2` | `cd8859f5` | with V-H1 fix |
| --- | ---: | ---: | ---: | ---: |
| Text ticks | 145 | 167 | 170 | 174 |
| Single component edits | 1.3 | 1.3 | 1.3 | 1.5 |
| Text ticks, unrelated lock | 146 | 262 | 259 | 256 |
| Single component edits, unrelated lock | 1.2 | 5.4 | 5.4 | 5.2 |
| Text ticks, hidden reference | 148 | 181 | 198 | 195 |
| Single component edits, hidden reference | 1.2 | 1.3 | **14.5** | 14.8 |
| Single component edits, hidden reference, unrelated lock | 1.2 | 5.2 | **27.1** | 29.3 |
| Text ticks, 10,000 more keyed rows, hidden reference | 1,301 | 1,388 | 1,355 | 1,370 |

- **No change without a hidden reference.** `cd8859f5` equals `7e5d17e2` within noise in every stream and component scenario.
- **New fixed cost while a CID is in `unmountedAlive`:** about 0.65 ms per update at 2,000 components (one document scan for placements and one walk of `Rendered`). It is visible on cheap updates (0.07 ms → 0.73 ms per component edit) and lost in the noise of a full render. It scales with page size, not with the diff. It ends when the reference is mounted or removed.
- **Codex #7 is fixed** (counts above). The scans no longer grow with parked × new elements.

Base:

| Scenario | `main` | `40b4d0dc` | `1d52e9c4` |
| --- | ---: | ---: | ---: |
| Insert 300 rows into 3,000 | 3.6 | 5.2 | 4.9 |
| 50 single appends on 5,000 | 191 | 248 | 242 |
| Insert 8,000 rows | 37.1 | 43.9 | 41.9 |
| Delete 1,000 of 3,000 rows | 3.4 | 5.6 | 5.5 |
| Insert 8,000 rows, 200 locked elements | 37.0 | 42.7 | 41.7 |
| Insert 300 rows into 3,000, 200 locked elements | 4.5 | 6.1 | 6.0 |
| Remove a 200-row table (keyed depth 13), unrelated lock | 0.9 | 1.0 | 1.2 |
| Delete 1,000 of 2,000 component rows | 19.3 | 19.6 | 19.6 |

`1d52e9c4` equals `40b4d0dc` within noise. `discardDeferredPortalContent` runs one `querySelectorAll` per discarded element that has children. I measured no cost.

**Size** (esbuild 0.20.2, `--minify`, `gzip -9`, `phoenix` external, 2026-12-21):

| `main` | `40b4d0dc` | `1d52e9c4` | `7e5d17e2` | `cd8859f5` |
| ---: | ---: | ---: | ---: | ---: |
| 38,993 B | 41,602 B | 41,823 B | 47,470 B | 47,144 B |

## What I checked

All results are from 2026-12-21. Unless marked otherwise they are jsdom results with synthetic diffs passed to `view.update`.

| Check | Result |
| --- | --- |
| Tracked tests on a `git archive` snapshot of `1d52e9c4` | 27 suites, 505 tests pass |
| Tracked tests on a snapshot of `cd8859f5` | 39 suites, 816 tests pass |
| Tracked tests with the V-B1a fix, with the V-H1 fix | 27 / 505 pass, 39 / 816 pass |
| `tsc --noEmit` on both snapshots and both fixed copies | no errors |
| `git diff --check` for `40b4d0dc..1d52e9c4` and `7e5d17e2..cd8859f5` | clean |
| `component_ownership_test.ts`, seeds 200000 to 203999 (HEAD), 200000 to 201999 (HEAD with fix) | pass |
| `locks_test.ts`, seeds 90000 to 91499, six checks | pass on HEAD |
| Round 4, Round 5 and final probe suites, `7e5d17e2` against `cd8859f5` | differences listed above only |

| Probe file | Area | Variants | Result |
| --- | --- | ---: | --- |
| `h1_unplaced_test.ts`, `h1b_form_test.ts` | Diff CIDs without an element | 6 | V-H1a |
| `h2_ignore_test.ts` | Codex #5 and hidden references at join and rejoin | 54 | Fixed for diff-introduced references. Join and rejoin as on `main` |
| `h3_parking_test.ts` | Codex #1: same-ID replacements, parked and displaced elements | 28 | Fixed. In-place CID change inherited |
| `h4_timing_test.ts` | Fading parent, throwing patch, edit while absent in both wire orders | 20 | Correct. Report after a throw is new. One variant throws again at unlock because the portal target is still missing |
| `h5_perf_test.ts` | Codex #7 query counts, batch cost | 16 | Fixed |
| `h6_rejoin_test.ts` | Rejoin during the handshake, with parked elements | 5 | Correct |
| `h7_stream_ignore_test.ts` | Hidden component in a retained stream row | 2 | V-H1b |
| `final_a` to `final_e` (from the final review) | F1 to F4, ignore, portals | 63 | F1 to F4 fixed |
| `b1_base_portal_test.ts` | F3 sequences, deferred portal content, Codex #2a, Codex #4 | 52 | Fixed. V-B1a |
| `b2_base_stream_test.ts` | F4 shapes, portal removed and added behind a lock | 12 | Fixed |
| `b3_base_content_test.ts` | Content of a deferred portal removed or replaced | 4 | V-B1b |

I also read these parts for the cases named and found no problem: nesting and re-entrancy of `withRemovalBatch` (the batch is per view; inner calls from `patchFromClone`, `runPendingRemoves` and `afterTransitionsDiscarded` join the outer one when they run synchronously); `hadClone` for the unlock that releases the copy; numeric values in `Rendered` that `walkRenderedCIDs` could misread (`s`, `r`, `p`, `kc`, `stream` and `c` are skipped; a false hit would only delay a report); supersession by symbol in both reply handlers; `clearDestroyReports` on join, close and destroy; invalidation of `parkedIndex` on `setParked`, `deleteParked` and `startUpdate`, and the `isConnected` guard for entries whose element was adopted; `takeDisplacedParked` in `dropPendingRefs`.

## Scope and limits

- Every reproduction is a synthetic client diff. I ran no Phoenix server and no Playwright suite. The server behavior is the model from `diff.ex` described above.
- V-H1a in a browser: jsdom follows the HTML parser rules for `<template>` and nested forms. I did not confirm the `<noscript>` variant in a browser, so it is not in the table.
- Benchmarks ran in Chromium only, on a machine that was in use.
- Transitions are simulated by holding the `transitionRemoves` callback.
- The suggested fixes are verified against the tracked tests and my probes only. The V-B1 sketch covers (a), not (b).
- I changed no tracked file and no branch, and used no subagents.

## Files

Everything is in `.workspace/lock-issues/probes-claude-verify/` (not tracked).

| File | Content |
| --- | --- |
| `tests/*_test.ts`, `tests/common.ts`, `tests/lib.ts` | Probes and the server model |
| `tests-r4/`, `tests-r5/` | Earlier suites, with the access to the removed `destroyingCIDs` field patched |
| `head-fix.patch`, `src-headfix/` | V-H1 fix against `cd8859f5` (`view.ts`) |
| `base-fix.patch`, `src-basefix/` | V-B1a fix against `1d52e9c4` (`dom_patch.ts`) |
| `src-base/`, `src-head/`, `src-prevhead/` | Snapshots of `1d52e9c4`, `cd8859f5`, `7e5d17e2`. `40b4d0dc` and `128963a8` are in `probes-claude-final/` |
| `bench/entry.ts`, `bench/run.mjs`, `bench/*.json`, `bench/*.table` | Chromium benchmark harness and raw results |
| `*.log`, `*.sorted` | Probe, fuzzer and test output |

```
V=.workspace/lock-issues/probes-claude-verify
npx jest --config $V/jest.head.json            # cd8859f5
npx jest --config $V/jest.prevhead.json        # 7e5d17e2
npx jest --config $V/jest.base.json            # 1d52e9c4
npx jest --config $V/jest.prevbase.json        # 40b4d0dc
npx jest --config $V/jest.main.json            # 128963a8
npx jest --config $V/jest.headfix.json         # HEAD with the V-H1 fix
npx jest --config $V/jest.basefix.json         # base with the V-B1a fix
npx jest --config $V/jest.headfix-tracked.json # tracked tests on the fixed HEAD copy
npx jest --config $V/jest.basefix-tracked.json # tracked tests on the fixed base copy
```

## Suggested order of work

1. HEAD: apply the V-H1 fix with tests for a component inside a plain `<template>` and for a `<form>` root inside a form. Decide V-H1b (accept and document, or anchor hidden references in the DOM).
2. Base: extend the deferred-template update to keep `data-phx-skip` content (V-B1a) and to report dropped components (V-B1b). Add both sequences as tests. HEAD already passes them.
3. Optional on HEAD: skip the batch flush after an exception, and add the old CID as a candidate when an element changes its `data-phx-component` in place.
4. guarantees.md: add that a component without an element that the server still renders must not be reported (V-H1), and that non-stream content of a portal created behind a lock survives further diffs (V-B1).
