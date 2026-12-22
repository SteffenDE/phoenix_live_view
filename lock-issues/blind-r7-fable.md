# Blind review R7 (Fable): `sd-view-clone-links-streams` at `ab4f5de4`

Date: 2026-12-22. Scope: `git diff main...HEAD -- assets/js/`. I did not read anything in `.workspace/` other than my own probe directory.

## Verdict

One confirmed regression against `main` that I recommend fixing before release (CID lifecycle, finding B1). Everything else I found is a non-blocker.

The page content, element identity, focus and typed text matched `main` in every differential run without locks. The lock fuzzer found one model mismatch in 3,200 new sessions; it is transient and converges.

## Confirmed release blockers

### B1. `cids_destroyed` is never sent while diffs for a removed component keep arriving

**Severity:** medium. It is a regression against `main`, it has no upper bound on duration, and the trigger is a common pattern.

**Trigger:** a LiveComponent is removed from the template, and the server keeps sending diffs for it (for example `send_update/3` from a timer or PubSub handler) at an interval shorter than the `cids_will_destroy` round trip. The component stays alive on the server until `cids_destroyed`, so the server keeps rendering it.

**What happens on HEAD:**

1. `View.update` passes every CID of the diff to `withRemovalBatch` as a removal candidate (`view.ts:1181`, `view.ts:1269`).
2. The CID has no placement and is not reachable in `Rendered`, so `classifyDeadCIDs` returns it as dead.
3. `pushDeadComponents` sends another `cids_will_destroy` and stores a new token in `destroyReports` (`view.ts:3933`).
4. The reply to the earlier `cids_will_destroy` finds a newer token and does nothing (`view.ts:3945`).

Each diff restarts the handshake. `cids_destroyed` is only sent once no diff for that CID arrives for one full round trip.

**Effect:** the server component is not destroyed while the updates continue. The server renders and sends a diff for every update, and the client answers each one with an extra `cids_will_destroy`. If the parent renders the component again later, it is not mounted fresh.

**On `main`:** the first reply sends `cids_destroyed`. A diff for a CID without a DOM element is ignored.

**Reproduction** (`cid_starve_probe.ts`, same script against both trees):

```
main: push cids_will_destroy [1]
      push cids_destroyed [1]            <- after the first reply

HEAD: push cids_will_destroy [1]
      push cids_will_destroy [1]         <- repeated for each of 5 diffs
      ...
      after tick 4: destroyed sent=false
      push cids_destroyed [1]            <- only after the diffs stop
```

**Why the existing tests miss it:** the fuzz server answers CID messages only on `cids` steps and drains all replies at the end of a session, so a late `cids_destroyed` still passes the `components` check.

**Fix direction:** a CID that is a candidate only because the diff mentions it, and that already has a pending report, should not replace the pending token. The #4543 case still needs a new token when the component was placed and removed again. I did not write or test a fix.

## Non-blockers

### N1. A diff that arrives during a lock copies the whole view

`View.update` creates a `ViewClone` of the complete view DOM when a diff arrives while any element is locked (`view.ts:1172`). The copy is dropped when the last lock is released, so the next lock window pays again. `main` only cloned the locked element.

The normal event cycle is not affected, because the reply releases the lock before its diff is applied. Overlapping events share one copy.

Chromium, 2026-12-22, synthetic page (stream table plus components), 100 iterations per row, best of 2 runs, times in ms:

| Case | 12.8k nodes `main` | 12.8k nodes HEAD | 62k nodes `main` | 62k nodes HEAD |
| --- | --- | --- | --- | --- |
| Join | 19.8 | 25.1 | 68.8 | 91.6 |
| Text update, no lock | 397 | 189 | 1916 | 700 |
| Component-only update, no lock | 2.7 | 4.0 | 3.4 | 4.1 |
| Stream append, no lock | 372 | 235 | 1768 | 954 |
| Lock, reply | 422 | 183 | 1931 | 735 |
| Overlapping locks, one burst | 424 | 308 | 1931 | 1326 |
| Lock, view diff while locked, reply | 860 | 1510 | 3790 | 8361 |
| Lock, component diff while locked, reply | 441 | 1193 | 1872 | 6821 |
| Lock, stream append while locked, reply | 903 | 1631 | 3680 | 11366 |

HEAD is about 2x faster than `main` without locks. With a server push inside a lock window, one cycle costs about 7 ms more at 12.8k nodes and 45 to 75 ms more at 62k nodes. I do not consider this severe. Apps with frequent server pushes and very large pages will notice it.

### N2. Lock fuzzer: one `page with locks` mismatch (seed 90010, length 40)

Minimal session:

```
lock parent; lock outer
view: remove b
view: move parent -> other[1]
lock b
view: move parent -> inner[0]
view: move b -> inner[2]
component b: assign text
```

After `parent` and `outer` are acknowledged, the page shows `b` with its old text until the lock of `b` is acknowledged. The model expects the lock of `b` to end when `b` left the page with no placement on the server. The client kept the locked element inside the parked `parent` and reused it.

The page is correct after the last acknowledgement, and no other check failed. This matches the documented case "an element locked while still visible keeps its lock when it returns", so I read it as a model edge case.

### N3. Repeated `cids_will_destroy` messages

Same cause as B1, without starvation. In 1,500 sessions without locks, HEAD sent 1,175 CID messages and `main` sent 980. In 10 of these sessions HEAD sent no `cids_destroyed` for a CID that `main` destroyed, because the server rendered the component again before the last report resolved. No component leaked in either tree at the end of a session.

### N4. Behavior changes against `main` that look intended

- **Stream limits count only stream items.** `main` counted a non-stream child (an empty-state row) towards the limit and could delete it. HEAD keeps it and keeps the correct number of items.
- **`mounted` order for stream inserts with `at`.** HEAD mounts hooks in DOM order, `main` in insert order. Join and plain appends are unchanged.
- **Unchanged components are left untouched** when they move or when the view is patched. In the differential run HEAD never lost client-side state that `main` kept, and kept more in 7,004 element/step pairs.

## What I ran

All runs on 2026-12-22.

| Check | Scope | Result |
| --- | --- | --- |
| `npx jest` | 40 suites, 950 tests | pass |
| Lock fuzzer, all 6 checks | seeds 501 to 1500, length 15 | pass |
| Lock fuzzer, all 6 checks | seeds 1501 to 2500, length 25 | pass |
| Lock fuzzer, all 6 checks | seeds 90001 to 91200, length 40 | 1 failure (N2) |
| Differential trace, no locks, HEAD against `main` | seeds 1 to 1500, length 20 | HTML, focus, input value and thrown errors identical at every step; CID messages differ (B1, N3) |
| Hand-built scenarios, HEAD against `main` | 9 scenarios: streams with hooks and limits, keyed hook moves, components, `phx-update="ignore"`, locked form, append/prepend, portal, stream in a component, select | identical except N3 and N4 |
| CID starvation probe | 1 scenario | fails on HEAD, passes on `main` (B1) |
| Chromium timing | 2 page sizes | see N1 |

A first fuzz run over seeds 501 to 3500 ran out of heap. The cause was my probe config (`LV_VSN` mismatch made every session log a warning that Jest buffered), not the client. I fixed the config and reran in smaller ranges.

## Not covered

- I read `view_clone.ts`, `clone_patch.ts`, `component_places.ts`, the diffs of `view.ts`, `rendered.js`, `element_ref.ts`, `live_socket.ts`, the first 200 lines of `stream.ts`, and about half of `dom_patch.ts`. I did not read the `dom.ts` diff, the stream simulator, or the rest of `dom_patch.ts`.
- Child and sticky LiveViews, portals under locks, `phx-remove` transitions, uploads and form recovery were only exercised by the existing unit tests.
- I did not run the Playwright e2e suite or the Elixir tests.
- The timing page is synthetic. I did not measure a sustained series of updates under one long-lived lock in Chromium.
- The review took longer than the 15 minutes requested.

## Probes

Directory: `/Users/steffen/oss/phoenix_live_view/.workspace/lock-issues/blind-r7-fable-probes/`

| File | Purpose |
| --- | --- |
| `jest.config.mjs` | Probe config. `LV_TREE` selects the source tree; default is the repository. |
| `main-tree/` | `git archive main` extract of `assets/js` for differential runs. |
| `cid_starve_probe.ts` | B1 reproduction. Output in `starve-head.txt` and `starve-main.txt`. |
| `fuzz_probe.ts` | Existing lock fuzzer with `FUZZ_SEED`, `FUZZ_RUNS`, `FUZZ_LEN`; prints a minimal session per failing check. |
| `session_copy.ts`, `diff_probe.ts`, `cmp*.mjs` | No-lock trace and comparison scripts. |
| `scen_probe.ts` | Hand-built scenarios. Output in `scen-head.json` and `scen-main.json`. |
| `perf_entry.ts`, `perf_run.mjs` | Chromium timing. Bundle with `_build/esbuild-darwin-arm64` first. |
| `perf_probe.ts` | jsdom timing. The numbers are not reliable; use the Chromium run. |

I deleted the two 22 MB trace files and the two esbuild bundles after use. The commands below recreate them.

```sh
cd /Users/steffen/oss/phoenix_live_view
P=$PWD/.workspace/lock-issues/blind-r7-fable-probes

# B1
TRACE_OUT=$P/starve-head.txt npx jest -c $P/jest.config.mjs cid_starve_probe
LV_TREE=$P/main-tree TRACE_OUT=$P/starve-main.txt npx jest -c $P/jest.config.mjs cid_starve_probe

# N2
FUZZ_RUNS=1 FUZZ_SEED=90010 FUZZ_LEN=40 npx jest -c $P/jest.config.mjs fuzz_probe

# differential trace
TRACE_OUT=$P/trace-head.json npx jest -c $P/jest.config.mjs diff_probe
LV_TREE=$P/main-tree TRACE_OUT=$P/trace-main.json npx jest -c $P/jest.config.mjs diff_probe
(cd $P && node cmp3.mjs && node cmp5.mjs)

# Chromium timing
for t in head main; do
  tree=$PWD; [ $t = main ] && tree=$P/main-tree
  _build/esbuild-darwin-arm64 $P/perf_entry.ts --bundle --format=iife --outfile=$P/perf-$t.js \
    --alias:phoenix_live_view=$tree/assets/js/phoenix_live_view --define:LV_VSN='"0.0.0"'
done
node $P/perf_run.mjs
```
