# Independent JS review of sd-view-clone-links-streams

**Hold release.** Four reproducible regressions against main (128963a8) at c53319a2. The first leaves a visible LiveView without a running view. The others affect stream identity, destruction and the public hook callback.

Reviewed the 12 files in `git diff main...HEAD -- assets/js/`. All locations below are relative to `assets/js/phoenix_live_view/`. No tracked edits, branch changes or bundle rebuilds.

## Confirmed release blockers

### 1. Removing a wrapper destroys a sticky LiveView moving into a lock

**Probe** — `removed wrapper sticky=true`. Put a joined sticky LiveView in a section, lock a sibling destination, then remove the section while moving the same sticky into the destination. Send a child update while parked and acknowledge the lock. On main the same registered root renders “new”. On HEAD the old view is destroyed during the move. After unlock the DOM still displays “old”, but `getRootById("nested")` is undefined. The equivalent non-sticky child passes. The portal-source variant also destroys the sticky on HEAD, though main has separate content problems there.

**Cause** — `view_clone.ts:309–338` filters descendants through the parent's ownership check. A sticky is its own root and has no parent ID, so it fails that check even though the copy still needs it. Discarding the wrapper reaches `clone_patch.ts:417–426` and `dom_patch.ts:1565–1572`, which destroy the view. Later `place` at `clone_patch.ts:320–337` reuses the linked DOM without running the new-node join path.

**Fix direction** — Treat a sticky host as movable by the view owning its parent, including inside a detached wrapper. Keep the sticky's internals private. Verify root identity, connected updates, a deferred update, and teardown on actual removal.

### 2. A non-stream placeholder updated into a stream item leaves a duplicate ID and stale UI

**Probe** — `promote placeholder`, both lock modes. Begin with a single hooked non-stream li#a showing “pending” in a stream container. In one incremental diff stop rendering the placeholder and insert streamed li#a showing “ready”. Neither server render contains duplicate IDs. HEAD mounts a second hook and leaves both rows in the document. Deleting a leaves the original “pending” row visible. Main updates the existing hook and removes the row on delete.

**Cause** — Extraction removes the incoming row before morphdom (`stream.ts:169–173`, `dom_patch.ts:1265`). Non-stream children are intentionally retained. The live map at `dom_patch.ts:1038–1059` includes only children already marked with a stream ref. The restoration lookup excludes existing descendants of the target. The insert at `dom_patch.ts:1123–1204` consequently creates a second node.

**Fix direction** — Match a same-ID direct non-stream child when promoting it, morph or replace it once, assign stream ownership and position it. Preserve unrelated empty-state rows. The documented persistence of non-stream items permits updates and does not justify duplicate IDs.

### 3. A client reorder after cloning evicts and reports the wrong LiveComponent

**Probe** — `reorder CID true`. Start with rows a and b containing CIDs 1 and 2. Lock an unrelated button, update unrelated text to create the copy, then use DOM prepend to sort the visible stream to b,a. Append c with limit -2 and unlock. Main and unlocked HEAD keep a,c, destroy hook b and report [2]. Locked HEAD keeps b,c, destroys hook a and sends `cids_will_destroy` for [1]. This persists after unlock. The probe records the first destruction message, without faking a server confirmation.

**Cause** — `dom_patch.ts:1038–1074` simulates limits against the copy's original order. `clone_patch.ts:207–295` preserves live reordering for untouched rows but receives membership already computed using stale positions. This goes beyond a visual order difference.

**Fix direction** — For a stream outside the lock, reconcile linked, visible row order before position-sensitive simulation. Preserve any pending server moves and hidden rows. Cover both limit signs and indexed insertion after client sorting.

### 4. Stream hooks lose the incoming rows on the normal patch path

**Probes** — `hook incoming row false` and `incremental stream hook false`. On a hooked stream container with row a, append b. Its beforeUpdate callback reads b on the detached target and sets a client attribute. Main provides b in both modes. HEAD without a lock supplies empty innerHTML, silently losing the optional mutation or throwing a TypeError for an unconditional lookup, aborting the patch. With an unrelated lock HEAD supplies a and b and the mutation works. The callback contract is described in `view_hook.ts:39–49`.

**Cause** — `stream.ts:173` strips rows before `dom_patch.ts:986` invokes the update callback. Forcing callback execution for stream operations cannot restore the missing content. The clone path instead builds a deep target from reconciled children.

**Fix direction** — Preserve incoming rows for beforeUpdate and the DOM callback, carrying their edits into stream application without double-morphing them. Test both a new and an updated row, with and without a concurrent lock.

## Non-blockers and follow-up

- **Performance risk.** Five jsdom samples per size timing a single unrelated component-only update plus unlock, starting each with a fresh button lock. Median HEAD vs main was 20 vs 2 ms at 500 repeated three-element groups, 81 vs 9 ms at 2,000, and 221 vs 23 ms at 5,000. The first diff constructs and links the entire view (`view.ts:1142`, `view_clone.ts` constructor). This is a substantial cost for repeated short locks with intervening updates. It does not measure ordinary replies that release the last lock before applying a diff. Browser profiling is needed before treating these jsdom numbers as a separate blocker.
- **Callback-added descendants.** `hook client child true` replaces the callback target's innerHTML with two nested hooked elements. Only the outer hook mounts under clone replay. Main mounts both. `clone_patch.ts:314` queues only the unmatched child. Walk its newly supplied descendants once. Lower priority because this requires a hook generating another hooked subtree.
- **Ignored stream CIDs.** `ignore reset` inserts a hidden CID beneath an existing ignored wrapper then resets the stream. Neither revision reports it. HEAD keeps CID 1 in unmountedAlive. The ignored branch at `dom_patch.ts:1008–1035` handles explicit deletes but drops resets. Consider tracking hidden rows by stream ref and clearing affected anchors on reset.
- **Simultaneous parent and streamed child diff.** `parent child` leaves the child at “old” on both revisions in both modes. Parent selection excludes the child even though the parent render no longer contains the consumed stream entry (`dom.ts:250`, `view.ts:1163,1313`). This synthetic combined diff is distinct from sequential component updates. Confirm server reachability before prioritizing.
- Controls included cross-stream moves, tag replacement, portal-to-normal moves, ordinary child parking and unlocked equivalents. The branch improved cross-stream identity and avoided main's duplicate old row on tag replacement.

## Verification and reproduction

TypeScript declaration build passed with output redirected to /tmp. Jest passed all 931 tests in 40 suites (coverage disabled, four workers). The separate 28-case diagnostic suite deliberately asserts expected behavior, including the failing cases above. HEAD had 14 failing cases and main had 7, with repeated variants and controls. These counts are not distinct defects.

Probes, runner, main source archive extraction and logs remain under `/tmp/astra.MA1239/`. From the repository root run `zsh /tmp/astra.MA1239/run head` and `zsh /tmp/astra.MA1239/run main`. Both use the same test helpers and installed dependencies, mapping production imports to the checkout or a git archive of main's assets/js. Probe source is `probes/probe_test.ts`. Logs are `head`, `main` and `suite`. No browser E2E run. Playwright's browser executables were absent, and the static bundles were deliberately left alone.
