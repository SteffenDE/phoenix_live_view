# Independent review of sd-view-clone-links-streams

**Recommendation — hold release.** I found three regressions against main and two lifecycle failures in paths this branch is designed to handle. The lifecycle failures have baseline overlap, described below.

I reviewed `git diff main...196b6d25 -- assets/js/` with main at `128963a8`. I used the repository's Jest/jsdom setup and the same test helper against HEAD and a temporary `git archive main assets/js` via Jest module mapping. Probes used a connected `simulateJoinedView`, real `View.update`, `putRef` and `undoRefs`, with server replies stubbed. Results below are observed DOM and callback outcomes. The probes log outcomes, so a green Jest run alone does not establish correctness. The join exception fails Jest directly. I did not run a browser benchmark, a live Elixir server or the full test suite.

## Blockers

### 1. A portal stream reset can be consumed by the outgoing container

**Regression, with and without a lock.** In a portal targeting body with a stable template and wrapper ID, render `<ul id="rows" phx-update="stream">` with row x. In one update change the list to `<ol id="rows" phx-update="stream">` and reset the stream to y. HEAD leaves an empty ol. Main shows y. Repeating with a separate button locked through the update and then released gives the same difference. A plain insert also lost y.

`dom_patch.ts:975–996,1057–1086` extracts y from the incoming template and then looks up the container by ID before running the portal morph. The old ul still exists. The loop deletes the pending op and applies the reset there. The portal callback replaces the ul with the already stripped ol. No later pass can restore y. Rendered has also cleared the stream entries (`rendered.js:470–487`).

Bind operations to the incoming container's placement, or delay operations inside portals until that portal has morphed. Cover both ordinary and clone patches, including a target itself supplied by a stream.

### 2. Delete plus update_only loses an existing row during repositioning

**Regression.** Start with rows x,y. Send one keyed entry for x and stream metadata `["s",[["x",-1,null,true]],["x"]]`. Main produces y,x. HEAD produces only y. This is the documented delete-then-insert move idiom with the additional condition that a client missing x should not create it (see `lib/phoenix_live_view.ex:2130,2162`).

`stream.ts:194–244` remembers pre-reset membership but removes explicit deletes from idSet without recording their prior membership. The insert fails the updateOnly gate. `dom_patch.ts:819–840` then removes the original and discards the incoming row. Main stages the existing deleted row for restoration and allows the update. Preserve pre-delete membership for the matching operation. Test both a present and an absent x so the latter stays absent.

### 3. Bulk appends perform a full view selector search per new row

**Performance regression.** Append 2,000 new simple li rows, then 2,001 distinct new rows to the same stream, without locks, portals, hooks or components. I spied on the view root's querySelectorAll during each synchronous update.

| Batch | HEAD elapsed | Main elapsed | HEAD root queries | Main root queries |
| --- | ---: | ---: | ---: | ---: |
| First 2,000 | 265 ms | 42 ms | 2,000 | 0 |
| Next 2,001 | 1,535 ms | 214 ms | 2,001 | 0 |

These are single-run jsdom timings. The deterministic issue is the query count and scope. At `dom_patch.ts:892 → 314 → 184–210`, each genuinely new ID misses getElementById, then runs an attribute selector over the view and potentially all portal wrappers. This adds work proportional to incoming rows times existing tree size in jsdom, even though insertion is batched. Descendants with IDs add more searches. A missing document ID with no detached roots needs no fallback. Index detached roots once and reserve connected-tree fallback for an actual ineligible hit.

### 4. A nested LiveView join can throw while the parent has parked its host

**Crash, also reproduced on main.** After the parent has joined, add a child with `data-phx-parent-id="root"` and a session under #out. Hold its join response by stubbing View.join to install the test channel. Lock an empty #box and move the child into #box in a parent update. The child remains registered and alive, with a disconnected host. Deliver `child.onJoin({rendered:{s:["<p>joined</p>"]},liveview_version:socket.version()})` before unlocking.

HEAD throws **unable to find root element for view** at `view.ts:612`. Unlock restores an empty host and the child stays join-pending. Main also throws in this sequence. The new parked-child path handles ordinary diffs but leaves joins exposed. `onJoinComplete` calls `applyJoinPatch` immediately for a joined parent (567, 670), which requires a document lookup. `flushConnectedChildren` (1356–1364) only resumes clone patches. `joinChild` sees the existing registration and does not start a replacement join.

Defer the pending join patch until the same host is reattached, before replaying buffered child diffs. Cancel it if the child is destroyed. Test a delayed join with both unlock and permanent removal.

### 5. A portal restored into a reinserted stream target has a dead hook

**Broken restoration in the new path.** Put a stable portal source outside a stream, targeting its row #target. Give the wrapper a span with id hook and phx-hook H. Delete the row, leaving the portal source unchanged, then reinsert the same target ID. I observed one mounted callback, one destroyed callback on deletion, then the original span back in the document with no second mount and no hook returned by view.getHook. Main also destroys the hook but leaves the portal absent. HEAD newly displays inert UI.

The ordinary stream deletion path (`dom_patch.ts:819–830,1107–1113`) stages the whole row without extracting the teleported wrapper. It destroys child views and reports the row to `view.ts:826–849`, which destroys descendant hooks. The portal registry retains the disconnected wrapper. `syncOwnPortals` reattaches it at `view.ts:1480`, and `onPortalsReattached` only handles views. Rescue outgoing portal wrappers before component detachment, indexing and subtree teardown, as the transition path already does at `dom_patch.ts:1307`. Test hook identity and callbacks through delete/reinsert and eventual source removal.

## Non-blockers and scope notes

- **Existing transient duplicate IDs.** Lock button #x and then its ancestor #box. In a single update empty #box and render an anchor #x under unlocked #out. Both versions show two x IDs through the first acknowledgement and converge after the ancestor unlocks. `clone_patch.ts:309–318` exempts the directly locked stale node from retirement. This is a real ambiguity for ID lookups, but I did not establish a new regression or persistent duplicate. Consider deferring the replacement while the old placement must stay visible.
- **Controls.** HEAD correctly replaced a directly streamed p with a div of the same ID and mounted the new hook. Main left both tags in that probe. Resetting x,y to z,y with a trailing non-stream empty-state element also produced the expected order on HEAD.
- I inspected component placement, removal batching, ignored content, Rendered reachability and destruction acknowledgements. I did not independently verify a separate server CID leak or premature destruction. Stubbed replies do not exercise server-side pruning.
- Temporary probe source and runner are in `/private/tmp/astra.Kzgfgz/` as `probe.test.js` and `run`. Earlier cases are marked test.skip to isolate later runs. Enable the desired cases and run `bash /private/tmp/astra.Kzgfgz/run` from the repository root, adding `main` to compare. The reproductions above are self-contained if the temporary files expire.
