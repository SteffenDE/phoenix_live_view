# Round 5 review of stream fixes and linked view clones

**Request changes on both branches.** Reviewed 2026-12-21 against main `128963a8`. All six targeted Round 4 examples pass. The failures below occur at adjacent lifecycle boundaries.

| Candidate | Merge decision | Highest impact |
| --- | --- | --- |
| Standalone `sd-stream-fixes` at `eab5beec` | Hold | A newly teleported stream loses a wanted CID. The new private-clone path can skip a hook mount, execute a removal command for an invisible row and scan the view once per inserted ID. |
| `sd-view-clone-links-streams` at `064aa750` | Hold | Deleting a parked portal in the unlocking reply leaves its content and child view alive. Changing the portal wrapper during a continuous move can destroy a surviving hook and child view. The standalone private-clone findings do not reproduce on HEAD. |

I read [guarantees](guarantees.md), [summary](summary.md) and both [Codex](review-codex-r4.md) and [Claude](review-claude-r4.md) Round 4 reports. I inspected both requested deltas, `0d320fc0..eab5beec` and `8e8dfe18..064aa750`, and compared the production paths and tests with main and the prior snapshots. File references are relative to `assets/js/phoenix_live_view` at the revision under discussion. Reproductions use synthetic diffs through View, jsdom and a stubbed channel. Each update below is a separate server message unless explicitly combined. No finding requires DOM retention across an unlocked gap.

## 1. HEAD leaves a deleted portal on screen after the last lock clears

**High, new in 064aa750, blocks merge.** Public removal and nested view lifecycle, review requirement for eventual CID cleanup. See `view.ts:1183–1209,1293–1329`, [component and nested view probes](probes-codex-r5/check_test.ts#L71) and [streamed template](probes-codex-r5/r5_test.ts#L70).

1. Render a unique target div, section from containing CID 2 (article host), and empty section to. Host contains a portal template row with a div wrapper and CID 1 (hooked article card). Card contains either a stream with row old or a joined child LiveView.
2. Lock `#to`. Move host from `#from` to `#to` in one full diff `{0:"",1:2}`. Host parks. The external card stays mounted as intended.
3. **In the reply that releases to**, delete host with `{1:""}`. The probe uses `undoRefs(ref,"event",null,()=>update(...))`, the reply ordering in `view.ts:1829–1841`. No other lock or further diff.

The template and host are gone, the copy is released, yet the target still contains card and old. The hook remains mounted. The child variant leaves the joined child alive. Only will [2] is sent. No report for 1 can complete without more work. With a portal template itself as a streamed row, move row from stream 0 to locked stream 1, then delete row in the unlocking reply. The orphan remains with **no** report. Sending that same delete before a separate empty ack leaves the orphan for one patch, then the ack cleans it up.

At 8e8dfe18 the combined reply removes the wrapper, destroys the hook and child and reports both CIDs. Main and base use a different unlock path. With release then delete they tear down prematurely during the move but finish with an empty target in the host case. Main also mishandles the streamed-template variant. The linked predecessor comparison isolates this regression.

The new ordering takes a snapshot of template IDs from all parked roots before separating or deleting obsolete roots. The obsolete host therefore protects its portal for the only cleanup pass. Destroying the host cannot traverse the external wrapper. Keep the early extraction for R4 #4, then reconcile portal ownership against surviving parked roots after pruning. Handle newly extracted survivors and nested portals before releasing the copy. Test both a delete in the reply and a delete followed by an empty reply, with no rescue patch.

## 2. HEAD destroys a moved hook and nested LiveView on portal wrapper replacement

**High, regression against main and base, also at 8e8dfe18.** Continuous move requirement. See `clone_patch.ts:332–374`, [wrapper and child tests](probes-codex-r5/check_test.ts#L71) and [unchanged and removed wrapper controls](probes-codex-r5/more_test.ts#L82).

Start with the same target, a portal in from containing CID 1 and empty to. Lock `#to`. In **one** diff change the portal's container from div to section, empty its slot and place the unchanged article card directly in to. The template ID, wrapper ID and card tag and ID stay stable. This is a supported option of `Phoenix.Component.portal/1` (`lib/phoenix_component.ex:3623–3653`). Ack `#to` with an empty reply.

During the move the hook logs mount, destroy. On ack the same article and old row return, yet getHook(original) is false. In the child variant the original joined View is destroyed. Main and base retain the hook and child. HEAD keeps the hook if the wrapper tag stays the same or if the whole template is removed. Only the portal wrapper needs replacement.

patchPortal assumes all survivors have already moved. Its replaceWith and recursive notifyDiscarded bypass the two R4 #4 paths. Extract wanted descendants before replacing the old wrapper. Avoid parking the obsolete wrapper itself just because the replacement shares its ID. Assert child identity, a child update while parked, hook availability and one live card after ack.

## 3. Base loses the initial stream inside a newly teleported locked subtree

**High, blocks standalone merge, regression against main already at 0d320fc0.** Public stream membership and CID safety. See base `dom_patch.ts:159–170,892–946,1298–1349`, [settled handshake](probes-codex-r5/more_test.ts#L70), [dynamic wrapper](probes-codex-r5/check_test.ts#L71) and [plain rows](probes-codex-r5/r5_test.ts#L99).

Render an empty unique target and an empty section to. Lock `#to`. Render a new portal inside to pointing at target. Its wrapper contains div comments with phx-update stream and one direct hooked p card, CID 1, text details. The operation is `["0",[["card",-1,null,false]],[]]`. Keep will replies pending until after an empty ack of to. Then resolve will and return the requested marked CIDs for destroyed. No intervening render clears the deletion mark.

Before ack base already logs mount, destroy and will [1]. After ack the wrapper and list exist but the list is empty. Base sends destroyed [1] and prunes 1. With two plain li items a,b the result is also empty. Main shares the premature callbacks but displays the rows after ack and cancels phase two in the component case. HEAD mounts once on ack and never reports 1. Base without a lock also passes.

Extraction strips the template's rows. Teleport builds a temporary connected target, so the new isConnected guard permits notifications. The source exists only in the deferred tree, so the document-only source check removes the wrapper. Unlock replays the stripped template. Keep the pending rows in the deferred portal content until its source becomes live, then realize the portal once. Searching regular descendant selectors cannot cross template.content. Cover later delete/reset and a will response before unlock too.

## 4. Base confuses a private clone with a previously mounted stream row

**High, newly exposed by eab5beec.** Public hooks and removal commands. See base `dom_patch.ts:276–310,718–750,766–829,1054–1064,1181–1206` and [both probes](probes-codex-r5/effects_test.ts#L72).

* **Missing mount.** Start with empty section from and empty stream to. Lock from. Create a stream comments in from with direct hooked component card as in §3, without a portal. Next, delete card from comments and insert unchanged CID 1 as card in to in the same diff. Ack from. Both template orders show details in to immediately and after ack, but the hook never mounts and getHook(card) is false. No report. HEAD mounts once. 0d320fc0 lost the original hidden row and reported it, then mounted the destination once. Main mounts on release in source-first order and leaves a skip shell in destination-first order. The same missing mount also occurs on base with an initially existing empty list and a hidden component insert. The [plain non-component control](probes-codex-r5/last_test.ts#L72) mounts once on base.
* **Removal command on a never-visible row.** Lock empty from, insert a new stream containing a hooked p card with phx-remove dispatching gone to a separate live #sink, then delete card before ack. Base fires gone on sink **before ack**, without any mount or destroy. HEAD and 0d320fc0 emit nothing. Main wrongly shows the row after ack but never dispatches gone. The unlocked control on all four logs mount, gone, destroy. This uses the real JS dispatch path, without a mocked transition.

The detached fragment guard handles initial insertion only. The restorable path assumes a prior mount and bypasses added notifications when a hidden node first connects. The delete path schedules removal commands even for detached copies. Track whether the row has ever joined this view's live DOM. Notify on first connection, including nested hooks and child joins, and suppress application removal behavior on private copies while retaining server cleanup.

## 5. Base adds a whole-view lock query per missing row ID

**High performance regression in eab5beec, including pages without locks.** Base `dom_patch.ts:293–300,1084–1157`. [Count probe](probes-codex-r5/r5_test.ts#L91) and [bulk control](probes-codex-r5/last_test.ts#L97).

takeStreamRestorable calls findLiveElement for each new ID. Every document miss now enumerates all locks under the patch root. Appending 100, 400 and 800 fresh rows to equally sized lists issued exactly 100, 400 and 800 root queries for [data-phx-ref-lock] on base, zero on the predecessor and HEAD. With 2,000 unrelated b elements and 2,000 new li rows in one update, a single uninstrumented jsdom run took **1,461 ms** on base, **238 ms** on 0d320fc0, **118 ms** on main and **243 ms** on HEAD. All inserted 2,000. These are illustrative local timings. The query counts establish the scaling issue independently.

Index active private roots once per patch and use an empty fast path. For active roots, index deferred IDs or restrict recursive fallback to unresolved container lookups with separate handling for transfers. Invalidate when nested clones change. Include both locked and unlocked bulk inserts in the performance check.

HEAD has a smaller related cost in `view.ts:3159–3167`. After removing N components behind a locked source, one synthetic batch editing those absent CIDs invokes clone.findComponent N times. With 800 other elements, 800 calls took the whole update from 250 ms on 8e8dfe18 to 460 ms on HEAD. The existing parent lookup also scans per CID. Reuse a single set of copy CIDs for large intersections. This [stress case](probes-codex-r5/check_test.ts#L98) is a performance follow-up, not evidence that separate send_update calls are batched.

## Inherited and timing-sensitive findings

* **Portal under a fading parent.** [Real JS transition probe](probes-codex-r5/edge_test.ts#L72). A div shell with phx-remove JS.transition (25 ms) contains a portal displaying hooked CID 1. Remove shell in one diff. During the transition both are present. After the LiveSocket queue drains, shell is gone but the card remains mounted and no will was sent. Reproduces without locks on all four tested snapshots including main. Also reproduces on HEAD when removal becomes visible on empty ack. The ordinary portal sweep sees the still-fading source, and transition completion only sweeps the physical subtree. Reconcile external wrappers on transition completion. This is a real inherited cleanup issue, separate from §1.
* **Forced overlap only.** [Held transition](probes-codex-r5/r5_test.ts#L79). Remove CID 1 without a lock, start an unrelated lock during its fade, then force a component edit creating child 2 before transition completion. Finish the fade and ack. HEAD reports only 1. dropFading removed the copy before patchClone could record that CID. With the [real blocking transition and queued diff](probes-codex-r5/edge_test.ts#L85), the fade finishes first and HEAD reports [1] then [1,2]. I would not block on the artificial ordering. Base and main miss 2 on that queued control, consistent with inherited C6.
* **Existing destination row and filtered limits.** [Round 4 probes](probes-codex-r5/r4_test.ts#L102) still show main and base losing the hook and old comment on transfer of an unchanged component into an existing stream row. HEAD preserves both with either list, neither or an unrelated element locked. Switching a filtered i into a list already containing j with append and positive limit 1 still leaves i in the source on all three clients. Under per-container transfer semantics the expected lists are empty and [j]. These predate this round.
* I accepted the updated gap policy. The initially empty stream receiving separate a then b while absent yields only b on HEAD, both with and without a locked source. An adopted card keeps its element and hook and re-renders its rows. I did not require retention of earlier stream operations, pre-gap rows or an unlocked removed DOM subtree. A single retained stream op under a new child, ordinary edits on return and stale-report controls passed on HEAD.

## Round 4 verification

| Change | Independent result |
| --- | --- |
| Base private clone lookup and connected notification guard | Original new list shows a,b. Later delete leaves b, including with inner and outer locks acquired in either order and acknowledged oldest first. Component mounts once on release, no will or destroyed, CID 1 retained. See §§3–5 for boundaries. |
| HEAD dropFading | Tracked held-fade tests for unrelated, list and enclosing locks pass. No duplicate b and final a,c,d. Code covers the view and teleported copies. See the forced overlap caveat above. |
| HEAD non-recursive park | Tracked depth-16 spy sees one park call. The recursive descendant enumeration is gone. This establishes removal of the exponential call pattern, without assuming constant cost for contains or ownership lookup. |
| HEAD removedCIDs | Locked-source case sends will [2], will [1], destroyed [2], destroyed [1], with an empty component table. The already-locked fade variant reports both. Returns before will and after the second request retain kid and both CIDs when the old deletion is rejected. |
| HEAD portal teardown | Direct and enclosing parent removal to locked to pass, including nested child and old stream content. The new sweep order causes §1. The wrapper replacement path in §2 remains separate. |
| HEAD active fragment adoption | Locked portal source, remove, then return to ordinary destination gives one original card and one mount. Locking the card after removal and acknowledging the source first leaves details visible until the card ack reveals NEW. Continuous control passes too. |

## Verification and reproducibility

* Pinned refs verified. Used archived trees under [probes-codex-r5](probes-codex-r5/) with installed dependencies. TypeScript `--noEmit` clean on both. Base Jest **27 suites, 492 tests** and HEAD **38 suites, 766 tests** passed. Additional HEAD runs passed for **seeds 501–1500** in component ownership and the explicit client state check. The default lock suite uses fixed seeds 1–500. Diff whitespace checks passed for both requested ranges, both candidates against main and the linked layer against base.
* [Original probes](probes-codex-r5/r4_test.ts) ran 36 cases each on main, base and HEAD. The additional runners below log observations. A passing Jest status for these scratch probes means execution completed. The logged DOM, callback, CID and timing results determine the findings. The host variant in §1 uses the combined reply on linked snapshots and release then update on standalone snapshots. The streamed variant on standalone uses delete then release. Compare those controls with that ordering distinction in mind.
* Chromium from /Applications aborted at launch with SIGABRT. No independent browser E2E, CSS rendering, live channel or server timing confirmation. The transition queue probes use actual client JS timers in jsdom. Destroy replies are simulated. I checked the server's individual mark/delete behavior in `lib/phoenix_live_view/diff.ex:340–368`. All tracked files and Git refs were left unchanged.

Run from the repository root with the archived sources in place.

```sh
p=.workspace/lock-issues/probes-codex-r5
bash "$p/run" 128963a8 eab5beec 064aa750
for runner in run5 more; do
  bash "$p/$runner" 128963a8 0d320fc0 eab5beec 8e8dfe18 064aa750
done
for runner in check edge; do
  bash "$p/$runner" 128963a8 eab5beec 8e8dfe18 064aa750
done
for runner in last effects; do
  bash "$p/$runner" 128963a8 0d320fc0 eab5beec 064aa750
done
```
