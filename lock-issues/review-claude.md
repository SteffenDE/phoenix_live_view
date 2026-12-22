# Review: `sd-stream-fixes` and `sd-view-clone-links-streams`

Reviewed 2026-12-20. Reviewer: Claude.

| Branch | Commit | Compared against |
| --- | --- | --- |
| `sd-stream-fixes` ("base") | `99d8b6d2` | `main` (`128963a8`) |
| `sd-view-clone-links-streams` ("HEAD") | `45814b0f` | `sd-stream-fixes` |

## Verdict

Neither branch is ready to merge as is.

- **HEAD has one confirmed ordering bug in locked replay** (H1). A row that a limit evicts and the same diff reinserts ends up at the wrong position whenever the update goes through the view copy. The base branch with `main`'s locks passes the same sessions.
- **The base branch has one visible regression against `main`** (B1). Deleting a stream row that has `phx-remove` moves the fading row to the front of the list.
- The remaining findings are incomplete fixes (fading-row transfers, parked child LiveViews), one new hook-mount gap, and performance pitfalls in the stream walk and the copy lookups.

At HEAD, `npx tsc --noEmit` passes for the sources and the tests, and `npx jest` passes 37 suites and 785 tests.

## Scope and method

I read both diffs in full for `stream.ts`, `dom_patch.ts`, `view.ts`, `view_clone.ts`, `clone_patch.ts`, `component_places.ts`, `dom.ts`, `element_ref.ts` and `rendered.js`, and checked them against `guarantees.md`.

I then ran probes in Jest (jsdom). The probes live in `.workspace/lock-issues/probes-claude/` and are not tracked. They run the same test files against three source trees: the working tree (HEAD), a `git archive` of `sd-stream-fixes`, and a `git archive` of `main`.

```
npx jest --config .workspace/lock-issues/probes-claude/jest.head.json   # or jest.base.json, jest.main.json
```

Limits of this review:

- Every reproduction uses synthetic client diffs passed to `view.update`. I did not run a real server or Playwright.
- All timings are jsdom timings from 2026-12-20. They show relative cost and call counts. They are not browser measurements.
- The two fuzzers cover plain rows and rows that wrap a LiveComponent, with inserts at several indexes, limits, resets, `update_only`, deletes, and transfers between two lists. They do not cover `phx-remove`, portals or nested LiveViews. I probed those by hand.

## Findings on `sd-view-clone-links-streams` (HEAD `45814b0f`)

### H1. Locked replay drops a reorder when a limit evicts a row and the same diff reinserts it (high)

**Classification:** review requirement ("Respect the effects of earlier stream operations", "Compare client state with and without locks"). The no-lock path on the same branch gives the correct result.

**Reproduction.** `<button id="x">` and `<div id="a" phx-update="stream">` with rows `[a1, b1, c1]`. Lock `#x` (unrelated) or `#a`. Apply one diff equal to `stream(socket, :items, [n1, c1], at: 0, limit: 3)`: inserts `n1` at 0 with limit 3, then `c1` at 0 with limit 3. Acknowledge.

| Lock | Result | Expected |
| --- | --- | --- |
| none | `[c1, n1, a1]` | `[c1, n1, a1]` |
| `#x` | `[n1, a1, c1]` | `[c1, n1, a1]` |
| `#a` (after ack) | `[n1, a1, c1]` | `[c1, n1, a1]` |

The page keeps the wrong order after all locks clear. `sd-stream-fixes` with `main`'s locks returns the expected order in all three modes.

**Cause.** `applyStream` places rows with a backwards walk (`dom_patch.ts:791`). When `c1` moves to the front, the walk leaves `c1` in place and moves `a1` behind it. It records a move in `clone.moved` only if `hasReset || !existing || touched.has(id)` (`dom_patch.ts:867`). `a1` is untouched, so nothing is recorded, and `ClonePatch.patchStream` leaves every existing row where it is. The earlier fix marks rows in `deleteIds ∩ finalSet` (`dom_patch.ts:715-725`). A row removed by a limit is not in `deleteIds`.

**It also happens without a lock.** `update` creates a copy when a component-only diff targets a component in `pendingRemoval` (`view.ts:1010-1017`). The two-list fuzzer hit the same wrong order in "no lock" mode with component rows and limits.

**Fuzz results at HEAD** (seeded, 12 steps per session):

| Fuzzer | Mode | Failures |
| --- | --- | --- |
| One list, two streams, limits and resets | unrelated lock | 8 / 400 |
| | list locked | 1 / 400 |
| | row locked | 4 / 400 |
| | no lock | 0 / 400 |
| Two lists, component rows, limits | no lock | 1 / 300 |
| | row locked | 1 / 300 |
| | list locked | 1 / 600 |

I confirmed the cause with a scratch copy of the sources (`probes-claude/src-fix`) that records every physical move in `clone.moved`. That copy has 0 failures in 1,500 sessions per mode of the first fuzzer and 0 in all modes of the second. I did not check what that change does to the `client state` fuzz check, so treat it as a diagnosis and not as the fix. A cleaner fix makes `simulateStream` return the rows that left and re-entered the list (delete, reset or limit eviction) and has the walk move those rows.

### H2. A fading row that moves to another list in a later diff is lost under an unrelated lock (medium)

**Classification:** review requirement ("Check transition boundaries"). Incomplete fix: the no-lock path was fixed, the copy path was not.

**Reproduction.** Lists `#a = [i, j]` and `#b = []`, rows with `phx-remove`. Lock `#x`. Diff 1 deletes `i` from `#a`. Before the transition ends, diff 2 inserts `i` into `#b`. Acknowledge, then let the transition finish.

| Path | `#b` after the transition | Expected |
| --- | --- | --- |
| HEAD, no lock | `[i]` | `[i]` |
| HEAD, `#a` locked | `[i]` | `[i]` |
| HEAD, `#x` locked | `[]` | `[i]` |
| `main` | `[]` | `[i]` |

**Cause.** `ViewClone.adopt` (`view_clone.ts:104`) reuses the fading element for the new row but does not clear its `"removing"` private. `transitionPendingRemoves` then removes it. The no-lock path calls `cancelPendingRemove`.

The same gap exists for a row reinserted into the *same* list while it fades. It is lost without a lock and with `#x` locked, on base, HEAD and `main`. `applyStream`'s `existing` branch never calls `cancelPendingRemove`. That is pre-existing behaviour, but the branch now has the helper to fix it.

### H3. The parked child LiveView fix (N20) leaves two gaps (medium)

**Classification:** review requirement ("A child LiveView can update itself while a parent region is locked", "A hook mounts when its element joins the live DOM").

Setup: component `#host` contains child LiveView `#child`. The parent moves `#host` from `#from` into locked `#to`, so `#child` is parked off the page.

1. **Hooks mount on a detached element.** The child receives a diff that adds `<p id="hk" phx-hook="Hook">`. `mounted()` runs while `el.isConnected` is false and `document.getElementById("hk")` is null. No callback runs after the unlock puts the element on the page. A hook that measures layout, focuses, or queries the document in `mounted()` sees a detached node. The component path avoids this by patching an inert copy.
2. **A nested LiveView added while parked never joins.** The child receives a diff that adds a grandchild `data-phx-session` element. After the unlock the element is on the page, but no `View` exists for it. Later updates to the child and to the parent do not join it either. The same diff without parking joins it at once. `joinNewChildren` (`view.ts:824`) searches `document` only, and nothing calls it for the child after the parent reattaches it.

### H4. A component that a limit evicted before it was shown mounts no hooks when it returns (medium-low)

**Classification:** separate branch goal (genuine-gap reuse) breaking a public guarantee (hook lifecycle). Base behaves correctly.

**Reproduction.** Empty stream. Diff 1 inserts rows `r1, r2, r3` with limit `-2`; each row wraps a LiveComponent that contains `<span phx-hook="Hook">`. `r1` is evicted before it reaches the page. Diff 2 inserts `r1` again before `cids_will_destroy` replies.

- Base: `mounted h1` runs.
- HEAD: `r1` appears, but the hook inside it never mounts.

**Cause.** The never-shown component goes to `places.detach` (`dom_patch.ts:766`), then into `view.pendingRemoval` (`view.ts:1069`). On return, `onBeforeNodeAdded` reuses it and `onNodeAdded` skips all its descendants as an already-mounted subtree (`dom_patch.ts:445`). Elements that were never on the page should not enter `pendingRemoval`.

### H5. `reReportAbsentDiffCIDs` changes the lifetime of components the client does not show (low, unverified against a server)

Each component-only diff for a component that is absent from the page, the copy and the parked trees now sends `cids_will_destroy` (five diffs produced five pushes in the probe). That is the intended C6 fix. It also applies to components that are absent for other reasons, for example one the server rendered inside an existing `phx-update="ignore"` container after its first render, or one whose DOM client code removed. On `main` the server keeps such a component. On HEAD the server deletes it after the first component-only diff and mounts a fresh one on the next parent render. Decide whether that is acceptable and say so in the changelog.

### H6. `clone.moved` keeps rows that were deleted again (low)

With the list locked, 200 insert-then-delete cycles leave 200 entries in `clone.moved`. `patchStream` only clears entries for rows it visits. The set is released with the copy, so this is bounded by the lock duration. Deleting from `moved` when a row leaves the copy fixes it.

## Findings on `sd-stream-fixes` (`99d8b6d2`), inherited by HEAD

### B1. Deleting a row with `phx-remove` moves the fading row to the front (high, regression against `main`)

**Classification:** public guarantee (delete "with normal removal behavior"; the transition should play in place).

**Reproduction.** `[a1, b1, c1, d1, e1]`, each with `phx-remove`. One diff deletes `c1`.

| Branch | DOM during the transition |
| --- | --- |
| `main` | `[a1, b1, c1, d1, e1]` |
| base, HEAD (no lock) | `[c1, a1, b1, d1, e1]` |
| HEAD (`#x` or `#a` locked) | `[a1, b1, c1, d1, e1]` |

**Cause.** The fading row stays in the container but is not in the final ID list. The backwards walk compares `node.nextElementSibling` with the anchor (`dom_patch.ts:865`, base `:747`). `b1`'s next sibling is the fading `c1`, so the walk moves `b1`, and then `a1`, behind it. The fade-out plays at index 0, and every row before the deleted one is moved in the DOM.

The same comparison treats any child without `data-phx-stream` as a boundary. With a client-inserted element between rows, `[i, ghost, j, k]` becomes `[i, j, k, ghost]` on the next stream update of that container (two DOM moves; `main` moves nothing). Skip children that are pending removal or not stream rows when checking whether a row is already in place.

### B2. Moving a row toward the front moves every row in between (medium, regression against `main`)

`stream_delete(x) |> stream_insert(x, at: i)`, counted as row moves on a 50-row list:

| Operation | `main` | base | HEAD (locked) |
| --- | --- | --- | --- |
| Last row to index 0 | 1 | 49 | 51 |
| Index 40 to index 10 | 2 | 30 | — |
| Index 5 to index 30 | 2 | 1 | — |

The walk never moves the reinserted row backwards; it moves each row between the old and new position instead. This is O(distance) DOM moves for the common "bump to top" case. In browsers without `moveBefore` each of those rows is removed and reinserted, which restarts CSS animations, reloads iframes and resets scroll positions inside the rows. On `main` only the moved row is affected. The updated `issues/4212.spec.js` only asserts that some `moved` event exists and no `disconnected` event occurs in Chromium, so it cannot catch this.

### B3. A reused fading row stays hidden when `phx-remove` uses `JS.hide` (medium-low)

**Reproduction.** As H2 without a lock, with `phx-remove={JS.hide(transition: ..., time: 200)}`. The transfer reuses the fading element and clears `"removing"`. When the hide transition ends, its sticky operation sets `display: none` on the row now in `#b`.

`main` loses the row in this sequence, so this is an incomplete fix and not a regression. A row that is already running its remove command should not be reused; insert a new element and let the old one finish.

### B4. A stream container without an `id` silently loses deletes, resets, `at` and limits (low, regression for invalid markup)

`extractStreams` skips the operation when `container.id` is empty (`stream.ts:80`). The inserted rows then stay in the HTML and morphdom appends them as ordinary children without `data-phx-stream`. Probe: `[i, j]`, then delete `i` and insert `k` gives `[i, j, k]` (`main`: `[j, k]`). The docs require the ID, so this is invalid input, but it works on `main` and fails here without a diagnostic. Report an error when a marker's container has no ID.

### B5. Behaviour changes that should be decisions (low)

| Case | `main` | base and HEAD |
| --- | --- | --- |
| Reset of a stream inside an existing `phx-update="ignore"` element | rows removed | rows kept; the code comment says this matches `main` (`dom_patch.ts:666-679`) |
| `stream_delete(x)` and `stream_insert(x, update_only: true)` in one diff | `x` kept, moved to the end | `x` deleted |
| `at: -2` | row not inserted | inserted two from the end |

The second and third are arguably more correct. The first contradicts its own comment.

### B6. Minor

- `extractStreams` and `simulateStream` carry unused parameters and results from `sd-lock-pending`: `transformItem`, `mergedItems`, `unattached`.
- The fixed-point loop stops after 8 passes, and operations for a container that is never found are dropped without a diagnostic (`dom_patch.ts:955-978`).
- On base only: when a component row moves out of a locked list, the component leaves at once and the locked list keeps an empty row shell until it unlocks (47 of 300 sessions in the two-list fuzzer with the list locked). `main` cannot move a component between streams at all (N12), so this is new behaviour of an old lock limitation.

## Performance

jsdom, 2026-12-20. Compare ratios and call counts only.

### P1. Lookups in the copy scan the whole copy for every inserted row (HEAD)

`ViewClone.byId` and `ViewClone.findComponent` (`view_clone.ts:133-140`) call `roots()` (one `querySelectorAll` for portal templates) and then `querySelectorAll('[id="…"]')`. `takeStreamRestorable` calls them for every new row and, through `restoreStreamDescendants`, for every descendant with an ID.

| Scenario | No lock | Unrelated lock | `querySelectorAll` calls |
| --- | --- | --- | --- |
| Insert 300 plain rows into a 3,000-row list | 37 ms | 887 ms | 610 |
| Insert 200 rows with two ID'd children into a 2,000-row list | 35 ms | 3,385 ms | 1,208 |

The existing benchmarks insert into an empty list, where the copy is small. The copy's root is attached to its own document, so `ownerDocument.getElementById` plus `getElementById` on each portal fragment would make this O(1).

### P2. `patchFromClone` scans the copy once per pending removal (HEAD)

`view.ts:1185-1189` calls `clone.findComponent(cid)` for every entry in `view.pendingRemoval`. After deleting 600 streamed components (11 ms), each update that runs with a copy took 310–430 ms and about 1,210 `querySelectorAll` calls until `cids_will_destroy` replied. The copy stays alive after the lock clears while `clone.pendingRemoval` is non-empty, so unlocked updates pay this too. The window is normally one round trip. `collectLiveCIDs(clone)` already exists and removes the per-CID scan.

### P3. Every stream operation is O(rows in the container) (base and HEAD)

`applyStream` reads `data-phx-stream` from every child, builds two maps and a set, and walks all IDs for each operation. 50 single-row operations on a 5,000-row list:

| | `main` | base | HEAD |
| --- | --- | --- | --- |
| Update one row | 2.8 ms each | 5.8 ms | 9.1 ms |
| Append one row | 2.8 ms each | 5.9 ms | 9.3 ms |
| Delete one row | 6.9 ms each | 6.1 ms | 9.2 ms |

Measure this in Chromium before merging; a chat-style list that appends one row at a time is the common case.

### P4. Full-document queries on every update (HEAD)

Without any lock or portal, each `update` runs `hasLocks()` (`view.ts:1103`), `removeUnusedPortals()` (`view.ts:1274`, even when `portalElementIds` is empty) and the component presence checks, each with a document-wide `querySelectorAll`. An early return for an empty `portalElementIds` is free.

## What held up

- The stream simulator matched an independent reference model in 400 seeded sessions on base and HEAD without locks, including two streams in one container, an empty-state row, resets, limits, `update_only` and delete-plus-reinsert.
- Base with `main`'s locks passed the same sessions with an unrelated lock, the list locked and a row locked (0 of 300 each).
- HEAD passed all sessions without limits or resets in every lock mode, and the two-list transfer sessions with plain rows.
- Row tag changes mount the hook on the new root and destroy the old one once, with and without locks.
- A stream inside a portal keeps correct order and limits with and without an unrelated lock.
- A component that moves out of a stream row into the template and back leaves no `data-phx-skip` or marker elements and sends no destroy report.
- Single-diff transfers between two lists end with the right order and content and no duplicate IDs in every lock mode, for plain rows and for rows that wrap a component (apart from the H1 sessions).

## Suggested order of work

1. B1 and B2 share a cause: the backwards walk decides "already in place" from the raw next sibling. Make the walk skip rows pending removal and non-stream children, and move the rows that actually re-entered the list.
2. H1 follows from the same change if `clone.moved` records exactly those rows. Add the reproduction above and a limit-plus-reinsert case to `stream_review_test.ts`.
3. H2 and B3: decide one rule for rows that are already fading, and apply it in `applyStream` and `ViewClone.adopt`.
4. H3 and H4: keep never-shown elements out of `pendingRemoval`; defer hook callbacks and child joins for a detached child LiveView until it is back on the page.
5. P1 and P2 are local changes in `view_clone.ts` and `patchFromClone`.
