# Independent review of sd-view-clone-links-streams

**Recommendation — hold release.** I found four correctness blockers in portal handling and a severe performance regression in clone replay. Three additional failures also reproduce on main. I list them separately so the release decision can distinguish existing defects from changes introduced here.

I reviewed the twelve files in `git diff main...47b147d6 -- assets/js/`. HEAD was 47b147d6 and the merge base was main at 128963a8. Line references below are for HEAD in `assets/js/phoenix_live_view/`. I exercised the real render, patch, lock and acknowledgement paths using Jest/jsdom, with stubbed channel traffic. I compared against an archive of main's JS using the same node_modules and test harness. No browser, real server, or full suite run. The temporary probes are in `/tmp/astra.4auiNW/probe_test.ts` and the performance control is in `/tmp/astra.4auiNW/control_test.ts`. Assertions express expected behavior, so failures demonstrate the issues.

## Blockers

### 1. A portal targeting a newly inserted stream row aborts the patch

**Regression against main.** Probe `portal to new streamed row false`. Start with an empty `<div id="rows" phx-update="stream">` and a sibling slot. In one update append `<div id="target"></div>` to the stream and render a sibling `<template id="tpl" data-phx-portal="#target"><div id="wrap">hello</div></template>`. With no locks, HEAD throws `portal target with selector #target not found` from dom_patch.ts:1319. Main renders “hello” in the row. With an unrelated button locked, HEAD also succeeds.

At dom_patch.ts:944–948, extractStreams removes the new row from the HTML before morphing. The loop at 1016–1027 runs every portal callback before applying any stream operation. The first lookup throws before the loop can make progress. Rendered has already consumed the stream entries at rendered.js:467–483.

Defer unresolved portals while stream insertions or restored subtrees can still provide their targets. Keep the missing-target error once the patch has settled. Test both a fresh row and a target inside an existing row updated by the same diff.

### 2. A detached portal loses stream operations and reports live CIDs for destruction

**Failure in the new temporary-target-loss support.** Probes `detached stream` and `detached stream CID`. A portal targets a conditional sibling and contains a stream list. Start with row a. Remove only the target, then delete a and insert b while the portal is detached. Restore the target. The list still contains a and lacks b. In a second run with an initially empty list and a new LiveComponent as the inserted row, the client sent both `cids_will_destroy [1]` and `cids_destroyed [1]` after a simulated successful first reply. The server had never removed this row. Main throws when patching the missing target, so the baseline also lacks support for this sequence.

The wrapper survives via the registry in dom_patch.ts:1317 onward, but findScopedById at 173–177 searches only the clone or document. With no lock it cannot resolve the detached list. Lines 1022–1043 treat the unconsumed insert as discarded. The delete is lost too. The cleared stream has no Rendered reference to protect the CID during view.ts:3422–3499 and 3544–3578. Reattachment cannot reconstruct those operations.

Resolve stream containers inside the owning view's detached wrappers, including the wrapper itself. Distinguish a retained off-document destination from a discarded row before classifying CIDs. Assert the exact restored rows and absence of either destroy message.

### 3. A nested LiveView added to a detached portal never joins on return

**Separate lifecycle failure in the new detached-wrapper path.** Probe `detached child`. Start with a portal containing an empty slot. Remove the target, add a child with id child, data-phx-parent-id root and a nonempty data-phx-session to the slot, then restore the target in a later diff. The child appears in the document but a spy on View.prototype.join records zero calls. Main throws while the target is missing.

The addition in dom_patch.ts:335–345 occurs while the wrapper is detached. View.joinNewChildren at view.ts:848–850 searches document, which cannot see it. Reattachment at 1430–1445 calls flushConnectedChildren (1316–1325), which visits only already registered children. No second addition callback occurs for the existing node.

Schedule discovery of new children when wrappers reconnect, including wrappers reattached by another view's sweep. Check that the new child joins once and existing children retain their instances. Fixing stream lookup alone will leave this case broken.

### 4. A component update silently reverses a portal target change

**Regression against main.** Probe `retarget then component`. Render targets A and B, an unrelated button, and a portal containing CID 1. Switch the selector from #A to #B. Verify the wrapper is under B. Lock the button, send only `{c:{1:{0:"three"}}}`, then acknowledge. HEAD moves the wrapper back to A. Main keeps it under B. A full portal update under the lock also passed on HEAD, which explains why a simple retarget test misses this.

The direct portal update at dom_patch.ts:656–669 teleports using the incoming template and refreshes content, but returns false without updating the source template's data-phx-portal attribute. ViewClone copies the stale template and imports the current wrapper (view_clone.ts:377–404). ClonePatch.collectChanges follows the component through its template and patchPortal reads the old selector and appends the wrapper there (clone_patch.ts:82–96, 371–410). Clone replay also replaces the live template content without synchronizing its selector.

Keep live source attributes and registry routing consistent on both paths. Regression-test retargeting followed by a fresh clone and a component-only diff, including the case where the old target has disappeared.

### 5. Bulk stream appends under an unrelated lock perform a document scan per new function component

**Regression against main.** Probe `bulk`. Start with N rows. Lock a separate button, append N new keyed rows each with one id-less HEEx root (`r:1` on a span), then acknowledge. I timed update plus acknowledgement, excluding setup, and counted document.querySelector calls for data-phx-id. All final row counts passed.

| N | main ms | HEAD ms | HEAD magic-ID searches |
|---:|---:|---:|---:|
| 250 | 23 | 128 | 250 |
| 500 | 31 | 424 | 500 |
| 1,000 | 63 | 1,541 | 1,000 |
| 2,000 | 153 | 5,651 | 2,000 |

ClonePatch.place (clone_patch.ts:282–304) tries adoption for every unlinked element. ViewClone.findExisting (view_clone.ts:349–364) issues a fresh document-wide attribute query for each generated magic ID without an HTML id. Every new span misses. With N existing rows this gives quadratic search work despite batched DOM insertion. Main issued zero such queries. In a diagnostic control returning null only for these known misses, HEAD took 272 ms at 1,000 and 844 ms at 2,000. These are local jsdom samples, not browser latency estimates. The query count and scaling make this a release concern for large lists even when the lock is outside the list.

Build a lazy index of eligible live magic IDs once per replay or track reusable candidates when links are retired. Preserve ownership, tag, fading and attachment checks. Add a query-count regression test alongside order and identity assertions.

## Non-blockers for this branch

These are real defects on both revisions. I would track them separately from regressions. The first two can abort an update or join.

- **Initial join can throw when a stream limit evicts a nested LiveView.** Probe `join limit child` uses an empty initial root and two connected-mount rows a and b with limit -1. Only a contains a child view. The harness stubs the child join transport and supplies its successful onJoin response. view.ts:573–605 discovers the child before stream simulation. The parent patch drops a as unmounted (dom_patch.ts:791–796). The queued child is still considered alive at view.ts:1002–1005 and attachTrueDocEl throws `unable to find root element for view` at 611. Cancel pending joins for children whose placements were evicted.
- **A new target behind a lock appears missing to a sibling portal.** Probe `locked portal target new` locks an empty section, then adds a target inside it and a portal outside it in one update. clone_patch.ts:375–385 looks only in document and the existing registry, throwing before unlock even though the target exists in the copy. Retry the portal when the target is published. Preserve errors for genuinely absent selectors.
- **Two overlapping locks allow duplicate IDs through a tag change.** Probe `duplicate locked` locks p#a and then its enclosing #outer. One diff removes the paragraph from #outer and puts div#a in an unlocked sibling. Both revisions expose two #a elements before acknowledgement. At clone_patch.ts:305–324 the stale node's own lock prevents retirement, yet creation proceeds. Its locked ancestor prevents normal cleanup. Defer publication or resolve the conflicting placement before insertion.

## Other checks and reproduction

HEAD passed the locked and unlocked probes for moving a hooked component between a stream and plain DOM in both directions, replacing a stream row's tag with hook or CID cleanup, transferring a row with a nested stream, and removing a portal source and target together with hook and CID cleanup. Several of these failed on main. I found no additional verified blocker in those controls.

From the repository root, while the temporary files remain available, run the following. The main comparison changes only module resolution to the archived source.

```sh
D=/private/tmp/astra.4auiNW
node_modules/.bin/jest --roots "$D" --testRegex probe_test.ts --reporters default --coverage=false --runInBand
node_modules/.bin/jest --roots "$D" --testRegex probe_test.ts --reporters default --coverage=false --runInBand --moduleNameMapper='{"^phoenix_live_view/(.*)$":"/private/tmp/astra.4auiNW/main/assets/js/phoenix_live_view/$1"}' --modulePaths "$PWD/node_modules"
```
