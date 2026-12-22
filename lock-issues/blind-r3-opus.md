# Blind review R3 (Opus): sd-view-clone-links-streams

Date: 2026-12-22. Reviewed: `git diff main...0f6797d5 -- assets/js/`.
Apart from this report, I did not open the notes or reports in `.workspace/`. I only saw a listing of its probe directory names.

## Blockers

**No blockers found.**

## Non-blockers

### 1. A diff can reuse an element whose `phx-remove` removal is still queued (also on main)

`dom_patch.ts`, `getNodeKey` in `callbacksFor` (line 459).

`ComponentPlaces` and the stream code skip fading elements, but morphdom's own key lookup does not. It only
excludes `isPhxDestroyed` elements. If the server adds the element back before the queued removal callback runs,
morphdom reuses the old element. The callback then removes it.

- Result without a lock: the element disappears although the server still renders it, and its CID is sent in
  `cids_will_destroy`. **main ends in the same state.**
- Result with a lock taken before the removal callback: `ViewClone.dropFading` drops the copy, the next render only
  has a `data-phx-skip` shell, and an empty component stays on the page. In the traced session, main removes the
  component from the page instead. Both are wrong.

Reachability: a diff normally waits for the transition, and the removal callback runs before it. The overlap needs
two diffs that were both queued behind an earlier transition: `[remove, add back]`. The first one appends its removal
callback after the second one. `e_probe.ts` reproduces this with the real `TransitionSet`, on the branch and on main.

Suggested fix, tested on a copy in `blind-r3-opus-probes/fixed/`:

    if (
      DOM.isPhxDestroyed(node) ||
      (node !== targetContainer && DOM.private(node, "fading") === view.id)
    ) return null;

The `targetContainer` exception is required. Without it, a component patch replaces a fading component and it never
goes away. With the fix, `e_probe.ts` keeps the element, and about 4,100 delayed-fade sessions had 2 failures, both of
the same kind. The minimized one is finding 2. I did not run the repository test suite against the fix.

### 2. A component update can go to the fading copy instead of the new one

`DOMPatch` constructor (`DOM.findComponent`), `View.update` (`compEl`).

A stream row that is a LiveComponent with `phx-remove` is deleted and inserted again while the old row fades. Both
rows have the same CID. `findComponent` returns the first one in the document, which can be the fading one. The update
is lost and the new row stays stale until the component changes again.

Reproduction: first test in `a_probe.ts`. The page ends with `v1`, the server has `v2`. main is worse: the row is
missing at the end. It needs the same kind of queue overlap as finding 1. Fix: prefer a placement that is not fading.

### 3. Constant-factor slowdowns

jsdom, one run, best of a few iterations, in ms (branch / main). Not measured in a browser.

| Case | 1000 rows | 2000 rows | 4000 rows |
| --- | --- | --- | --- |
| Bulk stream insert | 115 / 84 | 248 / 143 | 817 / 352 |
| Append one row | 6.3 / 3.1 | 11.2 / 5.9 | 22.9 / 11.8 |
| Stream reset | 101 / 96 | 256 / 171 | 887 / 344 |
| Lock a button, one diff, ack | 49 / 6 | 94 / 12 | 186 / 24 |

- A diff during any lock copies the whole view, so the last case is about 8 times slower than main. It grows linearly.
- Bulk insert and reset grow a bit faster than linearly on the branch between 2000 and 4000 rows.
- With 1200 components, updating all of them takes 1817 / 1225 ms. Both versions are superlinear here.

I don't consider this a blocker, but the lock case is worth measuring in a real browser on a large page.

## Verification

- Existing Jest suite: 40 suites, 906 tests passed. `tsc` for the tests and `eslint assets/js` passed.
- Existing lock fuzzer with new seeds: 700 sessions each for "components", "page without locks" and "page with locks".
  No failures.
- `fuzz_probe.ts` extends that fuzzer with portals, a child LiveView, hooks and `phx-remove`. It checks the page,
  hook mount/destroy balance, child view identity, and CIDs reported too early or never.
  - Removals finish immediately or are not used: about 4,560 sessions, no failures. main fails hundreds.
  - Removals are delayed: 29 failures in 3,977 sessions, of the two kinds "wrongly reported" (finding 1) and "page".
    I traced one of each to finding 1. The other failures were only grouped by message. main fails more often.
- `rows_probe.ts`: LiveComponents as stream rows or inside them, moved between two streams, with resets, locks and CID
  replies. About 18,760 sessions, no failures. main fails about 2,250 of 7,221.
- Targeted probes compared with main: form state, `phx-update="append"`, rejoin with a lock, locked portals, child
  LiveViews that move into a lock or are removed while locked, stream limits. No regressions found.

## Not covered

- No real browser or e2e run. `moveBefore`, focus, iframes and custom elements were only read, not tested.
- `phx-update="ignore"`, nested streams, sticky LiveViews and live navigation were reviewed by reading. The new
  fuzzers do not cover them.

## Running the probes

From the repository root. `MAIN=1` uses main's code, `FIXED=1` the copy with the fix for finding 1.

    npx jest -c .workspace/lock-issues/blind-r3-opus-probes/jest.config.mjs e_probe
    FADE=delayed SEED=400000 npx jest -c .workspace/lock-issues/blind-r3-opus-probes/jest.config.mjs fuzz_probe
