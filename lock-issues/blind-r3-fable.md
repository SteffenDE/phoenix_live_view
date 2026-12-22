# Blind review R3 (Fable): `sd-view-clone-links-streams`

- Reviewed: `git diff main...0f6797d5 -- assets/js/` (12 files, +3658/−683).
- Date: 2026-12-22.
- Method: full read of the diff, code traces, Jest/jsdom probes, a main-vs-branch differential, extra fuzz seeds, and a headless Chromium benchmark.
- Not read: `.workspace/` (except my own probe directory) and the saved review memories.
- Not run: Playwright e2e, Firefox/Safari, uploads, the Elixir side.

## Blockers

**No blockers found.**

I found no regression against `main` in correctness, crashes, duplicate IDs, lost updates, CID lifecycle, or the unlocked hot path. Every failure I could produce also fails on `main`, usually in a worse way. They are listed under non-blockers.

## Non-blockers

### N1. A re-rendered element is lost when it returns while its `phx-remove` transition runs (same on `main`)

The plain morph path still reuses an element that is already fading. The element keeps its `removing` marker, so `runPendingRemoves` removes it when the transition ends. For a LiveComponent the client also sends `cids_will_destroy` for a component the server still renders.

Trace:

1. Diff 1 removes `<div id="f" phx-remove>`. `maybePendingRemove` marks it `removing`; `runPendingRemoves` marks it `fading` (`dom_patch.ts:1292`, `dom_patch.ts:1342`).
2. Diff 2 renders `#f` again before the transition ends. `getNodeKey` returns the ID for the fading element (`dom_patch.ts:459`), so morphdom matches it by key, moves it, and morphs it. Nothing clears `removing`.
3. The transition ends. `stillRemoving` contains the reused element and removes it (`dom_patch.ts:1356`).

Reproduction: `blind-r3-fable-probes/l_fade_readd_probe.ts` (plain element in the same parent, plain element in another parent, component root). No locks are involved. Results are identical on `main` and on the branch: `reusedFading: true`, final page without `#f`, and `cids_will_destroy [1]` for the component.

This is not a regression. The branch already avoids fading elements in `ComponentPlaces`, `applyStream`, `ViewClone.adopt` and `ClonePatch.place`, but the direct morph path does not. A fix can either stop keying fading elements in `getNodeKey`, or cancel the pending removal in `onBeforeElUpdated` when a `removing` element is matched.

A typical trigger is a flash or toast with a fixed ID that is dismissed and shown again within the transition time.

### N2. A component-only patch goes to the fading duplicate; the live element stays stale

When the clone path (or a stream/portal placement) renders a component again while its old element fades, the page holds two elements with the same CID. `DOM.findComponent` returns the first one in document order. If that is the fading element, the patch goes there and the live element never gets the update.

- `DOMPatch` constructor picks `DOM.findComponent(this.view.id, targetCID)` (`dom_patch.ts:113`).
- `View.update` picks `compEl` the same way (`view.ts:1131`). It notices that `compEl` is fading and renews the reset (`view.ts:1144`), but it does not look for a live placement.

Reproduction: `blind-r3-fable-probes/m_fading_component_probe.ts`, case `withLock: true, order: "fading-first"`.

| Step | `<main>` (old place) | `<aside>` (new place) |
| --- | --- | --- |
| Re-added while a button is locked | `#f` v1, fading | `#f` v1, live |
| Ack, then `c: {1: {0: "v2"}}` | `#f` **v2** | `#f` v1 |
| Transition ends | empty | `#f` **v1** (server state is v2) |

With `order: "fading-last"` the live element comes first and the result is correct.

On `main` the same steps end with no element at all and `cids_will_destroy [1]` (N1), so this is an improvement over `main`. It is still a lost update. Fix: prefer a placement that is not fading when resolving a component patch target, or patch every placement.

### N3. Patches cost about 2–3× while a lock is held on large pages

Measured 2026-12-22 in headless Chromium (`/Applications/Chromium.app`), bundles built with esbuild from `main` and `0f6797d5`. Median of 25 iterations, two runs each, same machine. The page is a static table plus one LiveComponent. "View diff" changes one root dynamic, so the whole static tree is morphed. Scope: one synthetic page shape, one browser.

| Nodes | Diff | Mode | `main` | Branch |
| --- | --- | --- | --- | --- |
| 15k | view | no lock | 26 ms | 27 ms |
| 15k | view | lock held across diffs | 26 ms | 58 ms |
| 15k | view | lock + diff + ack per cycle | 26 ms | 72 ms |
| 50k | view | no lock | 90 ms | 95 ms |
| 50k | view | lock held across diffs | 91 ms | 216 ms |
| 50k | view | lock + diff + ack per cycle | 93 ms | 260–290 ms |
| 15k | component | no lock | <0.1 ms | <0.1 ms |
| 15k | component | lock held across diffs | <0.1 ms | 0.1 ms |
| 15k | component | lock + diff + ack per cycle | <0.1 ms | 9 ms (max 19 ms) |
| 50k | component | lock + diff + ack per cycle | <0.1 ms | 31 ms (max 86 ms) |

Reading:

- The unlocked path is unchanged within noise. This is the common path.
- Creating the `ViewClone` costs about 0.6 ms per 1000 nodes. It happens once per lock episode in which a diff arrives.
- A full-view diff under a lock is applied twice: once to the copy, once from the copy to the page. Every element morphdom visits in the copy is marked visited and replayed, changed or not.

I do not rate this as severe: it only applies while a lock is held and a diff arrives, and it is a constant factor. It is worth knowing for pages above 10k nodes with overlapping events (for example fast typing in a `phx-change` form on a slow connection).

Reproduce: `bench_entry.ts` and `bench_run.mjs` in the probe directory. Build two bundles with `_build/esbuild-darwin-arm64 … --alias:phoenix_live_view=<source dir>` and run `BENCH_DIR=<dir> node bench_run.mjs`. The bundles I used were in the session scratchpad and are not kept.

Related small cost: `View.update` creates a clone for an empty diff while a lock is held (`view.ts:1090`), then takes the unlocked path because `needsPatch` is false. The clone is released at the next unlock. The check could move behind `!isEmpty(diff)`.

### N4. A deferred child join never runs when the child is still bound to the join fragment (broken on `main` too)

`applyJoinPatch` defers a child join when the host is not in the document (`view.ts:671`). `flushConnectedChildren` runs it only if `child.el.isConnected` (`view.ts:1395`). During the first join, children are created on elements of the parent's join HTML fragment, so `child.el` is never connected and the join patch never runs.

Reproduction: `blind-r3-fable-probes/i_childjoin_probe.ts`. A nested LiveView exists only in the connected render, inside a form. The user changes the form while the child joins.

| | `main` | Branch |
| --- | --- | --- |
| Child join patch | throws `unable to find root element for view` | deferred silently |
| After ack | host on page, empty, `joinPending: true` | host on page, empty, `joinPending: true` |

Not a regression. A fix is to test `document.getElementById(child.id)` in `flushConnectedChildren` instead of `child.el.isConnected`.

### N5. Behavior change: a leading non-stream child now always ends up after the stream items

On `main`, a non-stream child rendered before the comprehension stays first when the stream container is added by a patch (for example after live navigation), and appended items go after it. On the branch `applyStream` always places items before non-stream children, so that child is last from the first render.

The branch matches the documentation (`lib/phoenix_live_view.ex:2024`: "LiveView always orders stream items before non-stream items"). `main` was inconsistent: it kept the child first on a patch but moved it last on a join over a dead render. Apps that relied on a leading header row inside the stream container will see it move.

Found by `c_streamdiff_probe.ts`, variant `empty-first` (300 seeds).

### N6. Unverified: locks inside off-document DOM survive a rejoin

`dropPendingRefs` clears refs only in `document` (`view.ts:561`). `hasLocks()` also counts locked elements in detached portal wrappers and in a parked child's own DOM (`view.ts:1213`). A lock there at rejoin time would keep the view on the clone path until the element is destroyed. I did not reproduce this. It needs a detached portal wrapper or parked child with an in-flight event during a rejoin.

### N7. Test harness: heap grows per `LiveSocket`, which limits fuzz run size

`FUZZ_CHECK="client state" FUZZ_RUNS=4000` runs out of heap at 4 GB. `d_leak_probe.ts` (run with `node --expose-gc`) shows about 240–320 KB retained per view, with and without locks, on `main` and on the branch. One long-lived view shows no growth over 200 lock cycles (55.1 MB → 55.3 MB). So this is test-only and predates the branch. The same seeds pass when split into ranges of 1200.

## What I checked and found correct

| Area | Method | Result |
| --- | --- | --- |
| Existing suite | `npx jest` | 40 suites, 906 tests pass |
| Lock fuzzer, new seeds | seeds 501–4500, checks `unique ids`, `page without locks`, `page with locks`, `typed text`, `components` | 0 failures |
| Lock fuzzer, `client state` | seeds 501–800 and 801–4400 | 0 failures |
| Lock fuzzer, second range | seeds 20001–24000, `unique ids`, `page without locks` | 0 failures. `page with locks` and `components` were still running when I wrote this |
| Streams without locks | `c_streamdiff_probe.ts`, 900 scenarios against a simple oracle | Branch: 0 item-order mismatches. `main`: 249 |
| Join and rejoin with streams | `g_join_probe.ts`, 400 seeds, main vs branch | 43 differences, all from one intended fix (limits no longer count non-stream children) |
| Locks with pending `phx-remove` | `j_fade_probe.ts`, 700 seeds × 3 transition schedules, locked vs plain | No seed fails only with locks. All failures are N1/N2 |
| Portals under locks | `b_portal_probe.ts`, 12 scenarios | Locked run equals plain run, no duplicate IDs |
| Hooks under locks | `a_hooks_probe.ts`, 6 scenarios | `mounted`, `beforeUpdate`, `updated`, `destroyed` fire once and in order |
| Nested LiveViews | `h_nested_probe.ts`, 7 scenarios | Host element and view survive moves and parking; removed child is destroyed once |
| append/prepend, ignore, select, text/comment roots, magic-ID skip, keyed lists, tag changes | `f_misc_probe.ts`, 12 scenarios | Locked run equals plain run |
| Types | `npx tsc --noEmit` | clean |

Code-level points I traced without finding a defect:

- `ElementRef.release` / `dispatchUndoEvents` split, including newer refs on the same element and `onlyEls`.
- `destroyViewByEl` guard (`desc.el === el`) and `joinChild` with a fading predecessor.
- `withRemovalBatch` / `classifyDeadCIDs`: the fast path behaves like `main`; the slow path only adds liveness.
- `ClonePatch.patchChildren` reorder logic and `patchStream` anchoring.
- `Rendered` skip changes (`hasChangedCID`, magic ID on first render without change tracking).
- External form trigger, focused inputs, textarea and checkbox state through the copy.

## Probe files

All in `.workspace/lock-issues/blind-r3-fable-probes/`.

Run on the branch:

```sh
npx jest -c .workspace/lock-issues/blind-r3-fable-probes/jest.branch.config.js <name>
```

`jest.main.config.js` maps `phoenix_live_view` to an extracted copy of `main` in the session scratchpad. That copy is temporary. Recreate it with `git archive main assets/js | tar -x -C <dir>` and adjust the two paths in the config.

`server_rm.ts` is a copy of `assets/test/locks/server.ts` with `phx-remove` added to stream items and component roots.
