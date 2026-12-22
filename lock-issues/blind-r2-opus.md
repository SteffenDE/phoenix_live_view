# Blind review R2 (Opus): sd-view-clone-links-streams

- Reviewed: `git diff main...196b6d25 -- assets/js/`, 2026-12-22. `.workspace/` notes were not read.
- Verdict: **1 blocker**, a regression from `main`.
- Probes: `.workspace/lock-issues/blind-r2-opus-probes/`

## Blockers

### B1. A join patch overwrites locked elements and loses user input

**Where:** `view.ts` `applyJoinPatch` creates a plain `new DOMPatch(this, this.el, html, streams, null)`.
`DOMPatch.onBeforeElUpdated` (`dom_patch.ts:600`) has no lock check.
On this branch only `View.update` creates a `ViewClone` when `hasLocks()` is true, and only `ClonePatch` skips
locked elements. The join path uses neither. On `main`, `onBeforeElUpdated` called `maybeCloneLockedElement` for
every patch, including join patches.

**When it happens:** the channel is joined and accepts events, but the join patch is still waiting. There are two
such windows, each about one round trip or longer:

1. First join of a LiveView with a nested LiveView. The patch waits in `pendingJoinOps` until the children join.
2. Rejoin with form recovery. The patch waits for the recovery events in `maybeRecoverForms`.

**Trace:**

1. The user types in field `a`. `phx-change` pushes the event and locks the form.
2. The user moves to field `b`, so `a` no longer has the focused-input protection.
3. The join patch runs before the ack. It resets `a`, although the form still has `data-phx-ref-lock`.
4. The user types in `b`. The client serializes the form with the reset value, so the server also loses `a`.

**Reproduction:** `join_lock_probe_test.ts`, using `onJoin` and `pushInput` with a stubbed channel.

| Case | Observation | `main` | branch |
|---|---|---|---|
| First join | `a` after the join patch, before the ack | `typed-a` | empty |
| First join | next change event | `a=typed-a&b=typed-b` | `a=&b=typed-b` |
| Rejoin with recovery | `a` after the join patch, before the ack | `typed-a` | empty |
| Rejoin with recovery | next change event | `a=typed-a&b=typed-b` | `a=&b=typed-b` |

(`_unused_` parameters are omitted from the table.)

The missing check is not specific to forms. Any locked element is patched before its ack.

**Suggested fix:** when `hasLocks()` is true in `applyJoinPatch`, apply the join HTML to a `ViewClone` and patch the
page with `patchFromClone`, as `update` does. Add a regression test for both windows. The fix is not implemented or tested.

## Non-blockers

### N1. A component with `phx-remove` can become an empty shell when it and its parent cross a portal boundary

Component `b` has `phx-remove` and is inside component `parent`. One diff moves both into a portal, or both out of it,
as siblings. `b` then renders as an empty `<div id="b">`. No lock is needed.

Cause, from reading the code: morphing the moved parent calls `maybePendingRemove(b)` before `places.detach(b)`, so
the old `b` stays inside the parent. `ComponentPlaces.take` then returns `null` because `target.contains(existing)`,
and the skipped placeholder is inserted.

`main` fails the same two sessions: one with the same empty shell, the other by reporting `b` as destroyed too early.
Without `phx-remove`, the branch passes both and `main` fails both. This is a remaining gap, not a regression.

### N2. A rejoin that moves a component into `phx-update="ignore"` leaves it empty when it moves out

During the join, `noteIgnoredContent` calls `hasComponent(cid)` while the old element is still on the page, so it does
not reset the render. The next diff that moves the component out renders a skipped, empty element. Same on `main`.

### N3. A rejoin does not clear stale stream items inside a portal

The join cleanup only searches `this.container`, which excludes teleported content. Same on `main`.

### N4. Diffs that arrive during a lock cost more on large pages

Chromium, 80,000 elements, medians, two runs per version, 2026-12-22. "Locked" covers lock, diff and ack.

| Operation | `main` | branch |
|---|---|---|
| Initial 10,000 rows (single sample) | 58-61 ms | 84-86 ms |
| Append 1 row | 16-17 ms | 21-22 ms |
| Append 1,000 rows | 26-27 ms | 33-34 ms |
| Locked, append 1 row | 22 ms | 117-118 ms |
| Locked, change one text | 24 ms | 105-123 ms |

The extra cost comes with copying the whole view. The benchmark creates a new copy in every cycle. While locks
overlap, the copy is reused. I do not consider this a blocker, but it is worth a changelog note.

### N5. Non-stream children without an ID now stay in a stream container

If the update has no other non-stream element, `onBeforeElChildrenUpdated` skips the children. A conditional empty row
without an ID, or changed text directly in the container, stays as it was. `main` removed the row. The stream docs
already require an ID and say that non-stream items are not removed.

## Validation

- Jest on the branch: 894 of 894 tests pass. `tsc --noEmit` and ESLint on `assets/js` print no errors.
- Existing lock fuzzer, about 4,600 new sessions with 14 to 34 steps: one mismatch, seed 600528 ("page with locks").
  A component that is itself still locked shows its old text until the ack. The page is correct after the ack, so I
  treat this as a limit of the test model.
- New fuzzer (`ext_fuzz_test.ts`), about 19,000 sessions over three harness versions. It adds hooks, a portal, a nested
  LiveView, components in and between stream rows, `phx-remove`, and in later versions rejoins, stream limits, tag
  changes and ignored regions. It checks the page, duplicate IDs, hook lifecycle, child views, and early or missing CID
  reports. After fixing harness errors, the only failures were N1, N2 and N3.
- `diff_probe_test.ts` ran ten stream, hook, focus and lock scenarios on both versions. The final DOM differs only as
  described in N5. After a stream reset, `updated` hooks also run in a different order.

**Not covered:** Playwright e2e tests, Firefox and Safari, sticky LiveViews, uploads, and live navigation during a lock.
The new fuzzer does not compare pages while something is locked or fading, and its rejoins do not destroy child views first.

## Running the probes

Copy the `*_test.ts` files and `ext_server.ts` to `assets/test/` in a separate checkout, then run for example
`npx jest join_lock_probe`. `ext_fuzz_test.ts` reads `FUZZ_SEED`, `FUZZ_LEN`, `FUZZ_MS`, `FUZZ_REMOVE`, `FUZZ_NOLOCK`
and `FUZZ_STEPS`. `bench.mjs` needs `main.bundle.js` and `head.bundle.js` in the directory passed as its argument.
