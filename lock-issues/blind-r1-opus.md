# Independent review: sd-view-clone-links-streams (47b147d6) vs main (128963a8)

Date: 2026-12-22. Scope: `git diff main...47b147d6 -- assets/js/`.

## Verdict

**No blockers found.** I found no regression against main that affects a realistic page.
One branch-only bug remains (N1). It needs a rare sequence, and main fails more variants of it.

Independence: I did not open existing files in `.workspace/` or saved notes about this branch.
A shell-history search for the Jest command returned truncated fragments of an earlier verdict
("keep the design", "not finished yet"). I did not follow them up or use them.

## Blockers

None.

## Non-blockers

### N1. A component that returns from an ignored container during a lock can go stale (branch bug, low)

All of these must happen before the lock is acknowledged:

1. Component C is on the page inside a locked element.
2. A diff moves C into a `phx-update="ignore"` container. The copy no longer contains C.
3. Another full (non-component) diff renders. This render consumes `component.reset`, and its HTML for C is ignored.
4. A diff moves C out of the ignored container to a normal place.

C is then rendered into the copy as an empty `data-phx-skip` shell. Two effects follow:

- A content update sent while C was ignored is lost. The page keeps the old text.
- If the server removes C before the ack, C stays on the page. `onBeforeNodeDiscarded` returns `false`
  for the shell because of `skipCIDSibling(el)` (`dom_patch.ts`).

Cause: `classifyDeadCIDs` (`view.ts`) renews `resetRender` only for CIDs with no placement. C still has a
placement on the locked page, so it counts as present, although the copy cannot reuse it.

Possible fix: while a copy exists, renew the reset for each referenced CID that is missing from the copy,
even if the page still shows it.

Repro: `ignored_shell_test.ts`. The branch fails 2 of 24 cases. Main fails 8 of 24, including cases
without any lock, but it passes one of the two that the branch fails (`remove`, lock on the old place).

### N2. Component-only diff loses a nested component update (also on main, medium)

Structure: component B > component L (unchanged) > function component with a root tag (unchanged) > component C.
If B and C change in the same component-only diff, C's update never reaches the page. No lock is needed.

Cause: `componentToString` (`rendered.js`) calls `recursiveCIDToString` with `onlyCids = null`. The new
`changed` flag therefore stays false for C, and the function component root gets `data-phx-skip`.
`findExistingParentCIDs` drops C from the patch list because it is inside B.

The branch fixes the same problem for full renders with `changedCIDCount`. Passing the diff's CIDs into
`componentToString` for change detection would extend that fix. Main and branch fail identically.

Repro: `skip_nested_test.ts`, all `mid=true` cases.

### N3. An element re-added while its `phx-remove` transition runs disappears (also on main, medium)

morphdom matches the fading element by ID and reuses it. The transition end then removes it. For a
component, the client also reports the CID as destroyed while the server still renders it.
Stream rows and `ComponentPlaces` skip fading elements, but the general morphdom path (`getNodeKey`) does not.

Repro: `fading_test.ts`. Main and branch give identical results in all 8 cases.

### N4. A nested LiveView moved between a portal and the page can lose its View (also on main, low)

The element stays on the page without a View. I have fuzz seeds but no reduced case. The simple moves in
`portal_child_test.ts` work on both revisions. Example seeds with `OFF=fade`: 1630, 4554, 6331, 11878.
All 13 seeds of this kind also fail on main.

### N5. Creating the copy has a cost on large pages (informational)

The first diff during a lock copies the whole view, not only the locked subtree. See the benchmark below:
about 15 ms for 5,000 rows, once per lock period that receives a diff. An ack that carries its own diff does not create a copy if
nothing else is locked.

## Validation

### Existing suite

- Jest on the branch: 879 of 879 tests pass (40 suites).
- `tsc` passes for the sources and the tests.

### New fuzzer (`fuzz_test.ts`)

It models a server that handles messages in order and asynchronously. It covers component moves, streams,
portals, `phx-remove`, nested LiveViews, `phx-update="ignore"`, hooks, random locks, and the
`cids_will_destroy` / `cids_destroyed` exchange. It checks the final DOM, duplicate IDs, hook lifecycles,
child views, CID leaks, premature destruction, and leftover copies.

| Run (`OFF=fade`) | Failing seeds |
| --- | --- |
| Branch, jsdom | 18 of 17,500 |
| Branch, Chromium with native `moveBefore` | 0 of 2,400 |
| Main, jsdom | at least 268 of 800 |

`OFF=fade` finishes transitions between client steps to avoid N3. The 18 branch failures are 13 cases of N4,
4 of N1, and 1 of N2. The branch had no exceptions, CID leaks, premature destruction, duplicate IDs, or
duplicate/leftover hooks in these runs.

### Stream order and limits (`limits_test.ts`)

The branch matches a sequential model in all 8,000 steps. Main diverges in 88 of the 400 sequences that
insert several items per diff.

### Targeted comparison (`misc_test.ts`, `misc2_test.ts`)

These cover rejoin with locks, append/prepend, focused and dirty form fields, ignored attributes, sticky
operations, DOM callbacks, runtime hooks, sticky views, `phx-trigger-action`, SVG/table/select streams, keyed
reorder, and view destruction. The branch matches main, or is better in these cases:

- `prepend` inside a lock keeps the right order.
- A locked stream no longer loses rows before the ack.
- A nested LiveView whose host moves into a locked element keeps its updates.

### Performance

Headless Chromium, 5,000 stream rows plus 300 components, median of 3 runs, milliseconds. One machine, so
treat small differences as noise.

| Operation | Main | Branch |
| --- | --- | --- |
| Initial render | 47 | 51 |
| 20 single appends | 82 | 112 |
| 20 root updates | 96 | 82 |
| 20 component updates | 0.6 | 1.5 |
| First component update during a lock | 0.1 | 14.7 |
| 20 root updates during a lock | 94 | 135 |
| Append 100 rows to a locked list | 6.8 | 20.8 |
| Unlock that list | 33 | 5 |
| Stream reset | 94 | 69 |
| Delete all rows | 13 | 20 |

jsdom shows much larger slowdowns for bulk inserts. They do not occur in Chromium.

## Not covered

- I did not run the Playwright e2e suite. It needs rebuilt bundles in the tracked `priv/static` directory.
- Firefox and Safari were not tested.
- Uploads and form recovery were only covered by the existing Jest tests.

## Reproduce

Probes are in `.workspace/lock-issues/blind-r1-opus-probes/`. Copy one to `assets/test/<name>_test.ts` in a
scratch checkout and run Jest. The fuzzer reads `FROM`, `N`, `STEPS`, `OFF` and `LOG` (`LOG=2` prints each page state):

    OFF=fade FROM=51808 N=1 LOG=2 npx jest fuzz_test

Seed 51808 (N1) and seed 51182 (N2) need `OFF=fade,portal`.
