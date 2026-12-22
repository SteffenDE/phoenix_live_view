# Final pre-merge review of stream fixes and linked view clones

**Request changes on both branches.** Reviewed 2026-12-21. Both have independently reproducible cleanup regressions against main. The linked implementation fixes the base's deferred portal leak, but introduces a separate leak even on pages without streams or portals.

| Candidate | Merge blocker | Other priorities |
| --- | --- | --- |
| sd-stream-fixes at `40b4d0dc` against `128963a8` | Removing a newly deferred portal leaks its streamed component on the server (§2). | Preserve later portal operations and mount restored descendants (§§2–3). |
| sd-view-clone-links-streams at `7e5d17e2` against `40b4d0dc` and main | Two tag replacements under an unrelated lock permanently lose a parked hook and CID (§1). | Fix ignored first placements, direct portal teardown and target availability. Remove quadratic parked lookup (§§4–7). |

I read [guarantees](guarantees.md), [summary](summary.md) and [Round 5](review-codex-r5.md) first. I examined the production changes including `eab5beec..40b4d0dc` and `064aa750..7e5d17e2`, and used `d4f6ce26` as a linked control. All observations below are synthetic View diffs in jsdom, with separate messages for each update unless stated otherwise. The harness uses the real client patchers, Rendered, hooks and refs, with stubbed transport. Paths for code references are relative to assets/js/phoenix_live_view at the revision discussed. No example requires preserving DOM across a genuine removal gap. In §4 a fresh child join is exactly what should happen.

## 1. HEAD overwrites an incompatible parked node and permanently loses its cleanup

**High, linked regression against main and base, also present at d4f6ce26.** Public hook lifecycle and eventual component cleanup. [Three tags](probes-codex-final/probe_test.ts#L294), [two tags and reversal](probes-codex-final/probe_test.ts#L270). See view_clone.ts:180–185,210–242,266–293, dom_patch.ts:502–521 and view.ts:1227–1271.

1. Render an ordinary div from containing CID 1, a p with id card and phx-hook Card. A sibling button lock is outside from. Lock only the button.
2. Replace slot 0 with CID 2, an article with id card and the same hook name. Use a fresh component definition in the diff. The p has left the page and has no compatible destination. HEAD mounts the article but keeps the original hook registered and parks the p. Both hook instances are live.
3. Before ack, replace slot 0 with CID 3, a div with id card and the same hook. Empty ack the button. Resolve every will and destroyed request in order, accepting all requested deletions. There is no intervening render or reintroduction of the old CIDs.

Each completed server state has exactly one DOM ID and one placement. Expected three mounts, two destroys, only CID 3 remaining. **HEAD mounts three, destroys one, reports and prunes only 2.** The page has a single div and the clone is gone, yet getHook(originalP) still succeeds and Rendered contains 1 and 3. No will for 1 means no server deletion opportunity. The same failure occurs with plain keyed elements without CIDs, and with direct stream rows reinserted under one row ID. One replacement alone delays cleanup until ack but eventually completes it.

Main and base without a stream, and HEAD without a lock, destroy both obsolete hooks and prune 1 and 2. Base also passes the streamed variant. Main's stream variant independently leaves three DOM elements, so use the ordinary slot to isolate the regression.

ViewClone.has checks key membership alone. Each incompatible old root appears wanted because its replacement has the same ID. The second parked.set overwrites the first entry. destroyUnusedParked can only see the last one. Matching a key should establish an actual compatible destination before parking a root. Extract wanted descendants from incompatible wrappers, finalize the obsolete root, and ensure overwrites cannot silently drop ownership. Test a third distinct tag as well as a reversal, on both ordinary and streamed roots. Assert hook registration and both deletion phases after ack.

## 2. Base loses deferred portal state, including the only record of a removed CID

**High, new cleanup regression in 40b4d0dc.** [Settled deletion](probes-codex-final/probe_test.ts#L258), [extra tick and controls](probes-codex-final/probe_test.ts#L215), [stream operations](probes-codex-final/probe_test.ts#L71), [component edit](probes-codex-final/probe_test.ts#L97). Base dom_patch.ts:208–233,331–335,513–528,624–635,921–961,1117–1209 and View.afterElementsRemoved.

Start with an empty target, empty section from and a sibling counter. Lock from. Add template row targeting #target with wrapper _lv_portal_wrap_row, stream comments and one direct hooked p card, CID 1. The insert is ref 0, append, no limit. In the next diff clear from entirely. Empty ack, then drain the cleanup handshake. No early application callbacks are expected. The server must release 1.

| Revision | Hook log | Cleanup for 1 | Remaining CIDs |
| --- | --- | --- | --- |
| Main and eab5beec | mount, destroy prematurely | will, destroyed | none |
| 40b4d0dc | empty | neither | 1 |
| HEAD and d4f6ce26 | empty | will, destroyed | none |

A later counter tick does not rescue base. The same list outside a portal passes on base. The new connection check correctly prevents the temporary teleport. Removal now discards the template without visiting its inert content. Regular descendant selectors cannot cross template.content. The recursive handling for evicted incoming items does not cover this path. Collect CIDs through deleted private portal content, taking account of moves and still-live placements, without running application removal callbacks on invisible nodes.

**Related inherited stream data loss.** With the same locked new portal, initially insert plain rows a,b. Before the empty ack append c in a second diff. Base and main show only c. Deleting a instead shows an empty list rather than b. Empty reset and unrelated counter controls pass on base. A component-only edit from details to edited before ack still shows details on base. HEAD passes these cases. The base template update replaces content with a clone of incoming HTML after extraction stripped rows. Finding the container inside that replacement cannot recover prior operations. Reconcile deferred template content incrementally and route component-only edits into it. These are continuous placements throughout.

## 3. Base still skips the first mount when the transferred card is inside a new row

**High lifecycle defect, adjacent to Round 5 #4, present at eab5beec.** [Both list orders and source shapes](probes-codex-final/probe_test.ts#L141). Base dom_patch.ts:359–398,756–766,798–810,857–863.

Render empty streams from and to. Lock from. Insert hooked CID 1 as direct row card in from, or inside a row outer. In one subsequent diff delete the source row and insert row wrap in to with unchanged CID 1 inside. Ack from. Both orders and both shapes show details in to but log no mount and getHook(card) is false, including after ack. No reports. HEAD mounts exactly once. Main also fails, showing details without a hook source-first and an empty skip shell destination-first.

The fix checks unmounted on the restored row itself. restoreStreamDescendants marks a restored child in restoredNodes and notifyAddedTree skips that entire branch. A nested card also need not carry its private parent's marker. Track first connection through subtree reclamation and run added notifications exactly once after the final morph. Keep the existing direct-row tests. Separately, moving an ordinary hooked component with a retained inner stream into an empty stream in one diff loses the original hook and old row on base. HEAD passes in both directions. Main loses the incoming card in this control. See [ordinary to stream](probes-codex-final/probe_test.ts#L191).

## 4. Direct portal removal leaves a joined nested LiveView bound to dead DOM

**High inherited defect on all three revisions.** [Removal and continuous move controls](probes-codex-final/probe_test.ts#L166), [same-ID reinsertion](probes-codex-final/probe_test.ts#L235). HEAD dom_patch.ts:525–549,1124–1165 and view.ts:947–956,1361–1401.

Put a portal directly in section from, pointing to an existing target. Its wrapper contains a hooked article and a joined child LiveView with id child. Remove just the template in one update, either unlocked or behind a lock on from followed by an empty ack. The wrapper disappears, the article hook is destroyed and its CID is reported, but child.isDestroyed() stays false. Removing an enclosing div instead destroys the child on HEAD. Moving the card directly out in one diff correctly preserves the child.

A smaller control uses only the nested view in the portal. Remove the template, then add a child with the same ID in a later diff, directly or in a portal. socket.getViewByEl(newChild) resolves to the old View whose el is the detached original. The new element is empty. This is a stale child registry entry, independent of optional DOM retention.

Direct teardown calls onNodeDiscarded on the wrapper alone and drops the portal ID. afterElementsRemoved walks hooks and CIDs but does not destroy nested Views. joinChild then finds the old ID and skips joining. Consolidate wrapper teardown with the sweep's recursive child cleanup after extracting survivors, allowing all same-diff claims before irreversible destruction.

The [Round 5 transition control](probes-codex-final/edge_test.ts#L72) also still leaves a hooked portal visible after an enclosing phx-remove transition drains on all three without locks. HEAD reproduces on empty ack too. Transition completion needs a portal sweep.

## 5. Ignored components first introduced while hidden fall outside the retry set

**High inherited correctness gap in the new HEAD coverage.** [Single component](probes-codex-final/probe_test.ts#L83), [parent and child](probes-codex-final/probe_test.ts#L226), [previously visible control](probes-codex-final/probe_test.ts#L202). HEAD view.ts:1041–1054,1344–1358,3317–3365 and rendered.js:493–539.

Render an empty existing div ig with phx-update ignore, empty normal to and a counter. Add CID 1 inside ig. Its missing DOM is intentional. Send an unrelated full counter tick, then in one update clear ig and place the unchanged CID in to. With a parent article 1 containing hooked p 2, one tick suffices. **All three revisions display a blank data-phx-skip root without a mounted hook.** Removing the last hidden reference instead sends no will for either CID. The single-card probe uses two ticks and shows the same failure. There was never an absent server state between the two placements.

noteIgnoredContent sets a boolean. resetHiddenComponents resets changed CIDs once. Rendering the tick consumes the reset even though ignore still suppresses placement. ignoredRemovals gets entries via a destruction candidate, which a first hidden placement never generated. Track new hidden references as well as discarded DOM, renew their render eligibility, and release them once unreferenced. Avoid reporting every missing CID indiscriminately. The latest code correctly handles an initially visible parent moved into ignore, then given a new hidden child, including returning, removing or replacing that child. I did not see a missing-CID exception in these probes. The failures here are blank content and absent cleanup.

## 6. A valid portal target can be unavailable during replay

**High inherited exception, plus a HEAD callback timing problem.** [Targets](probes-codex-final/probe_test.ts#L97), [connection at hook registration](probes-codex-final/probe_test.ts#L283). HEAD clone_patch.ts:55–71,339–374.

Lock empty section to. In one diff introduce a portal source in free from and its unique target div in to. All three throw “portal target with selector #target not found” during that update, before ack. The target exists in the completed server tree and in HEAD's copy. This differs from an application specifying a missing target. Defer the portal when only a lock prevents target availability and retry on release. Keep diagnostics for genuinely absent targets.

If target initially exists in from and moves into locked to in the same diff that introduces the source, main and base throw. HEAD completes, but the hook logs mount before ack when card is absent from the document. At maybeAddNewHook the element's isConnected is false. With a stationary target it is true. HEAD shows details after ack. ClonePatch processes portals before discarding obsolete placements, so the old target can still be found just before it parks. Test actual connectivity in mounted and ensure deferred children join on attachment.

A narrower timing case in the same runner parks host CID 2 in to, then removes only its portal via a component edit while retaining host. HEAD keeps external details until ack, then cleans up. Deleting the entire parked host now passes. I would clarify the intended timing for partial edits to a still-parked host separately from the explicit whole-host guarantee.

## 7. Measured performance cliffs

* **HEAD, high for large locked moves.** [Count probe](probes-codex-final/probe_test.ts#L178), view_clone.ts:266–282. Move N keyed sibling divs from free from to locked to. While they are parked, add N unrelated new keyed divs in a third free region. For every new key, findExisting misses the map then calls querySelector on every parked root, even leaf nodes. At 100 and 300 this produced exactly 10,000 and 90,000 descendant queries, about 23 and 156 ms in the recorded jsdom run. Main and base used zero such queries and about 3–10 ms, though they do not provide equivalent parking. d4f6ce26 has the same scaling. Index parked descendants once per reconciliation, validate claims and invalidate on park/extraction. A leaf fast path alone misses the general case.
* **Base, scoped residual cost.** [Transfer probe](probes-codex-final/probe_test.ts#L245), dom_patch.ts:295–304,1177–1209. Populate a locked empty source privately. Transfer 50 or 150 plain rows via explicit deletes to a destination earlier in template order. Base issues 50 or 150 lock scans. HEAD issues zero and also settles correctly. Main issues zero but duplicates the rows across lists. This is a smaller workload than the fixed fresh-insert regression. Cache deferred roots or build a lazy index on the first transfer miss.
* **Static risks, unmeasured.** Once skippedComponents is set, a long-lived ignoredRemovals entry can require collecting placements and walking Rendered on each nonempty update. The waiting-parent work is guarded, but the comment about O(diff) describes that local check only. The portal sweep can rescan the document per nesting level. simulateStream's no-limit append/prepend optimization is useful. Repeated bounded prepends and negative-limit evictions still shift or copy arrays. Avoid a blanket linear complexity claim.

## What passed and what to change before merge

The Round 5 direct cases are materially better. The previous new deferred portal's first rows mount once on base, direct invisible-row transfers mount in both orders, and the invisible remove command stays silent. The 2,000-row fresh insert control completed in about 230 ms on base. HEAD cleans up the parked host on a combined unlocking delete, preserves the hook, inner row and joined child on portal wrapper replacement, and passes the tracked intermediate-child and ignored-reference cases. I found no reason to restore genuine-gap parking.

The stream simulator and explicit placement bookkeeping are useful separations. The riskiest remaining complexity is ownership spread over discard callbacks, portal sweeps, parked maps, pending transitions, component reports and ignored-reference retries. The two leaks above involve losing the last owner before cleanup. Centralize disposition of a removed subtree and document which layer owns hooks, joined views and CIDs for live, private and parked elements. Make incompatible parked-key collisions explicit. Add assertions for registered hooks and surviving CIDs after replies, even when the final HTML looks right.

The base changes five production files (+994/−216). The linked layer changes ten more relative to base (+2,053/−695). HEAD's DOMPatch and View are 1,330 and 3,518 lines. Consider factoring the CID traversal and reporting logic out of View. The recursive walkers in reReportAbsentDiffCIDs and withRenderedChildren must agree about protocol metadata while handling different kinds of trees. State those differences in one place. Replace remaining review shorthand such as “Codex R2 #3” in base dom_patch.ts and “R2-3” in HEAD view.ts with behavioral explanations. The eight-pass operation drain in both patchers needs a documented reason or a progress-based termination condition with diagnostics for unresolved work.

**Merge order.** Fix §2 and the descendant notification path on the standalone branch first. Carry the behavioral tests into HEAD even where it replaces the implementation. Fix §1 there and add the parked lookup count test. Treat §§4–6 as explicit release decisions if split into separate fixes. They predate this round and still violate user-observable behavior.

## Verification and limits

* Verified branch tips and main. Archived source trees under [probes-codex-final](probes-codex-final/). No tracked edits or branch switches. Diff whitespace checks clean for both layers, main to HEAD and the recent deltas.
* TypeScript --noEmit produced no diagnostics. Base [27 suites, 496 tests](probes-codex-final/40b4d0dc.suite) and HEAD [39 suites, 795 tests](probes-codex-final/7e5d17e2.suite) passed, including the default lock and ownership runs. Repeated 29 prior probes per main/base/HEAD. New runner executes 68 cases per revision. It intentionally leaves target exceptions uncaught. Most other cases log observations, so a green individual test only establishes execution. Compare [main](probes-codex-final/128963a8.probelog), [base](probes-codex-final/40b4d0dc.probelog), [HEAD](probes-codex-final/7e5d17e2.probelog), [earlier base](probes-codex-final/eab5beec.probelog) and [linked control](probes-codex-final/d4f6ce26.probelog).
* The settled deletion probes simulate successful replies for reported absent CIDs. Server deletion is per marked CID in lib/phoenix_live_view/diff.ex:340–368. An unreported CID cannot be pruned by that handshake. No live server timing or browser E2E confirmation. [Chromium aborted with SIGABRT](probes-codex-final/browser.log) during Playwright launch. Timings are directional. Selector counts, callback logs and retained IDs are the stronger evidence.

Run from the checkout root with the archived trees in place.

```sh
p=.workspace/lock-issues/probes-codex-final
bash "$p/run" 7e5d17e2 40b4d0dc 128963a8 eab5beec d4f6ce26
bash "$p/prior" 128963a8 40b4d0dc 7e5d17e2
```
