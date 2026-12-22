# Blind review R6 (Fable): `sd-view-clone-links-streams` at 3ba73bb6

Date: 2026-12-22. Scope: `git diff main...HEAD -- assets/js/`. I read nothing inside `.workspace/` except my own probe directory. I edited no tracked files and did not switch branches.

## Verdict

**No confirmed release blockers.**

I found one reproducible correctness bug in the locked path. It is a narrow race, and `main` fails the same session without any lock, so it is not a regression. Everything else is a behavior difference or a cost of the design.

## Confirmed release blockers

None.

## Non-blockers

### 1. Re-added component renders as an empty skip shell (confirmed, pre-existing on `main`)

Found by my extended fuzzer (seed 4100), minimized to:

```
lock #outer                                  (contains component a)
view: remove a                               (a stays visible inside the lock)
component a: send_update with new statics    (root tag div -> section, text changes)
view: add a to #before
ack
```

Result on HEAD: `<div id="before"><section id="a"></section></div>`. Expected: `<section id="a"><b>3</b><p>0</p></section>`. The server has not processed `cids_will_destroy` yet in this session, so it sends only the CID reference when it re-adds the component.

| Tree | With lock | Without lock |
| --- | --- | --- |
| HEAD | empty shell | correct |
| `main` | duplicate `id="a"` | empty shell (same bug) |

Cause, from reading the code:

- `Rendered.cachedFindComponent` replaces the stored component when the diff carries statics (`cdiff[STATIC] !== undefined ? cdiff : cloneMerge(...)`). This drops the `reset` flag that `patchClone` set when the component left the copy.
- `classifyDeadCIDs` would renew the flag for an unmounted CID. It does not, because `hasComponent` still finds the stale element on the locked page through `DOM.findComponent(document)`.
- The next render treats the component as already rendered and emits `data-phx-skip`. No element with the new tag exists to reuse.

`patchClone` already renews `resetRender` for ignored CIDs that are absent from the copy. Doing the same for diff CIDs absent from the copy, or keeping `reset` across the replacement in `cachedFindComponent`, should cover it. I did not test a fix.

The race needs three server-side events inside one round trip: remove, `send_update` with a different root template, re-add. I rate it low impact.

Repro:

```
STEPS='[{"step":"lock","id":"outer"},{"step":"view","all":false,"changes":[{"change":"move","name":"a","index":0}]},{"step":"view","all":false,"changes":[{"change":"flag","name":"tagA"}]},{"step":"component","name":"a","changes":[{"change":"assign","name":"a","key":"text"}]},{"step":"view","all":false,"changes":[{"change":"move","name":"a","place":"before","index":2}]}]'
P=.workspace/lock-issues/blind-r6-fable-probes
P_STEPS="$STEPS" npx jest -c $P/jest.probe.config.mjs xfuzz          # HEAD, with lock: fails
P_STEPS="$STEPS" P_LOCKS=0 npx jest -c $P/jest.main.config.mjs xfuzz  # main, no lock: fails
```

### 2. Updates cost 2x to 4x while a lock is held (measured, linear)

Chromium, 2026-12-22, best of 3 runs, 20 updates per row unless noted. `N` is the row count; each row has 4 nodes. Scope: three synthetic pages, no hooks, no `dom` callbacks.

| Scenario (N=8000) | HEAD ms | main ms | Ratio |
| --- | --- | --- | --- |
| Stream initial render (1 update) | 41 | 32 | 1.27x |
| Stream append, no lock | 89 | 154 | 0.58x |
| Stream prepend, no lock | 79 | 152 | 0.52x |
| Stream reset with N rows (1 update) | 61 | 76 | 0.80x |
| Keyed list, one-row update, no lock | 716 | 885 | 0.81x |
| Component-only diff, no lock (N/4 components) | 1.5 | 1.3 | 1.15x |
| Keyed one-row update, unrelated lock held | 1728 | 884 | 1.95x |
| Keyed one-row update, new overlapping lock per update | 2194 | 888 | 2.47x |
| Stream append, unrelated lock held | 351 | 318 | 1.10x |
| Stream append, new overlapping lock per update | 1228 | 312 | 3.93x |
| Component-only diff, unrelated lock held | 8.3 | 1.0 | 8.3x |

Ratios at N=2000 are similar, so the cost is linear in view size.

- Paths without locks are equal or faster than `main`. I found no regression there.
- With a lock held, a full-view diff costs about twice as much: one morph in the copy plus the replay.
- Creating a `ViewClone` costs about 45 ms for roughly 50,000 nodes. It happens once per burst of overlapping events, for example fast typing in a `phx-change` form while replies are in flight.

I do not consider this severe. It is worth a line in the changelog for very large views.

### 3. Behavior differences from `main` without locks (confirmed by differential probe)

- **Client-added children without an ID in a stream container now survive stream patches.** `main` removed them the next time the container was patched. HEAD keeps them because `onBeforeElChildrenUpdated` skips the child walk when the incoming container has no non-stream children. From reading the code, they are still removed when the container has a server-rendered non-stream child; I did not test that half.
- **Hook order for stream rows changed.** Rows inserted in one diff now get `mounted` in document order; `main` used insert order. `beforeUpdate` and `updated` for several rows updated in one diff run last row first; `main` ran them in diff order. The clone path uses a third order (`stream reset reorder` scenario). Only code that depends on callback order across sibling rows would notice.
- **Re-adding an element during its `phx-remove` fade now keeps the new element.** `main` removed it when the fade ended. This is a fix.

### 4. Bulk stream inserts are quadratic in jsdom only

An initial render of 8000 stream rows takes 4.6 s on HEAD and 0.4 s on `main` under Jest. Chromium shows 41 ms and 32 ms. This only affects Jest tests with very large streams.

## What I ran

| Check | Result |
| --- | --- |
| Full Jest suite (`npx jest`) | 40 suites, 943 tests pass |
| `npx tsc --noEmit -p .`, `npx eslint assets/js/phoenix_live_view --quiet` | clean |
| Repo lock fuzzer, seeds 500000–502999, length 15 | 0 failures |
| Repo lock fuzzer, seeds 900000–901199, length 40 | 0 failures |
| Extended fuzzer, no locks, seeds 1–1500 | 0 failures |
| Extended fuzzer, locks, seeds 1–1000 (length 15) and 2000–7999 (length 25) | 1 failure (finding 1) |
| 30 targeted scenarios, HEAD and `main`, three lock modes each | no errors; differences listed in finding 3 |
| Chromium timing, HEAD and `main`, N=2000 and N=8000 | finding 2 |

The extended fuzzer reuses the repo's server model and adds nested and conditional portals, a portal that changes target, root tag changes for components and the portal wrapper, hooks on components, stream rows and portal content, and locks on elements inside teleported content. It checks unique IDs, the page and portal targets against the server HTML whenever no lock is held, early and missing CID reports, and hook lifecycle (one mount per element, no callback after `destroyed`, no hook on a detached element, every hooked element has a live hook).

One run of 3000 sessions in a single Jest test aborted with a native stack trace. The same seeds pass in chunks of 1000. I did not capture the first lines of the abort and did not check whether memory grows the same way on `main`.

## Not covered

- E2E tests. The `priv/static` bundles are not rebuilt.
- Child and sticky LiveViews, navigation, form recovery, and uploads. I read this code but ran no probes of my own; coverage there is the existing Jest suite.
- A real server. All diffs come from the repo's server model or are hand-written.
- `phx-remove` with real transitions got two targeted scenarios, no fuzzing.

## Probe files

All in `.workspace/lock-issues/blind-r6-fable-probes/`:

- `jest.probe.config.mjs`, `jest.main.config.mjs`: run a probe against HEAD or against the `main-js/` extract of `main`.
- `fuzz_seeds_probe.ts`: repo fuzzer on other seeds (`P_SEED`, `P_RUNS`, `P_LEN`).
- `xserver.ts`, `xfuzz_probe.ts`: extended fuzzer (`P_SEED`, `P_RUNS`, `P_LEN`, `P_LOCKS=0`, `P_STEPS`).
- `targeted_probe.ts`, `compare.mjs`: targeted scenarios and the HEAD/`main` comparison (`P_OUT`).
- `perf_probe.ts`: jsdom timing. `browser_entry.js`, `browser_perf.mjs`: Chromium timing.
