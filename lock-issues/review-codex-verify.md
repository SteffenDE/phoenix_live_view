# Verification of stream fixes and linked view clones

**Request changes on both branches.** Reviewed 2026-12-21. The original cases mostly pass. Two close variants still violate the cleanup requirements in [guarantees.md](guarantees.md).

| Revision | Blocking result | Comparison |
| --- | --- | --- |
| sd-stream-fixes `1d52e9c4` | Removing the contents of a deferred portal while retaining the template leaks a LiveComponent. | Also in `40b4d0dc`. Main `128963a8` releases it, with premature callbacks. |
| sd-view-clone-links-streams `cd8859f5` | The new reachability check deletes a component that is still in a retained stream row under ignore. Its next continuous move loses server state. | New against `7e5d17e2`. Main keeps the CID but renders an empty shell on the move. |

I read both final reviews and the guarantees before testing. Codex #6 is deferred. No finding requires DOM reuse across an unlocked absence. Source paths below are relative to assets/js/phoenix_live_view at the revision discussed unless specified. The [probe directory](probes-codex-verify/) contains the archived sources, harnesses and output.

## 1. HEAD deletes a live component in a retained stream row

**High, new regression.** Component state and both phases of deletion. [HEEx and server calls](probes-codex-verify/trace.exs), [wire data](probes-codex-verify/trace.json), [client replay](probes-codex-verify/wire_test.ts#L77), [HEAD](probes-codex-verify/cd8859f5.wirelog), [previous HEAD](probes-codex-verify/7e5d17e2.wirelog), [main](probes-codex-verify/128963a8.wirelog).

1. Render stream #l with a single article #rows-1 containing an empty div #ig with phx-update="ignore". An ordinary sibling #to is empty. No locks are necessary.
2. Stream-insert the same article with Card "one" inside #ig. The server mounts CID 1 with a unique value assigned in mount. The client correctly leaves #ig empty. **HEAD immediately sends cids_will_destroy [1].** Do nothing else. Reply OK, allow the DOM update, accept cids_destroyed [1] and reply with the deleted CID. Both server and client lose 1 while the row still owns it.
3. In one render, update the row to contain an empty #ig and put the very same Card in #to. The only server placements were inside #ig and then #to. The mount value should survive. HEAD shows CID 2 with a new mount value. Previous HEAD shows CID 1 with the original value and sent no cleanup. Main and current base retain 1 but show a skip shell.

The same deletion happens with #l locked throughout both replies, then an empty ack before step 3. If step 3 beats the first reply, HEAD rechecks the visible placement and suppresses phase 2. That control keeps CID 1. The hold case ends at step 2 and proves the deletion needs no further change to the row.

I generated the diffs with the local compiled Phoenix modules using LiveStream.new and Diff.render. The two continuations use the same component table before and after a successful Diff.mark_for_deletion_component and Diff.delete_component. The replay chooses the continuation based on whether the client actually requested deletion. Transport is stubbed. This is actual HEEx output and server deletion logic, without a running channel.

**Why it happens.** rendered.js:462–479 clears the keyed entries as it emits stream operations. dom_patch.ts:578–589 records that ignore suppressed content but keeps no reference from this row to CID 1. view.ts:1055–1111,3144–3166 now includes the diff CIDs even without a discard. Neither the placement scan nor walkRenderedCIDs (3182–3220) can see 1. findDeadCIDs (3239–3309) misses it in both phases. unmountedAlive only helps after a successful reachability check. The report symbol cannot correct an incomplete set of roots.

**Fix direction.** Retain hidden CID references for the lifetime of the owning stream row. Capture them before ignore drops the incoming subtree. Replace them on row update and retire them on deletion, eviction, reset or container removal. Include them in both reachability checks and renew resetRender until the first actual placement. Test both reply orders above plus permanent removal. Simply exempting every missing stream CID risks leaking genuinely discarded rows.

## 2. Base still drops the only record of a deferred portal CID

**High, Codex #2a partially fixed.** [Cases replace, plain, nested, existing and whole](probes-codex-verify/verify_test.ts#L92). [Base](probes-codex-verify/1d52e9c4.verifylog), [previous base](probes-codex-verify/40b4d0dc.verifylog), [main](probes-codex-verify/128963a8.verifylog), [HEAD](probes-codex-verify/cd8859f5.verifylog).

1. Start with an existing empty #target and empty section #from. Lock #from.
2. Add template #row targeting #target with wrapper #_lv_portal_wrap_row. Inside it place either hooked CID 1 directly or a stream #comments whose only row is hooked CID 1.
3. Leave the template and wrapper in place. Replace the wrapper's dynamic contents with the empty string. Empty ack #from and drain all cleanup replies.

The hook stays silent as expected. **No will or destroyed message is ever queued and Rendered still contains 1.** HEAD and previous HEAD release 1 without callbacks. Main mounts and destroys early but releases it. Removing the entire new template instead now passes on base. Starting with an existing empty portal, adding the private stream and removing the whole portal also leaks on base.

dom_patch.ts:624–643 moves old rows only when a matching container survives and replaces the fragment. No discard visits the remaining old content. discardDeferredPortalContent at 1094–1111 runs on discarded nodes, so it misses replacement inside a surviving template. Its live-wrapper check also cannot establish that all private children were teleported. Reconcile removed private references against surviving private and live placements after the complete patch. Never run application callbacks for invisible rows.

### Further base failures in the same path

* **F3 and #2b, nested portals.** Keep two existing targets. Behind #from add outer template #row containing template #inner targeting #other, with the same streamed CID 1 inside the inner wrapper. Append CID 2 in a second diff. Empty ack shows only 2, no mount for 1, and both CIDs remain in Rendered. The ordinary selector over the outer fragment cannot enter the inner template. Both older base and main also lose the first row. Both linked revisions show both rows. See nestedappend in the same logs.
* **#2b, component-only update.** With one new deferred portal and the streamed card, send only `{c:{1:{0:"edited"}}}` before ack. The mounted text is still "details". Main and previous base are also stale. HEAD shows "edited". The private template content is outside ordinary component lookup. See the edit case and dom_patch.ts:1320–1342. Test the actual text on mount alongside row membership.
* **#4, removal timing.** [Joined child](probes-codex-verify/focus_test.ts#L78), [base](probes-codex-verify/1d52e9c4.focuslog), [HEAD](probes-codex-verify/cd8859f5.focuslog). Start with an existing direct portal inside #from containing hooked article 1 and joined #child. Lock #from and clear it. Base tears down the live wrapper, hook and joined child before ack, while the live template is still locked. A second will can follow on unlock. Main and previous base also remove the wrapper early but leave the child bound to detached DOM. HEAD waits until ack and cleans up once. The direct lookup at dom_patch.ts:504–516 can reach live content from a private clone.
* **#4, transition timing.** Wrap that portal in #shell with a 25 ms phx-remove transition. Lock #from, clear it and immediately empty-ack before the private transition finishes. After 90 ms the shell, hook, joined child and wrapper remain on base, with no report. [Waiting 90 ms before ack](probes-codex-verify/1d52e9c4.delaylog) passes. Main and previous base fail the immediate case too. HEAD passes both. With no source lock the new sweep works. The immediate case leaves the source itself present, so the sweep has no orphan to collect. This is a timing probe using undoRefs directly, without browser confirmation of the reply schedule.

## 3. HEAD still has holes in hidden placement tracking

**Medium, inherited.** These cases are separate from the new stream regression.

* [Join into an existing ignored element](probes-codex-verify/more_test.ts#L141). Start with empty ignored #ig, ordinary #to and a counter. Rejoin with CID 1 only inside #ig. Tick the counter. Clear #ig and move unchanged 1 to #to in one update. HEAD shows an empty data-phx-skip root without a hook. Dropping 1 instead generates no report. A component edit after join makes the move work. applyJoinPatch (view.ts:653–679) clears prior tracking via the join path but does not seed the new hidden CIDs through withRemovalBatch. Main and previous HEAD also fail. Reconnect was explicitly requested for this verification.
* [Return before confirmation](probes-codex-verify/verify_test.ts#L107). Start visible, remove 1 and hold its will reply. Before the server handles the mark, return unchanged 1 into existing #ig and then move it to free #to in another update. Both updates can already be in flight. Deliver the will reply last. HEAD correctly suppresses deletion but renders an empty skip shell with no new mount. Delivering the reply between the two placements fixes it. The first hidden render consumes resetRender, and neither update needs a component diff. This concerns content after return, with no expectation of retaining the old DOM. Main and previous HEAD also fail. Consider recording skipped CIDs when encountered, including join and reference-only updates.
* [Old reply stress test](probes-codex-verify/verify_test.ts#L119). Rejoin with a reused number while the old will is pending. Clearing destroyReports correctly suppresses phase 2. Inject an already successful old phase-2 response after rejoin instead and view.ts:3366–3377 unconditionally prunes the new Rendered entry. This happens on main too. I have no evidence a normal channel delivers an old successful response across joins. Treat this as a defensive test, **not a demonstrated transport race**. Guard pruning by the originating Rendered instance or join generation if such delivery is possible.

See [HEAD](probes-codex-verify/cd8859f5.morelog), [previous HEAD](probes-codex-verify/7e5d17e2.morelog) and [main](probes-codex-verify/128963a8.morelog).

## What passed

* **Base F2, F3, F4.** [Portal matrices](probes-codex-verify/1d52e9c4.claude) preserve existing a,b through text changes and updates, append c correctly, and keep b on delete. New deferred a,b plus c minus a mounts b,c once. [Reset, complete removal and transfers](probes-codex-verify/1d52e9c4.probelog) pass. Direct and nested invisible cards moved into a fresh row mount once in either list order. Whole new portal removal sends both messages and prunes 1 with no hook calls.
* **Portal teardown.** Direct unlocked removal destroys the joined child on both tips. Reusing the ID in a later diff resolves to a new View attached to the new element. A continuous move out preserves the child. HEAD's removeUnusedPortals (view.ts:1311–1348) also passes locked removal, nested portal cleanup, parked-host removal and the transition controls. See [linked results](probes-codex-verify/cd8859f5.probelog) and [transition results](probes-codex-verify/cd8859f5.focuslog).
* **HEAD F1 and #5.** [Parent and child traces](probes-codex-verify/cd8859f5.claude) show no early report when the copy gains child 2 before parent 1 leaves the copy but remains visible behind a lock. Return in either order preserves both. Permanent removal reports and confirms [1,2] together. Replacing 2 with 3 can release 2 while the lock remains, which is safe once no reference to 2 remains. A held fade with an unrelated lock likewise keeps the unseen child until completion. Ordinary first hidden placements during updates survive ticks and return in full, or release both IDs on removal. Base still fails the linked F1 case.
* **Two phases.** channel.ex:175–188,235–244 and diff.ex:340–375,871–889 in lib/phoenix_live_view mark individually, delete only still-marked CIDs, and force a revived parent's full traversal. [Supersession probes](probes-codex-verify/more_test.ts#L179) pass for a return before will confirmation, an empty deletion response after revival, and a second removal before either earlier response. The latest report symbol suppresses stale confirmation. Only server-confirmed deletions are pruned. These checks do not compensate for missing reachability roots in §1.
* **HEAD #1.** Ordinary and streamed p → article → div under an unrelated lock yield three mounts, two destroys, no stale hook registrations, both cleanup phases for 1 and 2, only 3 remaining and no clone. Reversal and plain keyed roots pass. Tag-aware membership prevents the old overwrite. I reviewed displacedParked draining on patch and teardown but did not force a distinct real collision through that fallback.

## Performance

[Nonleaf probe](probes-codex-verify/more_test.ts#L190) parks N roots with keyed descendants, then introduces N unrelated roots with keyed descendants. HEAD made 101, 301 and 601 matching querySelectorAll calls at N=50,150,300. At 300 the update took 32 ms versus 1,026 ms on previous HEAD in jsdom. The original leaf case at 100 and 300 made zero per-key descendant queries. Interleaving 200 returning roots and 200 fresh keys also stayed linear in measured selector counts (400). **#7 passes these patterns.** Timings are individual samples. The index is invalidated on park/delete, so these results do not prove a bound for every mutation order.

[Hidden component cost](probes-codex-verify/focus_test.ts#L109) with one hidden CID and 0, 200 or 1,000 visible CIDs yielded 10, 2,010 and 10,010 total reached CIDs over ten unrelated counter updates. The batch shares one walk per update here, but the cost persists for as long as a hidden reference survives. The 5/53/255 ms totals include full rendering. They do not isolate traversal time. I found no reason to revert the index or batching.

## Verification and reproduction

Both branch tips and merge bases verified. No branch switches or tracked edits. TypeScript --noEmit had no diagnostics. [Base suite](probes-codex-verify/1d52e9c4.suite) passed 505 tests in 27 suites. [HEAD suite](probes-codex-verify/cd8859f5.suite) passed 816 in 39. Whitespace checks clean for both deltas and layers. Replayed both prior review harnesses. The old Codex runner still throws only on the excluded target cases. Claude's runner uses the head variant flag on both archives to enable the same cases. Most scratch tests print observations, so compare logs even when Jest passes.

All client probes use jsdom, real patchers and stubbed transport. Apart from §1, client inputs are synthetic. Successful replies are simulated, including the no-deletion control. [Chromium aborted with SIGABRT](probes-codex-verify/browser.log) during launch. No browser E2E or live socket confirmation.

Run from the checkout root with the archived sources in place.

~~~sh
p=.workspace/lock-issues/probes-codex-verify
bash "$p/trace"
bash "$p/wire" cd8859f5 7e5d17e2 128963a8 1d52e9c4
bash "$p/verify" cd8859f5 1d52e9c4 7e5d17e2 40b4d0dc 128963a8
bash "$p/focus" cd8859f5 1d52e9c4 7e5d17e2 40b4d0dc 128963a8
bash "$p/more" cd8859f5 7e5d17e2 128963a8 1d52e9c4
bash "$p/delay" 1d52e9c4 cd8859f5
~~~
