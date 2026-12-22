# Blind review R5 (Opus): sd-view-clone-links-streams

- Date: 2026-12-22
- Reviewed: `c53319a2` against `main` (`git diff main...HEAD -- assets/js/`)
- Nothing in `.workspace/` was read. No tracked file was changed.

## Verdict

**No confirmed release blockers.** I found no correctness regression against `main`.

## Confirmed release blockers

None.

## Non-blockers

### 1. A stream container loses its rows when it moves between separately patched roots (same on `main`)

When an existing `phx-update="stream"` container moves in one diff, its rows are lost in two cases:

- It moves between two sibling LiveComponents and the diff only contains components.
- It moves from the page into a portal.

The new container is empty, and the client reports the components in the lost rows with `cids_will_destroy`.
The server does not send the rows again.

`main` gives the same result in both cases. In the sibling case it also loses the rows in both component orders, with and without a lock.

A related case is a hooked element that moves between sibling components without a lock. It is destroyed and mounted again on both branches.
With an unrelated lock, this branch keeps the element and `main` does not.

Reproduction: `sibling_probe.ts`, and `pmove_probe.ts` with `portal-stream-move.json`.

### 2. The root clone can outlive the parent's last lock

`patchFromClone` calls `hasLocks()` before it removes reconnected elements from `clone.parked`.
`hasLocks()` also counts every lock inside parked elements, including locks that belong to a nested LiveView.
If a parked child LiveView has its own lock, the parent keeps its clone after its last lock is released.

The page stays correct. The clone is removed by the next parent patch or when the child's lock is released.
A fix could remove reconnected parked elements first, or only count locks that the view owns.

Reproduction: `clone_probe.ts`.

### 3. Some operations are slower than on `main`

Measured in headless Chromium with an unminified bundle, one run after a warm-up. Times are in ms.

| Operation | Branch, 2,000 rows | main | Branch, 8,000 rows | main |
|---|---|---|---|---|
| Initial stream | 22 | 20 | 90 | 84 |
| Append N rows | 22 | 22 | 92 | 94 |
| Reset to N rows | 33 | 39 | 156 | 171 |
| Delete all rows | 9 | 5 | 40 | 21 |
| 20 text diffs | 25 | 61 | 99 | 258 |
| First diff under a lock | 11 | 3 | 60 | 13 |
| 20 single appends under a lock | 71 | 48 | 325 | 198 |
| Append N rows under a lock | 32 | 22 | 174 | 96 |
| Update all 1,500 components | 114 | 72 | 127 | 76 |

The first diff under a lock copies the whole view, so its cost grows with the page instead of the locked element.
Growth from 2,000 to 8,000 rows is roughly linear. I do not consider this severe.
In jsdom, bulk stream operations are 3 to 10 times slower than on `main`. Chromium does not show this.

## What was tested

| Check | Result |
|---|---|
| `tsc --noEmit` and full Jest suite | 931 of 931 passed |
| Playwright e2e, Chromium, bundle built from HEAD in a container copy | 250 passed |
| Repo lock fuzzer, check "page without locks", 2,500 new seeds from 700000 | Passed |
| New independent fuzzer, about 120,000 sessions | Only findings 1 and 2, see below |
| 26 targeted probes | 26 passed |

The new fuzzer has its own server model and does not share code with `assets/test/locks`. It covers:

- LiveComponents, function components, nested streams, stream transfers, limits and resets
- Portals, `phx-update="ignore"`, `phx-remove` and tag or ID changes
- Rejoins, and a child LiveView with its own diffs, locks, stream and portal

After each step it checks the page, duplicate IDs, hook lifecycles, child view registration and early component destruction.
At the end of a session it checks for leaked components.

As a control, 400 sessions each of three profiles on `main` produced 28, 23 and 32 failures.

Every remaining page or component failure came from finding 1. With those two moves disabled, the same seed ranges had no failures.
Failures caused by errors in my model were fixed and rerun. They are not listed.
With simulated fades, two sessions kept a portal open while its `phx-remove` parent was still fading. I treated this as expected.

The targeted probes cover typing during locks, selects, checkboxes, `phx-disable-with`, append/prepend, sticky JS operations, SVG and table streams, `phx-trigger-action`, runtime hooks, sticky LiveViews, rejoin with parked content, and throwing hooks.

## Not tested

- Firefox and WebKit
- The committed `priv/static` bundles, which are not rebuilt yet
- Real `phx-remove` transitions that overlap with diffs, beyond the existing e2e tests. The fuzzer simulates them.

## Running the probes

From the repository root:

```sh
D=$PWD/.workspace/lock-issues/blind-r5-opus-probes
P=leverything MS=40000 N=20000 OUT=/tmp/out.txt npx jest -c $D/jest.config.mjs fuzz_probe
npx jest -c $D/jest.config.mjs targeted_probe
```

- `P` selects profiles from `fuzz_probe.ts`. `FROM` sets the first seed.
- `LV_SRC=<checkout>` runs the same probes against another version, such as `main`.
- `NO_PORTAL_STREAM_MOVE=1 NO_COMP_STREAM_MOVE=1` disables the moves from finding 1.
- `bench/run.mjs` and `e2e.sh` contain absolute paths from the review session and must be adapted.
