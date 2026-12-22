# Review of stream reconciliation and linked view clones

**Request changes.** Two failures can leave a deleted row on screen indefinitely. Another loses already streamed content during a continuous component move. The cleanup paths also miss server components and nested LiveViews.

Reviewed 2026-12-20 against [the agreed guarantees](guarantees.md). Main is `128963a8`, base is `sd-stream-fixes` at `99d8b6d2`, and HEAD is `sd-view-clone-links-streams` at `45814b0f`. I inspected both requested two-dot diffs. Line numbers below are in HEAD under `assets/js/phoenix_live_view/` unless labeled otherwise.

## Highest priority

### 1. A component-only tag replacement breaks the next stream delete on both branches

**Public stream semantics, regression from main.** See `dom_patch.ts:658–663, 685–698, 798–815, 947–951`, base `dom_patch.ts:623–640, 698–705`.

Use `<div id="a" phx-update="stream"><p id="i">hello</p></div>` where the immediate child is CID 1. Its HTML ID is the stream ID. No locks or outstanding replies are required.

1. Insert i in stream 0 with CID 1 as the entire row.
2. Send only `{c:{1:{s:['<article id="i">changed</article>'],r:1}}}`.
3. Send a delete-only operation `["0",[],["i"]]` to a.

At step 2 the new article lacks `data-phx-stream`. At step 3 both branches leave it in a. I also reproduced the settled failure with a or an unrelated button locked at step 2 and acknowledged before step 3. Main also loses the attribute but its ordinary unlocked explicit delete finds the row by ID and removes it. Main's locked case has its own duplicate problem.

The new tag handling inside `applyStream` only runs when the server reinserts the row. A standalone component patch goes through the outer morph. Losing the old node loses its sticky ref, and the next simulation treats the article as a permanent non-stream child. Reset, limits and future inserts are consequently unsafe too. Transfer stream membership to the replacement at the component patch boundary, including in the inert copy. Test the subsequent delete and reset independently.

### 2. HEAD drops a stream ownership change when replay skips an unchanged component

**Public reset behavior and continuous move requirement, regression from base.** See `component_places.ts:37–43`, `dom_patch.ts:529–547, 818–826, 1153–1157`, `clone_patch.ts:95–104, 196–223`, `stream.ts:186–199`.

Use sibling stream containers a and b with refs 0 and 1, plus button x. As in finding 1, CID 1 is the direct row i. Give it a hook and some content.

1. Start with a=[i], b=[] and lock x.
2. In one full diff delete i from 0 and insert i in 1. The destination comprehension references CID 1 with unchanged assigns. There is no edit to CID 1. This omission is legitimate under `lib/phoenix_live_view/diff.ex:989–1025`.
3. Acknowledge x with an empty reply. Then reset b with `["1",[],[],true]`.

The hook survives and there is exactly one i in b, but its live ref is still 0 after the ack. The reset leaves i in b. I reproduced this with x, a or b locked. Without a lock HEAD sets ref 1 and clears b. Base clears b in all four cases, though some locked moves lose hook continuity. Main clears b but can lose the component body.

The copy gets the new sticky ref and a move marker. The skip path returns before marking the component visited. Replay can move the linked node without ever calling `keepStreamRef` on it. Synchronize structural stream membership when placing a moved item, independently of whether it needs a content patch. Avoid forcing hooks or form fields through an otherwise skipped update.

### 3. Source-first component patches with phx-remove lose the card's hook and streamed history

**Continuous move requirement.** See `view.ts:1034–1064`, `dom_patch.ts:730–742, 980–984, 1021, 1109–1130`, `component_places.ts:46–88`.

Use two LiveComponent columns, CID 1 and CID 2. Each root is a stream container. Column 1 holds `<section id="i" phx-remove="[]">` containing CID 3, a hooked card with its own stream of comments holding comment 1. Column 2 is empty. No locks.

Send **one** component-only diff with CID 1 deleting i from stream 1-0 and CID 2 inserting i into 2-0 with the same CID 3. No new comments are sent. There is exactly one server placement throughout. This is a synthetic multi-component diff under the agreed ordering requirement, not two send_update calls.

On HEAD I observed mounted → destroyed → mounted for the card, a different card node, an empty comments list and a provisional report for 3. This used the normal transition implementation with an empty command list. No timer or mocked transition was necessary. The provisional report alone does not prove server state loss. The missing comment and hook restart establish the failure.

With no remove attribute, or with an unrelated lock forcing the linked path, HEAD preserves the card and comment. Main and base lose them even without the attribute in this two-patch scenario. The existing same-patch transfer test misses this boundary. The source queues removal before `places.detach` can preserve the card, and finishes its own removal before the destination patch runs. Share pending transfer/removal decisions across the entire diff and start transitions for unclaimed rows only after all destinations have run.

### 4. A nested stream in a row evicted before insertion leaks its child CID

**Server cleanup requirement, both branches.** See `stream.ts:72–125`, `dom_patch.ts:743–773, 953–984`, `view.ts:3139–3162`. Base has the same gap at `dom_patch.ts:661–666, 791–825`.

Start with an empty outer stream a. In one full diff append i, then j with limit -1. Row i contains CID 1 whose root is `<div id="inner" phx-update="stream">`. Its initial stream 1-0 inserts CID 2 as `<p id="card">hi</p>`. Row j has no components. No locks. The final visible list correctly contains only j.

Both branches report **[1]** and never report 2 in this update. Main reported neither in this probe. Extraction has already removed CID 2 from the outer item when eviction enumerates its components. The inner operation cannot find a live container and is abandoned. The C6 check skips a newly absent CID in a full diff with no prior report. No later edit is needed or guaranteed.

The probe captured outgoing reports. The settled server consequence follows from `channel.ex:175–188, 235–244, 1708–1714` and `diff.ex:340–368`. A successful will-destroy reply for 1 followed by destruction of 1 only deletes 1. There is no recursive collection of 2. Account for components in unconsumed nested operations, checking final liveness across all placements. Add a test that completes both replies and asserts reclamation of both CIDs. Also cover a nested item that moves elsewhere in the same diff.

## Other correctness and lifecycle findings

### 5. A changed tag across filters exposes duplicate IDs through a source lock

**Review requirement, both branches.** See `dom_patch.ts:834–849`, `clone_patch.ts:95, 173–229`, `view_clone.ts:225–245`.

Use two mutually exclusive filtered containers over ref 0, with a rendering p and b rendering article. Start with p#i in a. Lock a, then send one update with zero matches in a and article#i in b. No explicit delete is necessary. Both branches expose one i in **each** list until the empty acknowledgement of a, then settle to just b. Main keeps both even after acknowledgement. With no lock both branches correctly replace the row.

In HEAD the incompatible tag prevents adoption, while removing the old row waits behind the source lock. Marking the copy's parent visited cannot override that lock. Reconcile displaced identities across locked parents before publishing the replacement. Test counts before the reply as well as after it. Base also duplicated a compatible same-ID row during a locked-source delete/insert between different refs. HEAD passed that compatible case.

### 6. N20 still misses a grandchild LiveView added while parked

**Nested view lifecycle, HEAD.** See `view.ts:824–826, 944–953, 1087–1102, 1190–1218` and `dom_patch.ts:305–311`.

Start with a card in from containing joined child LiveView child. Lock to and continuously move the card there. While detached, child receives a normal diff adding `<div id="grand" data-phx-session="grand" data-phx-parent-id="child" data-phx-root-id="root"></div>`. Acknowledge to. The grandchild root is now visible but the root view's children registry for child is empty. With from locked instead, the same HEAD probe registers grand. Main and base also failed to register grand in the locked-destination sequence.

The child updates its own detached DOM, but `joinNewChildren` still searches only document. Reattaching the linked host does not rerun discovery for child. Either arrange deferred discovery on reattachment or make the whole child join lifecycle support detached roots. Test the registry and a subsequent grandchild update. The new N20 tests for an existing component edit and stream delete pass.

### 7. Removing a stream wrapper can orphan nested LiveViews

**Lifecycle leak, inherited on the direct patch path.** See `dom_patch.ts:730–740, 980–984, 1079–1085, 1119–1128`, `view.ts:790–821, 1288–1299`.

With no lock, delete a regular streamed section containing a nested child view. The section disappears but the child remains registered and `isDestroyed()` is false. Repeat with two sibling child roots inside the section and `phx-remove="[]"`. After removal the second remains registered. All three revisions exhibited both results.

Direct deferred discard calls the callback for the wrapper only. The later hook/CID sweep does not destroy descendant views. The transition path explicitly destroys just the first one. Walk every remaining owned child root once, after transferred descendants have been claimed. Reinsert the same child IDs in the regression test to catch stale registry entries.

### 8. Base replays stale checkbox state in an untouched stream row

**Agreed stream replay requirement, fixed on HEAD.** See base `dom_patch.ts:403–429, 1097–1117` and base `view.ts` undoElRef.

Render i and j with unchecked checkbox inputs. Lock a, append k, check j after that diff, then send an empty acknowledgement. Base and main clear j despite no operation on j. HEAD preserves it. This matters if base is merged separately. The base fix for ordering still morphs a full snapshot on unlock. Keep the distinction between changed and untouched rows in any standalone backport.

## Compatibility and conditional risks

- **Ignored regions.** In an already rendered ignored wrapper containing a stream, an empty reset leaves i on both branches. Main removes i. This behavior is consistent with preserving ignored content, but the “compatibility with main” reset comment at `dom_patch.ts:666–669` and base lines 608–611 is inaccurate. Explicit deletes still modify ignored content by design in the new test. Document that exception to the general ignore rule. Also, starting a join with a dead-rendered i under an existing ignored wrapper and sending i again left the list empty on all three clients. The join sweep removes it before the ignore filter suppresses reinsertion. This is a separate inherited edge case. Keep ignored content out of the destructive join sweep if the subtree will be skipped.
- **Fading rows still count in simulations.** With a deliberately held transition callback, delete i from [i,j], prepend k with limit 2, then finish the transition. All three settle at [k] instead of [k,j]. In a separate run, deleting i then appending i before completion settles at [j]. See `dom_patch.ts:685–705, 798–826, 1109–1129`. The existing-row branch never cancels pending removal and the initial list includes fading nodes. These probes forced overlap by invoking update directly. Ordinary blocking transitions queue DOM work through `live_socket.ts:720–722, 1023–1049`. I have not established ordinary channel delivery of this timing, so I would not block on these two traces alone. Test reentrancy and distinguish logical membership from transition DOM.
- **Repeated insert options.** At `stream.ts:91–102` the earliest options intentionally win, while `lib/phoenix_live_view/live_stream.ex` deduplicates item bodies newest-first. This preserves main's overwrite order. Two inserts of absent i with update_only true then false can suppress the last body. Clarify the intended precedence and pin it with a server-backed test before changing compatibility.
- **Work queue boundary.** The eight-pass cutoff at `dom_patch.ts:953–978` silently abandons remaining work. Nested portals inside newly inserted stream rows can require another pass per level. Ordinary nested streams often resolve in one pass. Distinguish stale destinations from a progressing queue and diagnose leftovers. The shallow, unreachable nested operation in finding 4 is independent of the depth cap.

## Performance and retained memory

### Bulk insertion still performs a lookup per new row, twice on HEAD

`dom_patch.ts:164–181, 242–274, 820`, `view_clone.ts:124–139, 225–245`, `clone_patch.ts:184–224, 232–258`.

With a locked empty list and 100 fresh keyed rows, instrumentation counted 100 row-specific Element.querySelectorAll calls during the copy update and 100 row-specific Document.querySelector calls during the ack. Neither comparison client made those attribute-selector calls in this probe. Each clone lookup enumerates portal roots and scans for an ID. Adoption searches every parked root and document, even though it needs only the first match. In a large existing tree this can cost O(new rows × tree size). The count measures queries, not browser layout or elapsed time.

Fragment batching correctly reduces insertion calls for consecutive detached rows. A mixed run starting [i,j,k] with z and y at zero, w at 2 and v appended yielded [y,z,w,i,j,k,v] on base and HEAD after unlock. The lookups occur before batching. Build a scoped ID index per pass, update it as rows move and invalidate it for replacements. Include portals and detached views. Test large prepopulated lists, parked subtrees and mixed old/new runs. Do not equate an insertion call with a forced layout.

### Bulk deletion improvements do not cover the next patch

`view.ts:790–808, 1184–1192, 3099–3138, 3190–3259`, `component_places.ts:103–116`.

The bulk presence sets improve the immediate flat deletion and reply checks. But with 100 direct component rows, lock the list, delete all, acknowledge the list and hold the will-destroy reply. Send an unrelated full diff. HEAD still has 100 pending entries and issues 100 CID-specific clone selector scans in that single patch. With N pending removals and M surviving DOM nodes this can cost O(N × M) on every intervening patch. Use a single live-CID set for the pending loop too. Main and base lack this pending map.

Other costs remain path dependent. `afterElementsRemoved` deduplicates with array indexOf for each component on immediate or transition cleanup. A flat batch of many distinct CIDs reaching that path can still be quadratic. `isComplete` uses repeated array membership for nested returning components. `DOM.findExistingParentCIDs` queries each changed CID separately. Measure these independently of the simple flat delayed-removal path.

### Deferred sets retain dead nodes for the lifetime of the clone

`view_clone.ts:29–36, 70–73`, `dom_patch.ts:727–742, 849`, `clone_patch.ts:73–85, 199`.

Lock a containing one stable row. For 20 distinct IDs, insert, update and delete each in separate diffs before the ack. HEAD retained 20 entries in moved and 21 in visited although no temporary row survived. With only insert/delete pairs moved still held 20. The strong sets outlive membership and collectChanges walks stale visits on subsequent patches. The final ack released the clone in this probe. This is unbounded growth during a long-lived clone, not evidence of permanent retention after release. Overlapping locks or outstanding component cleanup extend that interval. Consider a WeakSet for moved and prune visits after reconciliation, retaining legitimate pending and parked trees.

### Simulator complexity

`stream.ts:164–173, 214–252` has efficient consecutive unlimited prepends and appends. Prepending with a limit repeatedly unshifts, negative limits repeatedly copy the retained suffix, and alternating front/back operations repeatedly flush the whole front buffer. Large variable limits or mixed batches can still be quadratic. `applyStream` also scans the full live list even for a single append. Compare a long series of individual appends against main, not just one large batch. These are source-level bounds, not timing measurements.

## Verification and coverage

- Ran `npx tsc --noEmit` and `npx jest --runInBand --coverage=false --reporters=default` on HEAD. All 37 suites and 785 tests passed. Both requested diffs passed git diff --check.
- Ran temporary Jest observations against HEAD and read-only git snapshots of main and base, routing imports to each revision without a checkout. The final comparison harness contained 46 cases, plus earlier control variants. These were synthetic jsdom client diffs using the repository's joined-view helpers, not captured server messages or 46 additional correctness assertions. No browser, Playwright, or Elixir server run was made. Lifecycle observations describe client callbacks and registry state. Server consequences are inferred from the protocol where stated. The temporary snapshots and probes were removed.
- The existing delete+reinsert matrix on HEAD passes, including last-to-front and unrelated locks. Both branches also correctly resolved [i,j] → append k with limit -2 → delete k under a list lock to [j] on empty ack. Main left [i,j,k]. Ordinary row tag changes followed by deletion passed on both branches. The component-only variant in finding 1 is the missing case.
- The existing C6 test verifies a fresh provisional report for an absent child edited during deletion. The report token and final presence checks address that sequence. It does not complete the two reply phases or exercise previously unreported nested CIDs in full diffs. The next regression should process actual returned deletion lists, stale reply order and revival of one child while its sibling stays absent.
- No finding relies on simultaneous server placements, a destination-first pair of send_update calls, or preservation across a genuine gap. Prioritize findings 1–4, then locked duplicate identity and nested view lifecycle. Keep the base replay limitation visible if shipping the branches separately.
