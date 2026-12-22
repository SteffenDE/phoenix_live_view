# Independent review of sd-view-clone-links-streams

**Hold release for four reproducible regressions.** Each loses server-rendered content, retains deleted content, or displays content from the wrong view. All four reproduced in both Jest/jsdom and headless Chromium against source built in /tmp. No duplicate DOM IDs are required in the starting or requested final trees.

Reviewed 3ba73bb6fd6ed995a1bc579822831ff3d4cf13cc against main and merge base 128963a84d56fe521b0db36e73e0001c89157920, scoped to `git diff main...HEAD -- assets/js/`. Source references below are relative to assets/js/phoenix_live_view at HEAD.

## Confirmed release blockers

### 1. Deleting a stream row also deletes its new ordinary DOM placement

**dom_patch.ts:560–583, 819–825, 1135–1176.** See `probe:63,84,124` in /tmp/astra-r6.

Start with rows a and b in a stream and an empty ordinary sibling list. In one diff send a delete of a and render `<li id="a">new</li>` in the sibling. Main ends with [b] and [a]. HEAD ends with [b] and []. An empty stream reset instead of the delete also erases the sibling. This happens without locks and the delete also fails with an unrelated button locked, even after ack. The incremental delete/reset cases omit static strings on the second stream diff.

With a hooked LiveComponent as the row, moving CID 1 to ordinary markup while updating it gives hook events mount, update, destroy on HEAD. The destination stays empty even after a subsequent component-only update. Main shows the latest text. This is lost placement, independent of whether the server prunes the CID.

The ordinary morph reclaims the outgoing row first. Its sticky data-phx-stream survives. The later search for client-moved rows finds that same element outside the stream and removes it. Track explicit claims for ordinary destinations and clear old stream membership, including the sticky operation. A cleanup pass for client moves must exclude nodes claimed by this patch. Test both delete and reset, plus a later reset after a successful transfer.

### 2. A reset of one stream rendered in two filtered containers wipes earlier results

**dom_patch.ts:1135–1176, 1487–1506 and stream.ts:104–174.** See `probe:19,136`.

Use two disjoint filtered comprehensions over ref "0", as in the repository's stream_fixes_test.ts N14 scenario. Start with [a] and [b]. Reset with the same full insert metadata for both comprehensions, but render c in the first and d in the second. Main gives [c] and [d]. HEAD gives [] and [d], with no lock, an unrelated lock, or the first container locked through the update. A separate incremental Jest case with the second group empty leaves both lists empty instead of [c] and []. LiveStream.annotate_comprehension/2 supplies the full stream metadata to each comprehension.

Each container applies a reset separately. The second searches the entire view for matching stream refs, treats the first container's newly inserted c as a moved old row, and removes it. Its finalSet is local. Main processes resets before inserting. Snapshot outgoing membership once per ref before any placement, or protect all final claims across containers while still removing genuinely displaced rows. Cover the empty last group and overlapping old/new IDs.

### 3. An unrelated lock makes stream deletion miss client-moved rows

**view.ts:1154–1183, dom_patch.ts:1135–1167, clone_patch.ts:239–328.** See `probe:79` for the strongest case, plus lines 26, 34 and 72.

Render stream one [a,b] and stream two [c] inside a separate optimizable function root for two. Lock a sibling button. Deliver a text-only diff to create the copy, then move b into two with appendChild, as a drag-and-drop hook might. Delete b from one in a later diff while two is skipped. Release the button. HEAD still shows [c,b] in two. Main shows [c]. HEAD without the lock also shows [c]. The second stream need never receive another patch, so the stale row can remain indefinitely. Moving b into an ignored external list instead also reproduces it.

The copy still has b in one. Its simulated delete succeeds there, so the moved-row fallback never looks for the linked page node. Replay only sweeps children of visited containers. If both lists are visited, even an unrelated text diff can instead undo the client move. Similarly, reordering [a,b] to [b,a] after the copy exists and appending c with limit -2 leaves [b,c] on HEAD instead of [a,c] on main with the unrelated lock. These are related symptoms of stale membership/order. Directly locking the list has different pre-existing behavior on main.

Reconcile linked live locations for outgoing items even when their current parent was skipped. Respect locks and current server claims. For positional operations, account for client order changes since copy creation without undoing pending server moves.

### 4. Stream reuse crosses a nested LiveView ownership boundary

**dom_patch.ts:292–306, 381–426, 524–550, 1112–1123.** See `probe:107,129`.

In stream one, put child LiveView kid in row a. Join kid with `<p id="match" phx-update="ignore">OLD</p>`. In one parent diff delete a and insert row b in stream two containing the parent's `<p id="match">NEW</p>`. With the source first and no locks, HEAD destroys kid but displays OLD with the child's ignore attribute still present. Main displays NEW. HEAD also displays NEW in the reverse order or with an unrelated lock. At no point does this require two simultaneously valid owners of the same ID.

indexStreamRestorable indexes every keyed descendant after detaching the outgoing row. takeStagedRestorable checks detachment and tag but not original ownership. The new row takes the child's private node and its ignore behavior. The copy path avoids this because nested view hosts are shallow copies. Stop indexing at child and sticky hosts and foreign portal boundaries. Allow the host itself to move when appropriate. Include a regression with a hooked or ignored descendant and assert the resulting DOM belongs to the parent.

## Confirmed non-blockers for this branch

- **Destination-first sticky transfer leaves an unbound host** (`probe:97`, dom_patch.ts:188–222, 404–439, 480–494, 1532–1538 and live_socket.ts:908–929). Move a joined sticky with text "playing" from a deleted row in the second stream into a new row in the first. Without a lock, HEAD leaves an empty host, destroys the original sticky, and has no root entry. The destination lookup excludes the sticky host, joinRootViews sees the old registration, then cleanup destroys it. Source-first and both locked cases work on HEAD. Main already leaves an unbound replacement in all four cases, with the old root pointing at detached DOM. Worth fixing, but not a new loss of functionality. Ordinary child LiveView transfers on HEAD passed all four variants including a later child update.
- **Two placements for one CID during a lock** (`probe:43`, clone_patch.ts:378–419). Move CID 1 out of a locked source and change its DOM ID from old to new while keeping the same tag. Both versions temporarily show two data-phx-component="1" nodes with distinct IDs. The stale retirement guard only handles tag changes. HEAD delivers the next component-only diff to the new placement and converges to one on unlock. Main misses the update. No persistent duplicate HTML ID in this probe.
- **Portal retargeting to an ancestor** (`probe:57`, dom_patch.ts:1860–1910 and clone_patch.ts:530–542). Moving the selector from #nested to its ancestor #target leaves the wrapper directly under #nested on both versions, locked or unlocked. contains() is already true. Use parent identity if direct placement is intended. Swapping two portal wrapper IDs between templates retained two wrappers in both versions.
- **Performance**. One Chromium sample in milliseconds, unminified local source, no server or forced layout. For 10,000 simple rows, initial insert / ten single appends / first unrelated locked text diff / ack were 20 / 34 / 5 / 0 on main and 31 / 49 / 19 / 0 on HEAD. For 1,500 simple portals, mount / ordinary text diff / first locked text diff / ack were 12 / 13 / 14 / 0 and 18 / 21 / 43 / 3 respectively. Copy creation can exceed a frame. These samples do not establish a severe performance blocker. The linear template lookup in view.ts:4031 per portal is worth profiling at larger counts.

## Verification and reproduction

- `node_modules/.bin/tsc --noEmit` and `git diff --check main...HEAD -- assets/js/` passed. `node_modules/.bin/jest --coverage=false --reporters=default --maxWorkers=4` passed 943 tests in 40 suites. Output in /tmp/astra-r6/tests.
- Independent probes are in `/tmp/astra-r6/probe`. Run `sh /tmp/astra-r6/run` to compare isolated source copies. See head.log and main.log there. The 36 assertions deliberately include failing edge cases and controls (21 failed on HEAD, 13 on main). Counts overlap and are not counts of distinct defects. The tests use View.update, putRef, undoRefs and simulated joins with the repository channel stub.
- From the repository root, `sh /tmp/astra-r6/browser` builds temporary esbuild bundles and runs the same scenarios plus perf in local headless Chromium via Playwright. browser.log records actual DOM observations for the first 34 cases and timings. The last two controls were added afterward and run in Jest only. Browser assertions are observational, Jest supplies the automated expectations. No full backend Playwright suite or other browser engines run. No tracked changes or priv/static rebuild.
