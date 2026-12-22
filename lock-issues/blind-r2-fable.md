# Blind review R2 (Fable): `sd-view-clone-links-streams` at 196b6d25

Date: 2026-12-22. Scope: `git diff main...196b6d25 -- assets/js/` (12 files, +3470/-667).

## Verdict

**No blockers found.**

I found no correctness bug, crash, duplicate ID, lost update, CID leak or premature CID destruction that I could reproduce. The findings below are performance and behavior changes that I rate as non-blockers.

## Method

- Read all changed files in full: `view_clone.ts`, `clone_patch.ts`, `stream.ts`, `component_places.ts`, `dom_patch.ts`, and the diffs of `view.ts`, `element_ref.ts`, `dom.ts`, `live_socket.ts`, `rendered.js`, `dom_post_morph_restorer.ts`. Compared the hot paths with `main` (`dom_patch.ts`, `undoRefs`, `update`) and with the morphdom fork in `node_modules`.
- Did not read `.workspace/` (other than writing this report and my probes), did not edit tracked files, did not switch branches, did not use subagents. `git status` is clean.
- For comparisons with `main`, I exported `main:assets/js` with `git archive` into the probe directory and ran the same probe against both sources.

## What I ran

All results are from 2026-12-22 on this machine.

| Check | Scope | Result |
| --- | --- | --- |
| Jest suite at HEAD | 40 suites, 894 tests | pass |
| `tsc --noEmit` | whole project | pass |
| Branch fuzz harness (`assets/test/locks`), all six checks | seeds 501–3500 (length 15), seeds 7001–7300 (length 40) | pass |
| Own differential fuzz, portals and hooks (`p5`) | seeds 1–4300 (length 12–20), 9001–10000 (length 40) | pass |
| Same, plus "no `data-phx-skip` and no stream marker on the page" (`p10`) | seeds 20001–21500 (length 18) | pass |
| Component lifecycle fuzz on the portal model (`p6`) | seeds 1–3500 (length 15–20), 9001–9600 (length 40), with and without locks | pass |
| `phx-remove` fuzz on stream rows, fake timers (`p9`) | seeds 1–2900 (length 14–16) | pass |
| Stream rows with locks, 65 fixed scenarios (`p4`) | lock on row, row button, container, sibling | page equal to unlocked run in all 65 |
| Fixed scenarios for hooks, portals, select, textarea, table, SVG, text nodes (`p1`) | 19 scenarios | page equal to unlocked run in all 19 |
| Misc probes (`p7`, `p8`) | see below | pass, two observations |

The differential fuzz (`p5`) extends the branch's server model (`server2.ts`). It adds a portal whose target is outside the view, a second portal whose target is inside the view and which the server toggles, and a hook on every component. Locks can also hit the portal wrappers, the portal target and single stream rows. Each session runs twice with the same diffs, once with locks and once without. The checks are: same final page, no duplicate ID after any step, each hook element mounted exactly once, no hook alive on a removed element, no copy and no ref attributes left after the last ack, and a teleported wrapper exists exactly when its template exists.

The fuzz detects lost updates: with `ViewClone.markVisited` patched to ignore one component (`p11`), 21 of 200 seeds fail.

`p6` uses a server that tracks CIDs. It fails if the client reports a component that the server still renders, or if a removed component is never reported.

`p7` and `p8` cover: `phx-remove` inside and outside a lock, legacy `append`/`prepend`, sticky JS classes, focused input with selection, checkbox and radio state, a `dom.onBeforeElUpdated` callback that changes the target and its children, a nested LiveView under a parent lock (kept, updated, destroyed once), a rejoin while updates wait behind a lock, 300 lock/update/ack cycles on one view, a `loading` selector of the parent that locks an element of a child LiveView, a lock outside of any LiveView, and the order of hook `updated`, `phx:undo-lock` and `push_event` dispatch for a reply diff.

## Blockers

None.

## Non-blockers

### 1. Updates are about 2.2–2.5 times slower while any element of the view is locked

While a lock is pending and another diff arrives, `View.update` creates a `ViewClone` of the whole view (`view_clone.ts:44`), morphs the copy and then replays every visited element with `ClonePatch`. `main` cloned only the locked subtree.

Headless Chromium, synthetic view, one unrelated button locked. The bundle is built with esbuild from the sources, and each number is one run after a warm-up. In the plain views every update changes one text. In the stream views the updates alternate between one text change and one appended row.

| View | `main` | Branch, no lock | Branch, first update under lock | Branch, later updates under lock |
| --- | --- | --- | --- | --- |
| 23,000 elements, plain HTML | 39 ms | 39 ms | 101 ms | 85–87 ms |
| 115,000 elements, plain HTML | 195 ms | 195 ms | 615 ms | 474–480 ms |
| 23,000 elements, 1,000 stream rows | 6.5 ms | 6.8 ms | 24 ms | 7–8 ms |
| 115,000 elements, 5,000 stream rows | 31 ms | 32 ms | 149 ms | 38–52 ms |

The path without locks shows no measurable difference. The usual click and reply sequence is not affected, because `undoRefs` releases the lock before the reply diff is applied (`view.ts:2026`). The cost applies to diffs that arrive while another event is pending, for example server pushes during a slow event or overlapping `phx-change` events.

### 2. Each new stream row scans the whole view for its ID, and once more for every descendant with an ID

`findScopedById` (`dom_patch.ts:184`) falls back to `view.el.querySelectorAll('[id="…"]')` when `document.getElementById` returns nothing. That is the normal case for a new row. `takeStreamRestorable` (`dom_patch.ts:313`) calls it for the row, and `restoreStreamDescendants` (`dom_patch.ts:413`) calls it for every descendant that has an ID.

Measurements:

- jsdom, 4,000 existing rows, 100 new rows with two nested IDs: 300 scans, 2,024 ms on the branch and 40 ms on `main`.
- Chromium, 5,000 existing rows (115,000 elements), 200 new rows with three nested IDs: 39.8 ms on the branch and 36.1 ms on `main`. Chromium answers `[id="x"]` without a traversal (0.0005 ms per call on 115,000 elements; `[title="x"]` takes 0.37 ms).
- Firefox and Safari: not measured. Headless Firefox did not start in the sandbox.

If Firefox or Safari traverse for `[id="x"]`, a bulk insert into a large view costs rows × view size. I could not confirm or rule this out.

Suggested change: when `document.getElementById` returns `null`, skip `searchRoot(view.el)`. In the path without a copy, `view.el` is connected, so the document lookup already covers it. Only detached portal wrappers need a search in that case.

### 3. In a stream container with a non-stream child, `limit` and a positive `at` now count stream items only

On `main`, an empty-state child counted toward a limit (and could be evicted by it) and took an index slot for `at: N`. On the branch it stays after the stream items and is ignored by both. The comments in `stream.ts` describe this as intended.

Comparison of 600 random sessions without locks (`cmp_stream_semantics_test.ts`):

| Container | Sessions | Same as `main` |
| --- | --- | --- |
| Stream items only, one operation per diff | 150 | 150 |
| Stream items only, several operations per diff | 150 | 149 |
| With an `#empty` child, one operation per diff | 150 | 69 |
| With an `#empty` child, several operations per diff | 150 | 46 |

All differences with the `#empty` child come from the limit or index rule above. The one difference without it: a diff that inserts `n11` with `limit: -4` and updates the existing `n8`. `main` drops `n8`, the branch appends it. The branch result follows the order of the operations.

This is a visible change for apps that render an empty state inside the stream container. It should be in the changelog.

### 4. A LiveView whose root element is detached shows updates only after the next diff or ack

`View.update` creates a copy when `this.el` is not connected (`view.ts:1057`), and `patchFromClone` returns early (`view.ts:1302`). `main` patched the detached element directly. If other code re-attaches the element, the page stays stale until the next update or ack. Probe: `p7`, "a detached root element is patched again once it is back" (page shows `a`, the server sent `b`; the next diff shows `c`).

This only matters for code that detaches a LiveView root for a longer time. Parked child LiveViews are flushed by the parent.

### 5. Re-adding an element while its `phx-remove` transition runs behaves differently with and without a lock

Without a lock, morphdom reuses the fading element for the new one, and the element is removed when the transition ends. The page then lacks an element that the server renders. `main` behaves the same (`cmp_phx_remove_test.ts`: both show `[again]` during the fade and `[]` after it). With a lock in the view, the copy drops fading elements, so the branch creates a new element and the result is correct.

This is not a regression. The branch already handles the case for stream rows in both paths.

### 6. A focused input that is itself locked no longer gets attribute updates before the unlock

On `main`, `maybeCloneLockedElement` returned the live element for a focused form element, so `mergeFocusedInput` merged attributes other than `value` right away. On the branch every change to a locked element waits for the unlock. The value is preserved in both. I found this by reading and did not write a probe. It needs an input that is locked without a locked form around it, for example `phx-keyup` on an input outside of a form.

### 7. `View.destroy()` keeps `this.clone`

`undoRefs` collects the views with a copy before it runs the update (`view.ts:2088`). If that update destroys one of them and its element is still connected, `patchFromClone` runs on a destroyed view (`view.ts:2116`). I did not reproduce a visible effect. Setting `this.clone = null` in `destroy()` would rule it out.

## Checked by reading, no finding

- `ElementRef.release` and `dispatchUndoEvents` keep the conditions of the former `maybeUndo`. The undo events use the refs read before the release. `ElementRef.onUnlock` (auto upload) still gets its event after the patch.
- `ComponentPlaces.detach` removes components during `onBeforeNodeDiscarded`. They stay in morphdom's key lookup, so morphdom or `take` can still reuse them, and `finish` destroys the rest once.
- `classifyDeadCIDs`: the fast path matches `main`. The slow path only keeps a CID alive that is placed, anchored on an ignored element or template, or reachable in `Rendered` from the view root or a placed component.
- `ClonePatch.patchChildren` produces the right order for all permutations I traced, and moves only what changed.
- `Rendered`: magic IDs are now assigned without change tracking, and a root is not skipped when a LiveComponent inside it was rendered for the diff. Both only reduce skips.
- `destroyViewByEl` only destroys a view if the discarded element is the element of that view.
- No reference to the removed `undoElRef`, `maybeUndo` or the private `data-phx-ref-lock` clone is left in `assets/js`.

## Not covered

- No Playwright e2e run. It needs a built bundle in `priv/static`, which is tracked.
- No timing in Firefox or Safari (see finding 2).
- Uploads, live navigation and form recovery: reading only.
- A single Jest process that ran 3,000 fuzz sessions ran out of memory at 4 GB. 500 sessions per process work, and 300 lock/update/ack cycles on one view leave no copy, DOM nodes or CID tracking behind (`p8`). I did not compare this with `main`. Each session creates a new `LiveSocket` with window listeners, which is the likely cause.

## Probes

Directory: `.workspace/lock-issues/blind-r2-fable-probes/`

| File | Content |
| --- | --- |
| `fuzz_more_test.ts` | Branch harness on other seeds (`FUZZ_SEED`, `FUZZ_RUNS`, `FUZZ_LENGTH`) |
| `server2.ts`, `server3.ts`, `fuzzlib.ts` | Server model with portals and hooks; `server3` adds `phx-remove` to stream rows |
| `p5_portal_fuzz_test.ts`, `p10_invariants_fuzz_test.ts` | Locked run against unlocked run |
| `p6_portal_cids_fuzz_test.ts` | Component reports against the server model |
| `p9_remove_fuzz_test.ts` | Same as `p5` with `phx-remove` and fake timers |
| `p11_mutation_check_test.ts` | Fails on purpose, shows that `p5` detects lost updates |
| `p1`, `p4`, `p7`, `p8` | Fixed scenarios |
| `cmp_*_test.ts`, `jest.main.config.mjs`, `jest.branch.config.mjs`, `_main/` | Same probe against `main` and the branch |
| `bench/entry.js`, `bench/entry2.js` | Chromium benchmarks for findings 1 and 2 |

Run a probe:

```sh
npx jest --coverage=false --rootDir . --roots .workspace/lock-issues/blind-r2-fable-probes \
  --testRegex 'blind-r2-fable-probes/p5_.*_test\.ts$'
```

Run a comparison against `main`:

```sh
npx jest --config .workspace/lock-issues/blind-r2-fable-probes/jest.main.config.mjs -t "stream append cost"
npx jest --config .workspace/lock-issues/blind-r2-fable-probes/jest.branch.config.mjs -t "stream append cost"
```
