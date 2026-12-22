# Independent review of sd-view-clone-links-streams

**Recommendation — hold release for three blockers.** Two are regressions against main. The third affects the new support for detached portals. The duplicate-ID case below also occurs on main.

Reviewed `git diff main...0f6797d5 -- assets/js/` with main at `128963a8`. Line numbers refer to HEAD under `assets/js/phoenix_live_view/`. No tracked changes or branch switches. I used the repository's Jest/jsdom setup, a joined view with a stubbed channel, and actual `view.update`, `putRef`, and `undoRefs` paths. For comparisons I mapped the same probes to a temporary archive of main's JS. No real network, browser layout or Elixir server was involved.

## Blockers

### 1. Moving a keyed child between two retained stream rows destroys its LiveView or hook

**Locations** — `dom_patch.ts:446–447, 884–928`, `component_places.ts:55–68`.

Start with stream 0 containing rows a and b. Put a child LiveView host with ID child, session s, parent root and root ID root in a. In one diff upsert both rows at -1, with a empty and the same host in b. Neither row leaves the stream. No lock is required.

* HEAD destroyed the child view, registered a different instance and left an empty host in b. Main preserved the host, its contents and the same child view. The probe checked the instance in the view registry and `isDestroyed()`.
* Repeating with `<div id="widget" phx-hook="H" phx-update="ignore"></div>` and client text "state" gave mount, mount, destroy on HEAD and lost the text. Main mounted once and kept the text. An unrelated lock made the widget probe pass on HEAD, so the two update paths diverge.
* Moving a nested stream container between these rows also lost its existing row. Main retained it. The simultaneous loss of the new insert is explained by finding 2.

Each existing row gets an independent `morph(existing, itemEl, true)`. The destination's keyed lookup cannot see the source subtree. The cross-root lookup in `onBeforeNodeAdded` only claims LiveComponents by CID. The descendant restoration at line 928 is for newly inserted rows. With b processed first, a fresh host is created in b before a discards the original. The old view is destroyed and the later child scan joins a replacement. Main's shared morphdom lookup can move the original.

**Fix and regression coverage** — Share claims for compatible, view-owned keyed descendants across touched existing rows, and defer final teardown until all destinations have claimed them. Exercise both directions with a real child view, an ignored hook, and an existing stream. Assert object identity, one mount, no destroy and retained client state.

### 2. Nested stream operations can be consumed before the outer row establishes the correct target

**Locations** — `rendered.js:470–487`, `stream.ts:78–138`, `dom_patch.ts:265–271, 677, 786–800, 904, 1131–1135`.

**Lost reset and insert.** Start with outer stream 0, row a, containing LiveComponent 1 whose root is `<div id="nested" phx-update="stream">` with row sub. In the next diff upsert a with the same CID and change the component root to `<section id="nested" phx-update="stream">`. Reset stream 1-0 with a single insert sub2. HEAD produced an empty section. Main produced the section with sub2. The equivalent plain nested container failed on HEAD both with and without an unrelated lock, and passed both ways on main.

**Ignored DOM is modified.** Keep the same outer row and wrap a stable nested stream in an existing `phx-update="ignore"` element with an ID. Upsert a with a nested append of sub2. HEAD inserted sub2 and mounted its hook inside the ignored subtree. Main kept only sub. This reproduced with and without an unrelated lock.

The renderer writes each marker after its entries, so the inner marker precedes the outer one. Extraction preserves that order. When the old inner container exists, the drain loop finds it, deletes the operation from the map and applies it immediately. Processing the outer row then replaces that container, taking the insert with it. In the ignore case the outer morph has yet to populate `ignoredContainers`, so the guard cannot see the boundary. Later drain passes cannot retry consumed operations. The stream entries have already been cleared from Rendered.

**Fix and regression coverage** — Track enclosing stream rows during extraction. Resolve their survival and finish their morphs, including deferred restoration, before resolving nested operations. Preserve the existing explicit-delete behavior under ignore. Test retained outer rows with an inner root replacement, an ignored ancestor, and a moved nested container. Assert final IDs and hook events on both patch paths.

### 3. A portal detached during an outstanding push can stay locked across reconnect

**Locations** — `view.ts:543–566, 687–700, 1213–1225, 1342–1384`, `view_clone.ts:462–464`, `clone_patch.ts:104–105`.

1. Render target #target and a surviving portal template pointing to it. Its wrapper contains button #btn showing "a".
2. Lock the button with `putRef` using loading and lock. Remove only the target in a server update. Verify the original button is disconnected.
3. Simulate a dropped connection with `onClose("error")` and no acknowledgment. Rejoin using `onJoin` with the target restored and button text "b". Send another ordinary update with text "c".

HEAD reattached the button still showing "a", carrying data-phx-ref-src=root, data-phx-ref-loading=0, data-phx-ref-lock=0 and phx-click-loading. The template reached "c" and the view retained its clone. The old push has no reply coming. This can leave stale UI through subsequent server updates until another qualifying unlock.

`dropPendingRefs` clears refs only in document. The detached wrapper survives close and escapes that scan. In contrast, `hasLocks` includes detached portal elements, and the join clone copies the registered wrapper. Replay skips the still-locked button. Main throws when the target disappears, so this is a gap in the new detached-portal lifecycle, not a claim that main handled this sequence.

**Fix and regression coverage** — Apply rejoin cleanup to retained off-document elements carrying this ref source as well. Reuse the scope discovery in `undoRefs`, including cross-view loading targets, without releasing unrelated refs. Assert fresh text, cleared pending state and no retained clone after rejoin.

## Non-blockers

**Pre-existing duplicate IDs under overlapping locks.** Lock a form and its button #submit together using `putRef`. While both are locked, remove the button in the server tree and render an anchor with ID submit outside the form. Both HEAD and main exposed two #submit elements and mounted the second hook before acknowledgment. Both converged to one after unlock. In `clone_patch.ts:315–326` the stale incompatible element is excluded from retirement when directly locked, while its locked ancestor prevents normal removal. Track separately as an existing limitation. This probe explicitly locked both elements. A normal submit's `disableForm` sets loading only on the form itself.

**Other checks.** Targeted controls covered a LiveComponent moving between a stream and regular DOM, a portal-to-page component transfer, a nested LiveComponent moving to a newly appended row, and an evicted outer row. I did not verify an independent server CID leak, premature CID destruction or severe performance regression. The probes do not establish exhaustive coverage or measure browser performance.

## Reproduction notes

The temporary probe file is `/private/tmp/astra.HbltZe/assets/test/check_test.ts`. It contains 21 cases including controls and exploratory checks. HEAD had 10 failing assertions across the findings above. Of the 11 selected comparisons on main, nine passed, one hit the missing-target exception and one reproduced the duplicate IDs. The full repository suite was not run.

From the repository root, while the temporary files remain available, run the focused comparisons with the following commands. The second uses only the archived main implementation with the same test helper and dependencies.

```sh
d=/private/tmp/astra.HbltZe
pattern='rejoin portal|move stateful|move nested stream|nested ignored|nested tag|move child|nested lock|nested LC'
node_modules/.bin/jest --coverage=false --reporters=default --runInBand --roots="$d/assets/test" --moduleDirectories=node_modules --modulePaths="$PWD/node_modules" -t "$pattern"
node_modules/.bin/jest --coverage=false --reporters=default --runInBand --roots="$d/assets/test" --moduleDirectories=node_modules --modulePaths="$PWD/node_modules" -t "$pattern" --moduleNameMapper='{"^phoenix_live_view/(.*)$":"/private/tmp/astra.HbltZe/assets/js/phoenix_live_view/$1"}'
```
