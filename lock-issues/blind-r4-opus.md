# Blind review R4 (Opus): sd-view-clone-links-streams at baa40b42

Date: 2026-12-22. Scope: `git diff main...HEAD -- assets/js/`. No existing file in `.workspace/` was read.

**Verdict: one confirmed release blocker (B1). It is a regression from main.**

## Confirmed release blockers

### B1. Content next to a fading `phx-remove` element is permanently lost

Location: `assets/js/phoenix_live_view/dom_patch.ts:587-592` (`getNodeKey`).

`getNodeKey` returns `null` for an element that is fading. Morphdom treats a node without a key
as compatible with any unkeyed node that has the same tag. If a diff is applied during the fade:

1. Morphdom morphs the fading `<div id="toast">` into its unkeyed sibling `<div>`.
2. It removes the original sibling as a leftover.
3. When the fade ends, `runPendingRemoves` removes the reused element, which now holds the
   sibling's content.

The content stays missing until the server renders that part of the page again.

On main, the fading element keeps its ID as key, so it never matches an unkeyed node.

**How a diff reaches a fading element.** `requestDOMUpdate` queues diffs during a transition. The
removal callback joins the end of the same queue. Diffs that are already waiting run before it.
Three quick diffs are enough:

1. Diff 1 removes toast A and starts its transition.
2. Diff 2 removes toast B. It waits for the transition of A.
3. Diff 3 updates the text of a sibling. It also waits.

When the transition of A ends, diff 2 starts the fade of B. Diff 3 then runs before the removal of B.

**Conditions:** the fading element has an ID or a magic ID, and an unkeyed element with the same tag
is in the same parent. No lock, stream or component is needed.

**Evidence**

| Check | Branch | main |
| --- | --- | --- |
| `r4.spec.js` with a real LiveView (`r4_live.ex`), Chromium and Firefox | fails, `<main>` is empty | passes, `count: 1` |
| `fading_probe.ts` (jsdom), two sibling cases | fail | pass |

`fuzz_probe.ts` also finds it without a hand-written scenario.

**Candidate fix** (`candidate-fix.patch`): return a key that cannot match an incoming node, for
example `"\0fading-" + (node.id || magicId)`, instead of `null`. With it, in a scratch copy:

- `fading_probe.ts` passes.
- All 918 existing unit tests pass.
- About 31,500 fuzz sessions pass.

The e2e suite was not run with the fix. Add a regression test with an unkeyed sibling.

## Non-blockers

### N1. Patches are slower than on main

jsdom medians from one run (3 to 7 iterations). Use them for relative cost only; no browser was measured.

| Case | Branch | main |
| --- | --- | --- |
| Lock, small diff, ack on a page with 5,000 rows | 128 ms | 11 ms |
| Full patch, 3,000 rows, 15 levels deep | 275 ms | 150 ms |
| Append 3,000 stream rows | 486 ms | 189 ms |
| Append one row to a stream with about 9,000 rows | 52 ms | 16 ms |
| Reset a stream to 2,000 rows | 328 ms | 148 ms |
| 1,500 components, all change | 2,926 ms | 2,083 ms |
| Unlock after 90 deferred appends | 17 ms | 53 ms |

- **Locks:** the first diff during a lock copies the whole view. Main copies only the locked element.
  This affects typing on large pages when replies overlap. Measure it in a browser before release.
- **Full patches:** `isFading` walks all ancestors for each `getNodeKey` call, which is a likely
  part of the extra cost on deep pages. This was not profiled.

### N2. Behavior changes compared with main

These look intentional and correct. They may need a changelog entry.

- **`update_only`:** items in the first render of a container are no longer inserted. Main inserts them.
- **Stream limits:** a sequence of inserts with limits now follows the server order. Main keeps rows
  that should be evicted, or drops inserted ones.
- **`onBeforeElUpdated`:** it runs less often while something is locked, because only visited elements
  are replayed.
- **Locked `prepend` and streams with an empty-state row:** the order after unlock now matches the
  order without a lock. On main it differs.

### N3. Bugs on main that the branch fixes

- Main loops forever for some inserts with a positive `:at`.
- Main fails 23 of 800 fuzz sessions with locks, components and child LiveViews: duplicate IDs, lost
  updates, missing hooks, and "unable to find root element for view".
- Main fails 19 of 600 change-tracking sessions with lost component updates.

## Validation

- Unit tests: 918 of 918 pass. `tsc` reports no errors.
- e2e, Chromium and Firefox, with bundles built in a throwaway container: 498 passed, 2 skipped,
  2 failed. Both failures are the B1 reproduction. WebKit was not run.
- Fuzzing with B1 masked by the candidate fix: about 31,500 sessions, no failures. They combine locks,
  acks with and without diffs, `phx-remove`, queued diffs, nested and retargeted portals, child
  LiveViews with delayed joins, streams with components, hooks and rejoins. Each session checks the
  final DOM, duplicate IDs, hook lifecycle, child view liveness and reported CIDs.
- Fuzzing the unpatched branch with the same model: 2 of 4,506 sessions fail. The one that was
  minimized is B1.
- Change tracking (magic IDs, keyed moves, components, locks, CID destruction): 8,000 sessions on the
  unpatched branch, no failures.
- Hook, callback, input, `ignore`, append/prepend and sticky JS operation logs compared with main,
  with and without locks. The only differences are listed in N2.

**Not fuzzed:** sticky LiveViews, live navigation, uploads, nested streams, and components that move in
or out of `phx-update="ignore"`. They were covered only by reading the code and by the existing tests.

## Running the probes

The probes are in `blind-r4-opus-probes/`. `jest.config.mjs` expects them in the session scratchpad
(constant `S`), next to extracted copies of main and the fixed sources. `LV=main` or `LV=fixed` selects
the sources. Adjust the paths before running them elsewhere.
