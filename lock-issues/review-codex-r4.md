# Round 4 review of stream fixes and linked view clones

**Request changes on both branches.** Standalone `sd-stream-fixes` at `0d320fc0` loses initial rows in a new container behind a lock and can delete a wanted component. Main at `128963a8` passes that case. The combined branch at `8e8dfe18` fixes it, but the last commit loses stream operations sent during absence and leaks a new child if the source stays locked. I also reproduced two portal continuity failures that predate the last two commits.

Reviewed 2026-12-21 against [guarantees](guarantees.md), [summary](summary.md) and [Round 3](review-codex-r3.md). I compared main, base, `da80ae24`, `8c103233` and HEAD. Paths below refer to `assets/js/phoenix_live_view` at the named revision. [Scratch probes](probes-codex-r4/r4_test.ts) use synthetic client messages, one update per diff, in jsdom with a stubbed channel. No finding requires retaining a DOM node, hook or pre-gap row through an unlocked gap.

| Scenario | Main | Base | da80ae24 | 8c103233 | HEAD |
| --- | --- | --- | --- | --- | --- |
| New stream under lock after ack | a,b | empty | a,b | a,b | a,b |
| Two appends during unlocked absence | b | b | a,b | a,b | b |
| Same appends while source remains locked, initially empty | empty | empty | a,b | a,b | b |
| Locked removal then new child, no return | leaks 2 | leaks 2 | clean | clean | leaks 2 |
| Portal to locked ordinary destination in one diff | hook kept | hook kept | destroyed | destroyed | destroyed |
| Portal in locked source, gap then ordinary destination | source gone early | source gone early | duplicate | duplicate | duplicate |
| Existing destination stream row receives unchanged component | loses content | loses content | kept | kept | kept |

## 1. Base drops the first batch of a newly rendered stream behind a lock

**Blocker for standalone base, regression against main.** Public stream and loading behavior. See base `dom_patch.ts:159–170,897–921,1082–1117` and [probes 175–203](probes-codex-r4/r4_test.ts#L175).

1. Start with an empty `<section id="to">`. Lock to. In one full diff render `<ul id="comments" phx-update="stream">` inside it for the first time, with two direct li children a and b. The stream ref is 0, both appends at -1, no reset, limit or delete. Acknowledge with an empty reply.
2. The section correctly stays empty before ack. After ack the list exists **without either row**. No lock or locking an unrelated aside yields a,b.
3. Replace the ul with a div stream and the two items with one direct component row, CID 1, `<p id="card" phx-hook="Card">details</p>`. The keyed comprehension has one dynamic 1 and tuple `["0",[["card",-1,null,false]],[]]`. Base sends will [1] before unlock. Ack the section, then resolve will, then confirm the requested deletion. Base sends destroyed [1], ends with an empty component table and never mounts the hook. Main and HEAD show card, retain 1 and send neither message.

Extraction removes the children from the incoming HTML. The new list first exists only in a private clone. For a connected patch root, findLiveElement requires a document hit before it searches any private clone. Draining more passes cannot produce that hit. The remaining items are then classified as never mounted and evicted. Index stream destinations created inside deferred roots during morphing and resolve them before treating misses as evictions. Add both variants and a later delete while still locked. If shipping only the combined change, this particular defect is already covered by whole-view clone lookup in HEAD.

## 2. HEAD loses all but the last stream operation during absence

**Blocker, introduced by 8e8dfe18.** Explicit requirement for edits made during the gap. See `view.ts:1005–1019,1031–1056,1137–1153`, `rendered.js:218–258,461–477`, [minimal probe](probes-codex-r4/r4_test.ts#L167) and the [seeded variant](probes-codex-r4/r4_test.ts#L70).

* Start with CID 1 in section from and empty section to. CID 1 renders a hooked article card containing **an initially empty** ul comments with phx-update stream. Remove 1 with `{0:""}`. Hold destruction replies.
* Send two separate component-only messages while absent. First `{c:{1:{0:{k:{0:{0:"a"},kc:1},stream:["1-0",[["a",-1,null,false]],[]]}}}}`, then exactly the same for b. The comprehension statics are already known. Return 1 with `{1:1}`, no fresh component body. Repeat with from locked before removal through an empty ack after return.
* Both modes require a,b. HEAD gives **b** in both. The immediate predecessor and Round 3 give a,b. In the seeded locked run HEAD retained the actual card and its hook but still lost a. This is independent of every decision about old DOM or old rows.

There is no target in the current tree, so componentToString and stream application do not run. Rendered merges keyed entries by index and replaces target[STREAM] on the next merge. resetRender can force a full render of the surviving data only. The new portal_detach test sends a and b together, which exercises a single retained tuple.

Preserve ordered operations and their matching item bodies for temporarily unplaced components, scoped to the CID lifetime. Consume them on return or drop them on confirmed deletion. Test two appends, append then delete a different row, reset and limits, including a new child stream and a locked source. An unlocked fresh mount remains appropriate.

## 3. HEAD leaks a newly created child before the first destruction report

**Blocker, introduced by 8e8dfe18.** Server cleanup requirement, distinct from a stale phase-two reply. See `view.ts:1154–1173,3108–3166,3175–3191`, [gone probe](probes-codex-r4/r4_test.ts#L77).

1. Render section from with CID 1 as `<p id="card" phx-hook="Card">details</p>`. Lock from. Remove 1 in a full update. The copy has lost 1 but the live card is still visible. No report yet, correctly.
2. Send `{c:{1:{0:2},2:{0:"kid",r:1,s:["<i>","</i>"]}}}`. Neither component returns. Ack from, resolve each will successfully, then return the requested CIDs for destroyed in order.
3. HEAD sends will [1], destroyed [1]. **CID 2 remains**. Both predecessors report 2 and 1 and end empty. Main and base miss 2. The unlocked HEAD control sends will [1], will [1,2], destroyed [1,2] and ends empty.

The visible source vetoes the first report. The later edit finds no parent in the copy and reReportAbsentDiffCIDs returns immediately because both previous handshake collections are empty. When the live card finally leaves, its old HTML never contained 2. Server `lib/phoenix_live_view/diff.ex:224–245,340–368` renders pending children but deletes only individually marked CIDs. There is no recursive cleanup to rescue 2.

Track removal from the authoritative tree even while a live placement delays reporting. Associate newly introduced descendants with that removal, check liveness again before reporting, and cover a child replaced again before ack. Keep the ignored-region control. Reporting every unmounted diff CID would revive the earlier ignored-region bug.

A related [held phx-remove probe](probes-codex-r4/r4_test.ts#L143) removes the article, sends the child edit before transition completion, then finishes and releases an unrelated lock. With the lock HEAD reports only 1, without it both 2 and 1. One transition and one hook destruction in each. This variant predates the last commit and forces overlap. I did not establish browser scheduling for it. The locked-section failure needs no transition.

## 4. A single move out of a portal into a locked destination destroys the surviving hook

**Blocker on linked branch, regression against main and base, already present in da80ae24.** See `dom_patch.ts:514–542`, `view.ts:791–815,1181–1202,1285–1304`, [reverse](probes-codex-r4/r4_test.ts#L86) and [nested reverse](probes-codex-r4/r4_test.ts#L132).

Use a unique target div, a section from containing a .portal with ID row and wrapper wrap around CID 1, and empty section to. The card is a hooked article with a comment stream containing old. Lock to. One full diff `{0:"",1:1}` removes the entire portal and places unchanged 1 directly in to. No gap. Ack to.

The hook gets **destroyed during the move**. The identical article and comment reappear on ack with no remount. In the nested LiveView variant view.getHook(original) is already false before ack and remains false afterward. The child View itself survived and retained identity in this run. Main, base, and HEAD with no lock or only an unrelated lock retain the hook.

The copy has a destination for the card, but the live template has none. The special template discard removes its external wrapper and reports the wrapper as discarded with the wanted card still inside. The hook sweep destroys the descendant hook. A surviving link can later move the node without recreating that hook. Extract and park wanted teleported descendants before either wrapper cleanup path sweeps the subtree. Test both direct template and enclosing-parent removal. The parked-template fix in 8c103233 addresses a different case where the template itself survives.

## 5. A locked portal source can duplicate a card and bypass its own newer lock

**Blocker on linked branch, pre-existing.** See `view_clone.ts:89–102,162–179`, `clone_patch.ts:260–284`, [portal gap](probes-codex-r4/r4_test.ts#L92) and [card lock](probes-codex-r4/r4_test.ts#L120).

Use the same portal source and an ordinary destination with a hooked p card initially showing details. Lock from, remove the portal in one diff. The target still displays the original card. Insert CID 1 directly in to in another diff. HEAD displays **two #card elements and two mounts** before source ack. Source ack destroys the original. Main and base instead remove the target early, so the subsequent user action below is unavailable there.

In the stronger variant lock the still-visible card after removal, then insert 1 in to with `c:{1:{0:"NEW"}}`. Ack from first. A different card already shows NEW before the card ack. The card ack leaves it that way. Without the gap, the same two locks preserve the original card and details through source ack, then apply NEW on card ack.

adopt rejects an old origin rooted in *any* DocumentFragment. The removed template's content is still such a fragment even though it no longer belongs to the current copy. Use current portal reachability, as pruneVisited does, to distinguish a live origin from a stale fragment. Check both lock orders and one active hook throughout. This gap is protected by a source lock.

## 6. Stream follow-ups on both branches

* **Standalone continuous move still fails.** Reconfirmed [Round 3 §4](review-codex-r3.md) with [reuse](probes-codex-r4/r4_test.ts#L111). Stream a deletes section i containing unchanged CID 1 and stream b updates existing empty section j to contain 1 in the same full diff. Base and main destroy the hook and lose the comment. HEAD retains both across all four controls, with no lock, a, b or an unrelated lock. Base `dom_patch.ts:759–789` restores descendants only on the new-item path. This inherited limitation remains material if merging base separately.
* **Filtered transfer with immediate eviction leaves the old source row.** [Probe](probes-codex-r4/r4_test.ts#L102) uses opposite filters of ref 0, a=[i], b=[j], with identical raw tuples in both comprehensions. Switch i to b by appending i with positive limit 1, no explicit delete. Only b renders i in the incoming diff. The destination keeps j and evicts i. All five clients leave i visible in a. HEAD does so even after ack with either list locked. Under the N14 transfer rule and per-container limit semantics, a should be empty and b=[j]. This is an inherited composition issue. Clarify the interaction if limits across filtered projections are intended to differ. The simulator evicts before the surviving-item loop can claim i from a. Reconcile outgoing membership even for immediately evicted transfers. See `stream.ts:221–285` and HEAD `dom_patch.ts:755–817`.

## What held up and what to simplify

* The three 8c103233 portal fixes look sound in their tested directions. The template-root special case precedes the leaf guard, including for a template with no ordinary children. The locked never-visible delete, reset and plain cases, direct portal row eviction and parked template hook tests passed. The two portal issues above exercise movement of the contents out of the removed template.
* [Handshake controls](probes-codex-r4/r4_test.ts#L154) returned a parent with new child before will confirmation and after phase two was sent. HEAD rendered kid and kept both CIDs. In the second case the server simulation returned an empty deletion list for the old request after the edit cleared its mark. With no return, the newer report completed deletion of both. No stale prune observed. Mixing these with a parent whose removal has not yet been reported is where coverage needs extending.
* I found no independent regression from dropping expiredLock on genuinely removed elements or moving pruneVisited. The tracked ordinary locked-source adoption, parked column, deferred descendant edit, nested child flush, reply reentrancy, stream fade order and removal tests passed. The kanban changes that check CID continuity across separate sends are consistent with scope.
* Base adds 901 and removes 214 production lines. The linked layer adds 1,801 and removes 595 more. Combined diff against main is +2,455/-562 across 12 production files. The pure simulator and per-diff claim window are useful boundaries. The eight-pass drain can still classify unresolved work as eviction. Separate unresolved targets from confirmed evictions and make the termination condition observable. Avoid another whole-document search for each missed row.
* Keep the shorter DOM lifetime. Separate unplaced server work from DOM retention. A per-CID record for pending operations, removal status and report generation would make the pre-report window explicit. Share portal reachability and teardown decisions between direct discard, unused-portal cleanup and replay. The linked layer still maintains two patchers, a full-view copy and multiple ownership indexes. The existing no-HTML-ID fallback in findExisting still queries the document per miss. I did not rerun benchmarks. Update the older summary sections that still describe gap parking as open.

## Verification

Reviewed the specified Git deltas and base against main. All three whitespace checks clean. HEAD TypeScript clean and Jest **38 suites, 754 tests**. Archived base TypeScript clean and Jest **27 suites, 490 tests**, using installed dependencies. Ran 36 observational cases against each of five archived revisions. Jest success for those probes means the scenario completed. The logged DOM, hook, report and CID observations determine the verdict. Run `bash .workspace/lock-issues/probes-codex-r4/run 128963a8 0d320fc0 da80ae24 8c103233 8e8dfe18` from the repository root to regenerate the logs.

Chromium aborted on launch with SIGABRT in this environment. No independent browser, real channel, CSS timing, expanded fuzz campaign or benchmark run. Treat the results as deterministic client reproductions pending browser confirmation. No tracked changes or Git ref changes.
