# Blind review R5 (Fable): `sd-view-clone-links-streams` at c53319a2

Date: 2026-12-22. Scope: `git diff main...HEAD -- assets/js/`. I did not read anything
in `.workspace/`, did not edit tracked files, and did not spawn subagents.

## Verdict

One confirmed regression against `main` that I recommend fixing before release (B1).
Everything else I found is a behavior change or a note, not a blocker.

The lock, clone, component, and stream paths held up under about 8,100 random lock
sequences with no divergence from the unlocked result.

## Confirmed release blocker

### B1. Stream delete and reset no longer reach a row that client code moved out of its container

`main` removes stream rows by document-wide lookup. The branch only looks at the direct
children of the container that owns the stream marker.

- `main`, `dom_patch.ts:501-510`: reset removes `DOM.all(document, '[data-phx-stream="ref"]')`,
  delete removes `document.getElementById(id)`.
- Branch, `dom_patch.ts:1038-1061`: `applyStream` builds `liveMap` from
  `liveContainer` children only. `simulateStream` (`stream.ts:243-288`) then applies
  resets and deletes to that list. A row that is elsewhere in the document is never found.

Client code moving stream rows is the documented drag-and-drop pattern (Sortable with a
shared `group`). When the server answers a drop with `stream_delete` or a reset and does
not re-insert the row into the container where the client dropped it, the row stays in
the DOM permanently and its hook is never destroyed.

Reproduction: `moved_row_delete_probe.ts`. A row `x` is moved by JS from `#s1` into
another element, then the server sends the diff.

| Server diff | `main` | Branch |
| --- | --- | --- |
| `stream_delete(x)` | `x` removed, `destroyed x` | `x` stays, no hook callback |
| stream reset | `x` and `y` removed, both destroyed | only `y` removed, `x` stays |
| delete + re-insert `x` | `x` back in `#s1`, updated | same as `main` |
| insert `x` (update) | `x` updated where the client put it | `x` moved back into `#s1` |

The same applies when the drop target is a second stream container: `x` stays there
with the old `data-phx-stream` ref, and a later reset of either stream does not remove it
(the reset of the target stream is scoped to its own ref, the reset of the source stream
to its own container).

Scope: only apps where client code moves stream rows between containers. The usual
flow, where the server deletes from the source stream and inserts into the target
stream at the drop position, ends in the same DOM as on `main`.

Suggested fix: for delete IDs and reset refs that `applyStream` does not find in the
container, fall back to a view-scoped document lookup that requires the row to carry
`data-phx-stream` with the stream ref, and remove it through the same path as other
deleted rows. This keeps the per-container scoping for shared-ID cases.

## Non-blockers

### N1. `at` is ignored for a row the client already moved into the target container

`targeted_probe.ts`, case `dndAtZero`. The client moves `x` from `#s1` to index 2 of
`#s2`. The server sends `stream_delete(:a, x)` and `stream_insert(:b, x, at: 0)`.

- `main`: `x` is at index 0 (new element, old one destroyed).
- Branch: `x` stays at index 2 and is updated in place (same element, `updated` hook).

The delete goes to `#s1`, where the row no longer is, so the insert into `#s2` sees an
existing row and does not reposition it. The result only differs from `main` when the
server position differs from the drop position. It has the same root cause as B1. Treating
an existing row whose `data-phx-stream` ref differs from the inserting stream as a
repositioned row would restore the `main` result.

### N2. `update_only` no longer keeps rows in two cases

`targeted_probe.ts`, case `updateOnlyJoin`, and the differential fuzzer.

- Join: a dead-rendered row that the join re-sends with `update_only: true` is kept and
  updated on `main`. The branch removes it, because dead-rendered rows are detached
  before the stream simulation runs.
- A stream container that is added in the same diff as its rows: `main` inserts
  `update_only` rows (morphdom adds the whole subtree), the branch skips them.

The branch is the more consistent reading of `update_only`. It is still a visible
change for an app that calls `stream_insert(..., update_only: true)` during mount.

### N3. Hook `mounted` order for new stream rows changed

For rows added in one diff, `main` calls `mounted` in rendered order and the branch
calls it in a different order when `at: 0` or mixed positions are used (seen in most
fuzz seeds). Only relevant to hooks that depend on sibling mount order.

### N4. Limits with re-inserted rows follow sequential semantics

With a `limit` and rows that are already in the container, `main` and the branch can
end with different members (fuzz seeds 3 and 19 of the `consistent` variant). In every
case I inspected the branch result equals applying the inserts one after another, and
`main` updated a row that a limit had already detached, without calling `destroyed`
on its hook. I count these as `main` bugs that the branch fixes.

### N5. Per-update cost on large streams

Measured in headless Chromium (system Chromium.app, 2026-12-22, one run each, one
`<li>` per row, no hooks). Times in ms.

| Scenario | N=2,000 main | N=2,000 branch | N=20,000 main | N=20,000 branch |
| --- | --- | --- | --- | --- |
| Initial insert of N rows | 16.3 | 20.6 | 118.5 | 135.4 |
| 50 single-row updates | 26.6 | 34.8 | 248.6 | 352.3 |
| 50 single-row appends | 25.3 | 32.2 | 240.3 | 342.5 |
| 50 single-row prepends | 25.3 | 32.3 | 241.7 | 338.1 |
| 50 single-row deletes | 39.0 | 35.7 | 375.0 | 343.0 |
| 50 unrelated text updates | 37.0 | 13.3 | 365.5 | 124.4 |
| Append N/10 rows in one diff | 2.0 | 2.3 | 23.9 | 25.4 |
| Reset to empty | 3.3 | 3.0 | 31.9 | 27.1 |

Single-row stream operations are about 30-40% slower because `applyStream` and
`simulateStream` walk every row of the container. Updates that do not touch the stream
are about 3x faster. No quadratic behavior. Not a blocker.

Do not use jsdom for this: the same scenario takes 37 s for the 20,000-row initial
insert under jsdom (0.37 s on `main`), which comes from jsdom list operations and does
not reproduce in Chromium.

## What I ran

All probes are in `.workspace/lock-issues/blind-r5-fable-probes/`. They run with
`npx jest --config .workspace/lock-issues/blind-r5-fable-probes/jest.config.mjs <name>`
from the repository root. `LV_TREE=<dir>` points the module mapper at another source
tree; I used a `git archive main` extract for the `main` runs. `OUT=<file>` is required.

- Existing Jest suite at HEAD: 40 suites, 931 tests, all passing.
- `lock_inv_probe.ts`: applies a random diff sequence once without locks and once with
  random locks and acks, then compares final DOM, duplicate IDs, hook mount/destroy
  balance, a leftover `view.clone`, and whether every CID that left the DOM was
  reported. Features: keyed blocks with hooks, one or two streams with a shared ID
  pool (rows move by delete + insert), LiveComponents moving between blocks and stream
  rows, component-only diffs, limits and positive `at`.

  | Features | Seeds | Mismatches |
  | --- | --- | --- |
  | blocks | 300 | 0 |
  | blocks, stream | 400 | 0 |
  | blocks, stream, comps | 2,300 | 0 |
  | blocks, stream, limits | 600 | 0 |
  | blocks, stream, comps, two streams | 3,000 | 0 |
  | blocks, stream, limits, two streams | 1,500 | 0 |

  An earlier version of the generator produced 3 mismatches in 1,500 seeds. They came
  from an invalid server model (a component rendered in a new place while a stale
  stream row still contained it) and disappeared once the generator was fixed.
- `stream_diff_probe.ts` with `cmp.py`: differential fuzz of stream operations without
  locks, `main` against the branch. 125 seeds compared (29 mixed, 58 without limits,
  38 with one `at`/`limit` per stream call). All differences are N2, N3, or N4.
  Coverage is small because `main` hangs: a positive `at` insert into an empty stream
  container never returns on `main` (first diff of seed 2, `plain` variant). The branch
  handles it.
- `targeted_probe.ts`, `moved_row_delete_probe.ts`: the hand-written cases behind B1,
  N1, and N2, run on both trees.
- `perf_probe.ts` (jsdom) and `browser_perf_entry.ts` + `browser_perf_run.mjs`
  (esbuild bundle per tree, run in Chromium): N5.

## Not covered

- `phx-remove` transitions, portals, nested and sticky LiveViews, forms and focus,
  uploads, and navigation were reviewed by reading only. My fuzzers do not exercise them.
- No e2e (Playwright) run. `priv/static` bundles were not rebuilt, as stated.
- B1 and N1 were probed on the direct patch path only, not with a lock held.
