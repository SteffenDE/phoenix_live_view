# Independent review of sd-view-clone-links-streams

**Recommendation — hold release.** I found two clear regressions against main that I would block on, plus two reproducible lifecycle failures in the new parking and eviction paths. Main also fails those lifecycle scenarios, so they are separated below.

Reviewed the 12 files in `git diff main...HEAD -- assets/js/` at baa40b42, merge base and main 128963a8. All source references below are under `assets/js/phoenix_live_view/`.

## Confirmed release blockers

### 1. Switching a keyed list to streaming duplicates row IDs and LiveComponents

**High correctness impact.** See `dom_patch.ts:612–623, 980–1006, 1092–1100` and `component_places.ts:take`.

Render a regular `<ul id="s"><li id="a">old</li></ul>`. Switch the same ul to `phx-update="stream"` and reset with a and b. Both renders have unique IDs. HEAD produces **a, b, a**. Deleting a then leaves **b, a** with the stale pre-stream row. When a is LiveComponent 1, the switch leaves two elements with the same DOM ID and CID. All three variants fail with and without an unrelated button lock, including after ack. All six pass on main.

Extraction removes incoming rows before morphdom. By the children callback, morphdom has set the stream attribute and the empty incoming container skips reconciliation. The original a has no stream ref, so applyStream excludes it from liveMap. It is already inside the destination, which also excludes it from reuse through takeStreamRestorable and ComponentPlaces.take. The inserted copy gets the ref and subsequent deletes miss the original.

Reconcile existing direct children matching incoming IDs when entering stream mode. Transfer membership and morph the surviving node once. Preserve legitimate non-stream siblings and verify hook identity, CID count and deletion. Probe names are `stream mode`, `conditional stream reset` and `stream mode with CID`.

### 2. A lock makes bulk LiveComponent appends issue one document search per new CID

**High performance impact on populated streams.** See `clone_patch.ts:336`, `view_clone.ts:461–478` and `dom.ts:106–117`.

Start with N existing LiveComponent rows, hold a sibling button lock, append N new component rows in one update, then acknowledge. Each new root misses the ID and magic lookups and findLiveStale falls through to DOM.findComponent. Every new CID generates a distinct document.querySelector miss. Timing in headless Chromium on this machine, milliseconds for update plus ack, excluding initial population. Both branches produced exactly 2N rows.

| N | main locked | HEAD unlocked | HEAD locked | HEAD time inside document.querySelector |
|---:|---:|---:|---:|---:|
| 500 | 5 | 7 | 22 | 6 |
| 2,000 | 24 | 33 | 139 | 83 |
| 4,000 | 69 | 80 | 462 | 330 |
| 6,000 | 157 | 173 | 1,016 | 754 |

HEAD locked made exactly N document.querySelector calls. Both controls made zero. The lookup cost quadrupled on doubling from 2,000 to 4,000. The one-second stall is a stress case. These are individual instrumented timings, not production latency estimates. A separate control with plain spans in place of existing components took only 1–2 ms in selectors at 2,000, so populated component lists matter.

Build a lazy per-replay CID index alongside liveMagicIndex, preserving view ownership, fading and stale-node checks. Add a selector-count regression test using actual component rows. The existing id-less function-component test only counts data-phx-id queries.

## Confirmed lifecycle failures with failing main baselines

I would also fix these before shipping the corresponding lifecycle changes. Neither case was a passing flow on main.

### 3. Evicting a direct child LiveView on initial join leaves a pending view that blocks reinsertion

`view.ts:589–613, 667–679, 712–723, 1013–1030`, `live_socket.ts:1147–1161`. Probe `initial child eviction direct true`.

Start with two dead-rendered rows a and b, each itself a child LiveView. The connected join sends both with limit -1. Deliver both child join replies. Only b appears, correctly. On HEAD, child a remains registered, pending and bound to the detached join fragment. Insert a again via an ordinary diff. The new page node differs from getChildById("a").el and no fresh join starts. Main throws during initial join because a is absent. HEAD passes when each child is wrapped inside a stream row. Ordinary post-join eviction and reinsertion pass on both branches.

The unmountedDiscarded cleanup searches descendants only. When the discarded row itself is the child, the separately parsed server element lacks the client root binding and is not the fragment node owned by the child. destroyViewByEl cannot resolve it. The deferred join then waits as though the child were parked. Include the discarded root in the detached-child lookup and guard against destroying a surviving or legitimately parked instance.

### 4. Sticky views parked by nested owners or inside detached portals become blank after navigation

`live_socket.ts:905–919, 972–1006`, `view.ts:292–299, 1251–1259`. Probes `sticky navigation` and `sticky child owner removed`.

Mount a sticky playing “playing” inside a child LiveView. Lock the child's destination section and move the sticky into it. While it is parked, replaceMain and join a destination rendering the same sticky ID. The destination is empty. The old sticky is still registered, alive and disconnected, so joinRootViews skips the new element. The same result occurs with a sticky in a portal whose target disappears before navigation. Visible stickies and stickies parked directly by main both pass on HEAD. Removing the child owner without navigation and later rendering the sticky ID also leaves the old disconnected registration.

replaceMain collects document stickies and only main's parked elements. It misses descendant owners and detached portal roots. Collect surviving sticky roots across the outgoing view tree before destruction. On actual owner removal, retire abandoned sticky registrations unless claimed for navigation. Main also loses the nested sticky and throws on the missing portal target. The tests stub channel joins and use the real view join and replaceMain callbacks.

## Non-blockers

- **Callback regression under an unrelated lock.** In `clone_patch.ts:298–306`, a mapped text node is placed from the source even if the callback edited its target nodeValue. With `onBeforeElUpdated` setting `to.firstChild.nodeValue = "changed"` on a text-only div, HEAD shows the server value “new” and main shows “changed”. Probe `callback modifies text`. Honor target text changes during placement. A separate hide/show-hook control passed.
- **Changing the stream container tag** from ul to ol while sending only a new row loses omitted rows on both branches. Replacing the list element is a distinct case from blocker 1. Resending membership is appropriate when changing the container.
- **Changing a portal wrapper ID while retaining the template ID** leaves two wrappers on both branches. The standard Phoenix.Component.portal helper derives the wrapper ID from the source ID, so this synthetic case does not represent normal helper output.
- I found no additional confirmed blocker in the exercised hook transfers, row tag replacements, portal target reparenting, or CID destruction tests. That is limited to the cases reviewed and run.

## Verification and reproduction

- Repository Jest suite against source, coverage disabled, 4 workers. **40 suites, 918 tests passed**, including the fixed-seed lock model. Source and test TypeScript checks with --noEmit passed. git diff --check passed.
- Isolated archives and probes are in `/tmp/astra.wA70`. Run `sh /tmp/astra.wA70/run` to rerun the 39 differential assertions from probe.ts. HEAD had 15 failing assertions and main 16, including paired lock modes, pre-existing behavior and exploratory expectations. See HEAD.log and main.log for details. These counts are separate from the green repository suite.
- Run `node /tmp/astra.wA70/HEAD/scale.cjs` for the final Chromium comparison. Output columns are N, lock flag, total ms, document query count, query ms and final row count. The archived bench.ts files and temporary bundles use each revision's source. To rebuild those temporary bundles run `sh /tmp/astra.wA70/build3` from the repository root.
- No tracked edits, branch switches, static bundle changes or subagents. No prior workspace reports or probes were read. Full Phoenix/Playwright end-to-end coverage was not run. The browser benchmark used isolated local bundles, and the correctness probes used Jest/jsdom with simulated channels.
