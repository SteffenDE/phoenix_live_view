# Round 2 review of streams and linked view clones

**Request changes on both branches.** The stream base can delete the destination of a valid transfer and still misses server cleanup inside portal templates. The linked branch inherits both problems. Its H5 policy can break the next unrelated render, and its direct patch path can restart a nested LiveView on a continuous move. I would fix those four before merging. The fading-component case below also needs a regression test, with a separate check of real transition scheduling.

Reviewed 2026-12-21 against [guarantees.md](guarantees.md), [the first Codex review](review-codex.md), [the first Claude review](review-claude.md) and [the summary](summary.md). Main is `128963a8`, base is `sd-stream-fixes` at `5e9bc383`, HEAD is `sd-view-clone-links-streams` at `2a2b2e79`. I also compared selected probes with pre-fix HEAD `45814b0f`. Source locations below are in HEAD under `assets/js/phoenix_live_view/` unless specified.

## 1. H5 can make unrelated updates throw after cleanup

**Blocker on HEAD. Regression from main and base.** See `view.ts:3150–3176, 3225–3283` and `rendered.js:330–332, 396–405, 481–556`. This changes my assessment of the proposed lifetime trade-off.

Use a root with an ignored region and a separate counter. No locks, transitions or moves. Each line is a separate synthetic diff.

```js
{0:"", 1:"0", s:['<div id="ig" phx-update="ignore">','</div><p id="count">','</p>']}
{0:1, c:{1:{0:"init",r:1,s:['<p id="hidden">','</p>']}}}
{c:{1:{0:"edited"}}}
// Let cids_will_destroy([1]) succeed and cids_destroyed return {cids:[1]}.
{1:"1"}
```

The second update leaves the ignored DOM empty as intended. The third, e.g. a component-only edit, sends both destruction messages in my successful-reply harness. After pruning, the counter update throws **Cannot continue render due to missing component: 1**. The count stays 0. Main and base send no reports and reach 1. Pre-fix HEAD also throws. No server update has removed the reference at root dynamic 0.

The reply is a simulation of a valid outcome. With no intervening render, the server marks the requested CID and deletes it on confirmation (`lib/phoenix_live_view/channel.ex:175–188,235–244,1708–1714`, `diff.ex:340–368`). The client deletes the component body, but the retained template still needs it. Rendering walks dynamics before applying the root skip optimization. A future parent rerender that happens to recreate the component cannot protect this earlier counter update.

**Recommendation.** Keep C6's repeated reports for known removals, including children and edits racing the second reply. Require evidence of removal or discarded work before starting cleanup for a previously unreported absent CID. Track that evidence across both reply phases, since the current report token is consumed before the second reply. Protect references still needed by the retained render tree. Test the above through both replies and an unrelated render alongside the genuine C6 race. A changelog entry alone is insufficient.

## 2. Destination-first transfer in one container loses the row

**Blocker on both branches. Regression from main.** See `stream.ts:78–138,185–243` and `dom_patch.ts:715–748`. This combines the supported shared-container reset case with the continuous transfer rule.

Use one `<div id="a" phx-update="stream">` with two comprehensions in template order 0 then 1. Configure the two streams to generate the same DOM ID for the same item. Initially 0 is empty and 1 alone owns `<p id="i">`. In **one full diff**, delete i from 1 and insert i into 0. The destination renders i, the source renders zero rows. The stream tuples in template order are `["0",[["i",-1,null,false]],[]]` and `["1",[],["i"]]`. There is only one item in every completed server state. No lock is needed.

Both branches end with **[]** instead of **[i]**. An unrelated button lock followed by an empty ack gives the same result. Main retains i in both controls. The simulator processes the destination first, treats i as an existing update and assigns ref 0, then deletes by ID irrespective of its new owner. The DOM walk faithfully discards it. Simply ignoring the stale delete can still leave the wrong position when the destination specifies `:at`.

Resolve outgoing ownership before applying destination placement for cross-ref transfers. Preserve same-ref delete/reinsert, reset, limit and update-only semantics. Test both comprehension orders with a surviving sibling, a nontrivial index and subsequent resets of each ref. The direct skipped-component ref fix (#2) works across separate containers but cannot fix a simulation that drops the ID.

## 3. Eviction still leaks a CID inside a portal

**Cleanup blocker on both branches.** See `dom_patch.ts:740–750,984–998`, `view.ts:790–815,1076–1084,1158–1172,1237–1252` and base `dom_patch.ts:682–689,866–873`.

Start with an empty outer stream and an existing target `#target`. In one full diff append i containing CID 1, then j with limit -1. CID 1 renders the following, with CID 2 as the paragraph.

```html
<div id="wrap">
  <template id="tmpl" data-phx-portal="#target">
    <div id="content"><p id="hooked">content</p></div>
  </template>
</div>
```

Only j should survive and both CIDs should be reclaimed. With and without an unrelated lock, both branches send **[1]** in each phase. After the simulated successful second reply, `Object.keys(view.rendered.get().c)` is **["2"]**. Main has a different incomplete result, reporting only 2 and retaining 1. No further edit is required. The server deletes the explicit CIDs individually, so deleting 1 does not recursively collect 2.

The new unconsumed-operation sweep fixes the nested stream example in #4. Here CID 2 is ordinary portal content. Descendant selectors on the discarded row never enter `template.content`. Collect CIDs in never-mounted work through portal fragments recursively, including a template that is itself the discarded root. Check final liveness across all destinations. Keep this separate from live hook destruction and avoid counting stale copies in already teleported templates. Add a test that completes both replies and a control where the child survives elsewhere.

## 4. A nested LiveView restarts during a source-first move

**Continuous identity regression on HEAD relative to base and its own locked path.** See `dom_patch.ts:231–260,343–369,725–737,999–1004,1131–1144`, base `dom_patch.ts:232–248`, and `view.ts:1036–1062`.

Use sibling streams a and b. Initially a has `<section id="i"><div id="kid" data-phx-session="s1" data-phx-parent-id="root" data-phx-root-id="root"></div></section>`. In one full update remove i and add section j in b containing the same child root. The row IDs differ, the child's ID and parent LiveView stay fixed. No gap or duplicate child placement. Process a first.

* Base retains the same child element and View. HEAD with an unrelated button locked also retains both through empty ack.
* Unlocked HEAD destroys the original View and registers a new one on a different child element. Main and pre-fix HEAD leave the old View registered against a different element, so registry equality alone gives a false pass.
* In a second probe I used two component stream columns and **the same** hooked section ID i, with no remove attribute, deleting and inserting in one source-first component-only diff. Both branches destroy the child and remount the section hook on the direct path. HEAD with an unrelated lock preserves both. This is a synthetic atomic diff, not two send_update calls.

The index records descendants, but HEAD accepts staged nodes only when they have no parent element. A nested child still has its detached section as parent. Base checks connectivity instead. The new #7 cleanup correctly destroys what remains, making missed claims consequential. Across sibling patches only pending transitions are shared. Ordinary staged rows and their discard decisions still end with each patch.

Scope staged reuse to the detached tree being discarded, allowing descendants while excluding nodes already claimed elsewhere. Account for inert portal fragments. For sibling patches, give ordinary transfers the same diff-wide claim window as pending removes. Preserve #7 cleanup for genuine deletions. Assert the original View, its actual `el`, and a later child update. The tests here establish client teardown and identity, not server process timing.

## 5. B3/H2 still lose a fading direct component row

**Conditional regression on HEAD.** See `component_places.ts:24–66`, `dom_patch.ts:199–214,245–246,799–810,1145–1164` and `live_socket.ts:1023–1049`.

Make CID 1 the entire row `<p id="i" phx-hook="Hook" phx-remove="[]">hi</p>` in a. Hold the transition callback, delete i, then insert unchanged CID 1 as i in b in a later diff. Test unlocked and with x locked before deletion and acknowledged after insertion. Finish the callback last. There is a genuine gap, so a fresh mount is acceptable.

HEAD shows i in b before completion, then **b becomes empty**, the hook is destroyed and [1] is reported. Pre-fix HEAD retained i in the unlocked case. Main loses it. Base leaves an empty skip shell in b. Plain rows survive the same test on the new branches.

The first candidate from `places.take` bypasses the fading check. The new cancellation logic only clears markers queued in this diff. The earlier callback therefore removes the reclaimed live component. Skipping adoption alone also needs a full body in place of a skip stub. Check eligibility before deciding to skip content or taking an existing component, including links to a fading subtree. Preserve same-diff claims before transitions start.

These probes force overlap by holding the callback and calling update directly. Blocking transitions normally queue channel patches. I did not establish ordinary delivery in this order or run a real CSS hide. Treat this as a hole in the tested H2 model, separate from the unconditional blockers. Even the passing plain-row path can expose two IDs during a forced fade.

## 6. Lock-duration retention and remaining lookup costs

* **H6 is fixed for moved, partially fixed for visited.** `view_clone.ts:29–36,71–74`, `dom_patch.ts:729`, `clone_patch.ts:73–85`. Lock a with one stable row. For 20 distinct IDs, insert `<div id="tN"><span>test</span></div>`, update it, then delete it, each in a separate diff. HEAD retains **21** visited nodes versus **41** on pre-fix HEAD. The root deletion leaves the visited span retaining its detached row. The next collection walks it again. The final ack releases this clone. This is growth during a long lock, not proof of permanent retention. Prune unreachable visits while preserving pending components, portals and genuine parked work.
* **P1 improves the common path.** On HEAD the existing warm-clone probes counted 7 combined selector-all calls for 300 inserts into 3,000 rows and 6 element calls for 200 inserts with ID-bearing descendants into 2,000. But adding just an ordinary `<template id="t">hello</template>` in the view caused **103** element queries for `template[data-phx-portal]` during 100 fresh inserts with an unrelated lock. `view_clone.ts:134–147` calls roots on each miss whenever any template exists. Cache the portal roots per pass with invalidation when templates change. Adoption also still scans parked roots on misses (`view_clone.ts:237–264`).
* **P2 fixed in the measured loop.** With 600 pending removals, the first and second locked updates made 16 and 8 element selector-all calls. `view.ts:1183–1193` batches membership. The single-CID path is reasonable. `DOM.findExistingParentCIDs` still scans per changed CID.
* **P4 fixed narrowly.** `view.ts:1290–1294` avoids the empty portal scan. Lock detection and component presence can still scan the document. P3 remains linear in list length for one append. Repeated limited prepends and suffix copies can be quadratic. The Chromium timings in the summary are prior results. These new counts are jsdom observations.

## Round 1 disposition

| Finding | Verdict at the requested revisions |
| --- | --- |
| B1 | Original fade position fixed. Deleting the middle of five held it at index 2 with zero insertBefore calls. A separate replay edge remains below. |
| B2 | Direct base and HEAD, and locked HEAD, each moved only id49 to the front of 50 live rows. With the **base list locked**, unlock still inserted 49 live rows individually, starting with id49 then id0 through id47. Final order correct. Keep this standalone replay cost visible. |
| B3 / H2 | Plain rows pass across lists and HEAD same-list reinsertion. Direct component rows still fail under forced overlap (§5). |
| B4 | Diagnostic added for missing container ID. Invalid markup still loses operations. Debug probes logged errors on both branches. |
| H1 | Fixed. Limit eviction and same-diff prepend give [c1,n1,a1] unlocked, with x locked and after list ack. Explicit repositioning is preferable to moving untouched siblings. |
| H3 / Codex #6 | Original parked child cases fixed on HEAD. No detached mount observed, hook mounted on return and grandchild registered. Component edits and stream deletes covered by the suite. See §4 for a different direct-path failure. |
| H4 | Fixed. Never-mounted eviction did not park a live component. The returning child hook mounted, including in the probe without a fresh CID body. |
| H5 | Reject the deferral. Successful cleanup can break rendering (§1). |
| H6 | WeakSet resolves moved retention. Descendant visits still accumulate (§6). |
| Codex #1 | Fixed on both. Component-only p to article preserved ref 0 and the next explicit delete cleared the list, including with a locked then acknowledged. |
| Codex #2 | Fixed on HEAD for the original skipped move. Structural ref sync runs independently of the content patch. The suite checks subsequent reset. See §2 for shared containers. |
| Codex #3 | Original source-first phx-remove transfer fixed on HEAD. The test checks card identity, hook and retained comment. Sharing only pending removes leaves the ordinary sibling case in §4. |
| Codex #4 | Original unconsumed nested stream now reports both CIDs. Portal content still escapes (§3). |
| Codex #5 | Reproduced on both. See below. |
| Codex #7 | Original wrapper deletion and transition cleanup now destroy both child views. Missed transfers must be resolved before teardown (§4). |
| Codex #8 | Reconfirmed. After locking a, appending k, checking untouched j and acknowledging, main and base clear j. HEAD preserves it. |
| P1 / P2 / P4 | Common cases improved, with qualifications in §6. |

### Codex #5 and replay ordering

With two mutually exclusive filters over ref 0, move p#i from locked a to article#i in free b in one diff without explicit delete. Both branches expose [i] in **each** list until empty ack, then only b. Main keeps both after ack. This violates the agreed intermediate uniqueness rule even though no continuity of incompatible elements is required. A selector can target the stale source during the lock. I would keep this as an explicit exception requiring agreement if shipping, lower priority than persistent loss or crashes. First explore retiring the displaced incompatible source when publishing the replacement, consistent with the source-lock move rule. A general cross-tree deferral system seems disproportionate for this case.

There is also a small B1-adjacent ordering error. Lock a=[i,j], append k while locked, then insert a client-only non-stream ghost between i and j before ack. HEAD settles at [i,k,ghost,j], so even the stream subsequence is wrong. Base and main yield [i,ghost,j,k]. `clone_patch.ts:173–229` uses the first non-stream child as an append anchor, unlike the new trailing-only direct walk. The ghost itself has no public persistence guarantee. The replay should still preserve i,j,k. Share the anchor rule and test edits made after cloning.

## Complexity and verification

The simulator's repositioned set, the unmounted/live distinction, batch CID sets and the early portal return each address a concrete invariant. Keep them. The largest remaining maintenance cost is having different rules for the same operation across direct patch, sibling patches and replay. Consolidate placement eligibility, stream anchors and the point where a diff commits cleanup. Avoid adding another general queue. The eight-pass cutoff in `dom_patch.ts:961` (base 840) still silently stops progressing work. Reporting all leftovers as discarded is only safe if none is reachable. Distinguish no progress from depth exhaustion. The reset-under-ignore comment is corrected, but explicit deletes remain an exception, and repeated insert options still prefer the earliest options. These are compatibility decisions. The 4212 browser assertion could require exactly the intended moved row, since checking for any move permits unnecessary sibling moves.

* Ran `npx tsc --noEmit` and `npx jest --runInBand --coverage=false --reporters=default` on HEAD. **37 suites, 802 tests passed**. Diff whitespace checks passed for main to base, base to HEAD and main to HEAD.
* Used temporary ignored Jest files and read-only git archive snapshots with imports mapped to the requested sources. All 23 stream-fixes tests passed against base sources using the current test harness. Re-ran selected Round 1 probes and additional comparison cases. Probe output was inspected directly. Some probes log observations without asserting expectations. For example, the old T14 probe logs an extra p1 but uses the same opaque ref for different inner operation lists. I did not count that as a valid independent-stream failure.
* All new traces use synthetic client diffs and jsdom. Cleanup probes supplied successful promises with the requested deletion lists and inspected the next render or retained CIDs. No live Elixir server, Chromium, Playwright, real transition timing or full independent fuzz rerun. No inference of state loss rests solely on an initial destruction report. Tracked files and branch were unchanged.
