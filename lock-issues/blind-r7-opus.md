# Blind review, round 7 (Opus)

Date: 2026-12-22. Reviewed `sd-view-clone-links-streams` at `ab4f5de4` against `main`, limited to `assets/js/`.
I read no existing files in `.workspace/`. No tracked files were changed.

**Verdict: one confirmed release blocker.** I found no other regression that should block the release.

## Confirmed release blocker

### B1. Destroying a child LiveView re-enters the parent's running patch and crashes it

**Effect.** The parent throws `TypeError: Cannot read properties of null (reading 'has')` at `dom_patch.ts:774` and its patch stops halfway.

| Trigger | HEAD | `main` |
|---|---|---|
| Parent diff removes the child and a later element | Throws. The diff's `push_event` is lost. A child LiveView added by the same diff never joins, even after the next diff. Removed content stays until the next patch. | Patch completes, events arrive, new child joins |
| Parent rejoins without the child and a later element | Throws. **The view is frozen**: `joinPending` stays `true` and every later diff is queued but never applied. | Patch completes, view stays live |

In both cases `main` leaves the element that the child locked stuck in its locked state. HEAD fixes that bug, but the fix introduced this crash.

**Conditions**

1. A child LiveView locks an element of its parent. `JS.push("save", loading: "#page")` does this, because `putRef` resolves `loading` against the whole document (`view.ts:2314`).
2. Before the reply arrives, the parent removes the child. Examples: closing a modal, or reconnecting with the modal closed.
3. The same patch discards another element after the child.

**Cause**

1. The parent runs `patchFromClone()` and discards the child's host element.
2. `child.destroy()` calls `releaseExternalRefs()` (`view.ts:298`).
3. That releases the parent's lock and calls `patchFromClone()` on the parent again (`view.ts:585`).
4. The inner call finds no locks and sets `parent.clone = null`.
5. The outer call continues and dereferences `this.view.clone!`.

`releaseExternalRefs` was added in `3ba73bb6` (round 5).

**Reproduction.** Both probes click a real `phx-click` button; the channel is stubbed.

- `reentry_real.test.ts`: removal by a diff
- `reentry_rejoin.test.ts`: removal by a rejoin, view frozen
- `nested.test.ts` with `BIAS=1 XLOCK=1`: found by fuzzing in 6 of about 2,200 sessions without rejoins and 16 of about 2,250 with rejoins

**Candidate fix** (`candidate-fix.patch`, tested on a copy, not applied):

- If `patchFromClone()` is already running for the view, set `clone.needsPatch = true` and return.
- When the outer run ends, repeat it while `needsPatch` is set.
- Until then, treat the view as locked (`hasLocks() || clone.needsPatch`) and keep the clone.

The last point is required. Without it, parked elements are destroyed before the second run, and a hook is lost. The fuzzer found this in my first version of the fix.

With the fix, both probes pass, all 950 Jest tests pass, and the fuzzer finds no failures in about 7,200 sessions with cross-view locks. The patch needs a regression test for each trigger.

## Non-blockers

### N1. A child LiveView in a stream row leaks across a rejoin (also on `main`)

If the row is not rendered after the rejoin, the child view and its hooks are not destroyed. If the row returns later, the child does not join, because the old view is still registered under its ID. The join cleanup discards only the row element (`dom_patch.ts:1484`). Calling `DOMPatch.destroyChildViews` there looks like the right fix; I did not test it. Probe: `rejoin_child.test.ts`.

### N2. Patches are slower in some cases with large pages

Chromium, milliseconds, median of 5 or 7 runs, stubbed channel. "LCs" are LiveComponents.

| Scenario | 1,000 rows, main / HEAD | 10,000 rows, main / HEAD |
|---|---|---|
| Join | 5.5 / 6.8 | 45 / 67 |
| 20 small updates | 19 / 9 | 192 / 87 |
| Append one row, 20 times | 18 / 14 | 155 / 139 |
| Reset with the same rows | 16 / 14 | 126 / 107 |
| Lock, diff, ack | 1.0 / 4.6 | 11 / 49 |
| Lock, 10 diffs, ack | 8.6 / 15 | 76 / 198 |
| Update all LCs (1,000 / 2,000) | 34 / 55 | 115 / 197 |

The lock cases are slower because HEAD copies the whole view, while `main` copies only the locked element. The cost grows linearly with page size, and common updates are faster. I do not consider this a blocker.

### N3. `stream_insert(at: 0)` keeps leading non-stream children first

With an empty-state element at the start of the container, HEAD produces `empty, new, old`; `main` produces `new, empty, old`. The new order seems better, but it is a visible change and worth a changelog entry. Probe: `misc.test.ts`.

## What was checked

| Check | Result |
|---|---|
| Existing Jest suite | 950 of 950 passed |
| `tsc`, ESLint on `assets/js` | No errors |
| Existing lock fuzzer, 1,000 new seeds, 5 of 6 checks ("typed text" not run) | No failures |
| `rich.test.ts`: components, hooks and nested LiveViews in stream rows; portals; locks | No failures in about 15,600 sessions |
| Same, rows with `phx-remove` | No failures in about 9,100 sessions |
| `nested.test.ts`: child view with its own diffs, streams, locks and portal; late joins; rejoins; stream limits | Only B1 and N1 |
| `misc.test.ts`: `ignore_attributes`, sticky JS operations, `onBeforeElUpdated`, sticky views under a lock | Same as `main` |

As a control, `rich.test.ts` fails 126 of 300 sessions on `main`, and 8 of 300 on a copy of HEAD with two deliberate bugs.

The fuzzer does not generate an insert with a limit followed by a delete in the same diff. The client applies deletes first, as on `main`, so the result differs from the server's list. The existing fuzzer excludes this case too.

## Not covered

- The Playwright e2e suite was not run. The bundles in `priv/static` are not rebuilt, so I assumed it would not test this code.
- The fuzzers do not cover `phx-update="ignore"`, row tag changes, sticky navigation, uploads, or diffs that arrive while an element fades out. I reviewed that code only by reading, apart from the existing tests.
- Fuzzing ran in jsdom, which has no `moveBefore`.

## Running the probes

Files are in `.workspace/lock-issues/blind-r7-opus-probes/`. From the repository root:

    npx jest -c .workspace/lock-issues/blind-r7-opus-probes/jest.config.mjs reentry
    BIAS=1 NOREJOIN=1 XLOCK=1 SEED=70000000 RUNS=800 npx jest -c .workspace/lock-issues/blind-r7-opus-probes/jest.config.mjs nested

The probes print their results and always pass in Jest, so read the output. The `main`, `mut` and `fix` configs and `perf.mjs` use source copies in a temporary session directory and stop working once it is removed.
