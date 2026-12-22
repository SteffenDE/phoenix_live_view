# DOM locking and streams — engineering assessment

22 December 2026 · sd-view-clone-links-streams `8057f857` · sd-stream-fixes `538b2369` · main `128963a8`

**Keep the linked clone architecture and request changes before shipping.** This is the first version I would be comfortable taking through a bounded merge checklist. I would stop the architecture search. I would also hold a release of either tip today. There is a reproducible missing-component exception with a valid portal target, a real difference between locked and unlocked stream transfers, and incomplete CID cleanup. The dependency actually installed here hides another reproducible failure.

The stream layer is worthwhile independently. Review it separately, but ship the combined result together if possible. The base spends considerable code servicing private lock clones that the next layer deletes. Shipping that intermediate implementation commits us to supporting its failures too.

## Evidence and scope

I verified the branch tips and ancestry, read the seven requested documents, compared the production and test changes and checked the server deletion handshake. I used git archives under [astra-probes](astra-probes/) without changing branches or tracked files. I treated [guarantees](guarantees.md) as the current contract. The “current results” in [bugs](bugs.md) describe an older linked branch. The two verification reviews tested `1d52e9c4` and `cd8859f5`. Their verdicts do not transfer automatically.

* With the lockfile's **1f62b767** mapped from the local morphdom repository, [HEAD](astra-probes/8057f857-pinsuite) passed 845 tests in 40 suites and [base](astra-probes/538b2369-pinsuite) passed 508 in 27. HEAD also passed 845 with the installed **d0397c55**. This includes the default lock and ownership runs of 500 seeds each. TypeScript with no emit passed on HEAD. Both diffs against main passed whitespace checks.
* I reran the [Codex verification and recorded HEEx wire probes on HEAD](astra-probes/8057f857-replay) and [base](astra-probes/538b2369-replay), selected [Claude probes on HEAD](astra-probes/8057f857-probe) and [base](astra-probes/538b2369-probe), and older portal and Rendered tests. Several harnesses print observations. A passing Jest status there says the harness ran. The recorded wire test replays prior server output.
* [Additional probe source](astra-probes/8057f857/assets/test/astra_check_test.ts) and results for [HEAD](astra-probes/8057f857-check), [base](astra-probes/538b2369-check), [main](astra-probes/128963a8-check) and [HEAD with the bump](astra-probes/bump-check) are synthetic jsdom tests exercising real View.update, putRef and undoRefs. Each update is one message. The server model marks and confirms deletions. The log prefix “head” enables the same variants on all revisions, so use the filename for the revision. The two exceptions in the HEAD log are intentional reproductions. Other failures require inspecting the observations.
* I did not run a new Phoenix channel, browser suite or browser benchmark. Browser results below come from the supplied reviews. In particular I would not infer native focus, file submission, custom-element callback timing or frame latency from jsdom. The reported Chromium 249/249 is useful evidence for the linked line. The recorded standalone 244/244 predates the final base changes.

## What still fails

### 1. A unique portal target can be replaced in one update and cause a later render to throw

**High, inherited, release blocker.** See “class replacement” in the additional probes. Start with `<section id="first"><div class="slot"></div></section>`, a sibling portal targeting `.slot` with a hooked CID 1 inside its wrapper, and a counter. Change only the section to `#second` with an identical unkeyed slot. The portal source is unchanged and skipped. Every completed server state has exactly one target and one placement. No lock, transition, gap or invalid overlap is needed.

On all three tips the new slot is empty, the hook is destroyed, and the client sends **both** destruction messages for 1. Allow both replies before ticking the unrelated counter. The next render throws `Cannot continue render due to missing component: 1`. Replacing the ancestor with a stable **ID on the target itself** is a passing control. With an unrelated button locked on HEAD and an empty ack before cleanup, the CID survives but the slot remains empty even after the tick. The morphdom bump alone fixes neither case.

The docs require a unique selector, which this example supplies. This is stronger evidence than temporarily removing the only target. A permanently absent selector can reasonably be an application error. It cannot explain this result.

There are two failures. Teleporting is driven by source visits, so replacing a target can strand a skipped source. Then the removed-element fast path in `view.ts` (`findDeadCIDs`, around 3320) bypasses the Rendered graph even though the source still refers to 1. It can do so again at confirmation. The server marks and deletes individually (`channel.ex` 175–188, 235–244 and `diff.ex` 340–375, 871–889). With no intervening render to revive 1, an affirmative response is plausible. This is a modeled handshake, not a live-server trace.

**Fix both placement and liveness.** Retain target ownership across replacement, reconcile affected sources once destinations settle, and protect their CIDs in both phases even if the source is skipped. Keep the existing wrapper and its stream history where compatible. A reachability guard alone leaves a blank target. A global render on every update risks undoing the client-state win. Port the relevant behavior and tests from `a481af55` to both live and replay paths. Add the above case with a post-confirmation tick and real HEEx. Test a target hidden behind a lock separately from a permanently invalid selector.

I ran the [historical portal suite](astra-probes/8057f857/assets/test/integration/astra_adapt_test.ts) with its private registry name adapted. [HEAD](astra-probes/8057f857-adapt) passed 20/32, [base](astra-probes/538b2369-adapt) 15/32 and [main](astra-probes/128963a8-adapt) 14/32. Those are diagnostic comparisons, not 12 independent public bugs. HEAD already passes unchanged component moves into, out of, between and into nested portals and the child-view destruction cases. Remaining failures cluster around missing/restored targets, target replacement, old-target transitions and rejoin. One checks a stale registry entry after the modal and wrapper vanish together. In `removeUnusedPortals` an absent wrapper has no source attribute, so the loop continues without retiring its ID. Rejoin is outside the connected-session contract. Do not blindly cherry-pick the whole rerender implementation.

### 2. Source-first sibling transfer loses a nested stream under a lock

**High for the linked approach, synthetic differential.** See “siblings” in the additional probes. Two sibling LiveComponents own streams A and B. A has a hooked plain section `#i` containing a stream `#inner` with row `#kid`. B is empty. One component-only diff deletes i from A and inserts i in B with the same inner container and no new inner operations. Source patches first. No component is duplicated. With no lock HEAD keeps kid and the hook. Lock A, B **or an unrelated button**, deliver the same diff, then empty-ack. The hook remains mounted once, yet inner is empty. The bump gives the same result. Main and base lose kid even unlocked and remount the hook.

The unlocked path shares `StreamTransferState` between sibling patches (`view.ts` 1040–1090). `patchClone` shares ComponentPlaces but constructs each DOMPatch with its own stream staging. A plain row has no CID for ComponentPlaces to save. The first patch can discard its only complete copy before the second claims it. Adopting live nodes later cannot reconstruct omitted children in the copy.

Share transfer staging for the whole clone diff, drain unclaimed removals once, and test both patch orders with nested rows, an actual child view and a pending descendant edit. Do not run live teardown callbacks on copies. The existing sibling test in `stream_review_test.ts` around 582 covers the unlocked hook and child, which would miss this failure. Validate the exact nested stream shape against HEEx before generalizing it to every transfer between distinct stream owners. The observed locked/unlocked discrepancy is real at the client boundary. This probe uses a plain row, not a claim that the ordinary N19 LiveComponent-card tests fail.

### 3. CID liveness has holes in candidate collection

**Reproducible, inherited.** A graph walk can classify only the candidates it receives.

* In “swap” render CID 1, then 2, then 3 in successive updates, each as `<p id="k" phx-hook="Hook">` in the same slot. One placement at a time. With no lock, a wrapper lock or an unrelated lock, all three tips display 3 but send no reports and retain 1, 2 and 3. For the locked wrapper even 2, which was never shown, leaks. The Claude P1 variant p → article → p on HEAD reports 2 but retains 1 and 3. DOM reuse is fine. Retaining each retired server instance indefinitely is not. Capture the old view-owned CID before an in-place attribute change or removal in both paths and classify it at batch end. Include transitions to ordinary HTML, nested children and moves elsewhere in the same update. Do not destroy merely because the old slot changed.
* In “join limit” the connected render inserts a and b containing CIDs 1 and 2, with limit −1. Only b appears. All three send no cleanup for 1. This is connected mount, distinct from the exempt disconnected render. `applyJoinPatch` deliberately disables ordinary pruning to avoid reporting old-generation DOM. Keep that safety. Track only discarded **incoming** CIDs from the current join and check after placement, including update-only misses. Add a real-server cleanup probe. The evidence here is the missing report, not a measured server heap leak.

I would fix these in the same series. The first can grow with ordinary slot churn and directly contradicts eventual release. The second is bounded per join and can be split out if explicitly tracked.

### 4. Incompatible-tag transfer still exposes duplicate IDs

“filtered” switches the sole row i from `p#i` in A to `div#i` in B using the same ref and opposite filters. Lock A first. Both tips expose two i elements before ack, then one in B. Main retains both after ack. Compatible-key continuity does not require reusing a p as a div. Intermediate uniqueness still matters for selectors and event targeting. This is the documented R3 exception, confirmed again. Retire the obsolete placement when publishing the replacement or defer publication until safe. Test the intermediate DOM and a second operation before ack. I would close it before claiming the uniqueness rule without qualification.

### 5. The standalone base is still a partial solution

The recursive deferred-template merge at `538b2369` fixes the original dropped-content and nested-append probes. Both tips now report dropped direct and nested content and preserve the first of two deferred inserts. But the base still has these failures with an existing target.

* Lock the source, create a portal with CID 1, send only a component edit, empty-ack. It mounts “details” instead of “edited”. HEAD mounts “edited” once. Main also shows stale content.
* Start with an **existing empty portal**, lock its source, insert a private streamed CID, then remove the whole template before ack. The Codex “private existing” replay on base retains 1 without a report. HEAD confirms removal. Compare `discardDeferredPortalContent` at base lines 1154–1166. A live wrapper ID does not prove that the private children ever reached it.
* Claude B5 moves a visible card into a deferred portal. Base confirms deletion while locked and exposes a skip shell. The recorded ignored-row wire move also yields a visible empty shell on base. HEAD renders the card in both. The ignored-state exemption does not excuse a blank visible result.

For a separate base release, also retest the earlier private-clone transition timing, S9 checkbox replay, and existing-row and sibling transfers. The recursive merge cannot fix general component-only targeting or cross-clone ownership. Avoid another large round of private-clone machinery if HEAD will replace it immediately.

The fade timing issue also reproduced in the Codex replay. Lock the source containing a transitioning shell, remove the shell, immediately empty-ack and inspect at the queued DOM update. Base still has shell and card, one mount and no report. HEAD removes both and reports once. Both pass without the source lock. Confirm browser timing before estimating frequency.

## Coverage against the agreement

| Area | Judgment on 8057f857 |
| --- | --- |
| E1–E6, E8–E10, E7 | Strong for compatible keyed moves, nested releases, cross-view refs, combined reply patches and loading state. ElementRef separates release from notification. View.undoRefs releases eligible refs, applies the reply and flushes views before undo listeners. E7 correctly keeps a still-visible card's own lock. The incompatible-tag case above prevents a blanket uniqueness claim. |
| C1–C6, N2 | ComponentPlaces, clone-aware parent lookup, reset on removal, diff candidates and batched rechecks address the old lost edit, skip, never-mounted and revived-while-absent failures. The previous C6 verdict is stale. Removal without a discarded element and skipped portal sources remain counterexamples to comprehensive cleanup. |
| S1–S9, N5–N10 | Strong for ordered deltas, scoped reset, mixed positions, one teardown per eviction, limits that exclude empty-state children and S9 preserving current controls. S8 needs the effect of every intermediate eviction. The copy retains that history. S6 must be read with the later genuine-gap exclusion. A truly absent component has only the last stored stream delta per stream. |
| N12, N14, N19, N20 | Substantial gains for filtered and cross-list moves, component cards with comments and detached child views. The child tests inspect actual component text and deleted rows on return. Keep both new transfer cases above. |
| F1, N11, forms and events | Focused input protection, explicit opt-in, reentrant pushes, file fields, restored buttons, event-only replies and child-view locks have targeted coverage. A blurred unsynchronized value is a compatibility observation. Preserve the native formdata and browser focus checks in CI. |
| P1, P2, transitions | Strong source-lock, teleported-lock, parked source, nested teardown and dropped deferred-content coverage. Target lifetime is the remaining substantive portal problem. Keep the separately documented same-ID return during an active phx-remove fade on the issue list. |
| Ignored content and plain templates | Keep the current root anchors. The recorded early, late and locked wire sequences on HEAD show a real card and a mount. Rejoin and stale response probes pass. The [simplification experiments](ignored-cids-review/README.md) lost visible content or cleanup. Ordinary template text staying inert is inherited. |
| N1, N3 | Both independent fixes are absent. Evidence and priority below. |

The tests are unusually good at checking intermediate states. They still sample a small space. The lock model uses 15-step runs and the ownership generator has its own distribution. Neither proves portal target replacement, arbitrary real-server stream combinations or browser lifecycle parity. The five new Kanban tests and focused integration tests are particularly valuable. Preserve the named reductions alongside fuzzing.

I excluded overlapping server placements N4, N13, N15–N18 as originally reproduced, unsupported arbitrary client reorders, deprecated append/prepend and preservation of hooks or previous stream history across an actual unlocked gap. A split removal and return still must render correctly and survive stale confirmations. Ignored-only new components may legitimately lose assigns. Rendering crashes, empty visible shells and leaks remain actionable. I would keep the removal of pendingRemoval. Restoring it would lengthen clone lifetime and complicate teardown for a guarantee we explicitly declined.

One lower-priority semantics question appeared in “limit”. Updating existing b in [a,b,c] with limit +1 leaves all three on every revision. In `simulateStream` only the insertion branch enforces limits. The docs describe both pruning as new items arrive and a limit on stream_insert. Specify and test what happens when the only operation is an update with a tighter limit. I would not classify this as a new regression.

## Architecture, cost and alternatives

I measured raw production diffs against main under assets/js and lib. For comparable bundle sizes I used esbuild 0.20.2 on the same entry point, ESM, minification, external phoenix, LV_VSN 1.3.0-dev, the same installed morphdom and gzip -9. These are comparison builds, not published assets. Small differences from the notes are expected.

| Revision | Raw additions / deletions | Net | Gzip bytes |
| --- | ---: | ---: | ---: |
| main | — | — | 38,980 |
| stream-fixes | 1,110 / 234 | 876 | 42,034 |
| linked HEAD | 2,822 / 627 | 2,195 | 47,539 |
| pending-streams f9eed836 | 2,658 / 466 | 2,192 | 45,426 |
| rerender 681aabd4 | 2,321 / 783 | 1,538 | 44,519 |

HEAD adds **8,559 bytes or 22%** to main, 5,505 over base and 2,113 over pending. It adds 1,319 net raw production lines on the final base. The ~1,087-line, ~44 KB linked estimate is historical. Raw counts and non-comment counts in the notes are different measures. Pending-streams actually forks at `a9be01fb`, not `538b2369`. Its smaller suite and earlier stream engine make a direct performance or correctness ranking provisional.

**Why keep linked replay.** Main's per-element clones make two questions depend on which ancestor a lookup happens to find. Where is the latest server version, and which live node should display it? Nested private copies, the partial-shadow experiments and vendored morphdom all struggled when those answers diverged. HEAD represents the latest version in one inert view and explicitly links the live nodes. The first patch still does matching. The second follows links and dirty paths, including blocked descendants left in visited. ComponentPlaces holds claims within one update. Parking covers an actual locked destination. Child views own their deferred updates. No wire or server migration is needed. This is a useful separation of responsibilities.

**Where complexity moved.** ViewClone is 396 lines, ClonePatch 402, ComponentPlaces 122 and stream.ts 287. ClonePatch is a second renderer with real placement, attribute, template, stream, discard and callback semantics. It shares DOMPatch callbacks and delegates form properties to morphdom, which helps. It still independently chooses traversal, movement and callback timing. For example, ordinary children use insertBefore, stream rows use moveOrInsertBefore, selects re-enter morphdom, and portal replay bypasses the ordinary template path. Newly added descendants, hook-mutated targets, focused selects, namespace attributes, ignored islands, scripts and custom elements are long-term parity risks. The missing sibling transfer staging is already a concrete example of drift in the two paths leading to replay.

**Alternatives.** Pending is the credible performance fallback. One patcher, cheaper sparse locks and less duplicated DOM are valuable. Its roughly thousand-line PendingPatch still merges and steals skipped subtrees, subsumes pending descendants, simulates queued deltas and computes reachability across parked roots. That is a second reconciliation algorithm even with one DOM writer. It has not earned equivalent confidence under the later reviews. Extra client marks on one seed alone would not disqualify it. Rerender puts applied flags closer to change tracking and has useful portal work, but requires additional stream state and server compatibility logic. The emitCount rule can revisit enclosing function components, close disclosures and fire hooks on unrelated diffs. Empty acks can require a new render. The small relaxed prototype omits the hard cases. I would reconsider pending only if representative production traces reject the linked cost and after running the same corpus on a current base.

### Performance

The following are historical Chromium medians from the [verification review](review-claude-verify.md), mostly `cd8859f5`, in milliseconds. Use them to identify workloads, not to promise exact 8057f857 latency.

| Workload | Main | Linked |
| --- | ---: | ---: |
| Insert 8,000 rows, no lock | 38.7 | 38.2 |
| Insert 8,000, unrelated lock | 38.1 | 83.6 |
| Insert 300 into 3,000, unrelated lock | 3.8 | 15.5 |
| Delete 1,000 of 3,000, unrelated lock | 3.1 | 19.3 |
| Delete 1,000 of 2,000 component rows, no lock | 20.3 | 2.4 |
| 50 single appends to 5,000 | 185 | 251 |
| 20 single-component edits among 2,000, ordinary / hidden CID | 1.3 / 1.2 | 1.3 / 14.5 |

“About 2×” is reasonable for some large renders. It understates the 4–6× unrelated-lock cases and misses the large win on component deletion. First use imports and links the entire view, including descendants subsequently stripped from nested views. It retains another DOM and weak associations until release. Later diffs reuse that copy and component-only changes can be targeted. Empty ack can be very cheap when little is pending. A backlog still has to be placed. A 15–19 ms patch already consumes roughly a 60 Hz frame before layout and paint. Long validation round trips, overlapping pushes and feeds deserve more attention than an isolated click.

The stream simulator fixes correctness and avoids repeated layout work. It still enumerates the list, builds maps and walks final membership even for one append. Consecutive unlimited prepends have a buffer. Repeated splice, slice, limited prepends and many resets can be much more expensive. Avoid claims of universal linearity. The eight-pass cutoff in DOMPatch also merits a deep-nesting regression or explicit diagnostic before treating leftover work as eviction.

One hidden CID can force placement enumeration and a Rendered walk on every unrelated update, roughly **0.66 ms extra per edit** at 2,000 components in that run. With a lock and hidden CID it was 27.1 ms for 20 edits. The later cleanup experiment measured about 0.57 ms per hidden edit. These are different runs. Batching avoids a walk per candidate. The single-CID path avoids building a global index in common cases. Document-wide selectors, sticky skippedComponents and scanning all views on undo still deserve multi-view measurements. Keep the correctness mechanism. Optimize only with measured invalidation boundaries, especially if tightening the portal fast path. Measure cold and warm locks, unlock, peak heap and collection after repeated long locks on a slower device.

## Merge plan

1. **Pin morphdom d0397c55 and add a LiveView N1 test.** package-lock.json still resolves 1f62b767 while node_modules/.package-lock.json resolves d0397c55. In “checks”, move p#k inside the immediately preceding div#box and remove a trailing u. All three pinned clients leave u behind. HEAD does so with no lock, a related lock and an unrelated lock. The installed bump passes all three and the tracked HEAD suite. The local morphdom diff repairs the stale next-sibling cursor. Pin the resolved dependency reproducibly and test from a clean install.
2. **Close the portal and transfer failures above, plus CID turnover and intermediate uniqueness.** Add assertions for each intermediate placement, callbacks and both cleanup phases. Include the exact connected-join eviction and an update after teardown. Preserve the narrower base boundary or land both layers in one release. Avoid promising all seven historical portal fixes based on source-side tests alone.
3. **Take N3 as an isolated fix with its test.** The c55e5e51 test fails on HEAD at the first missing magic ID after reset. My integration sequence still displayed “new” after the later edit. Current cloneMerge over-rendering can mask this, so I would not describe every such sequence as blank today. Assign magic IDs even when change tracking is disabled and retest skip behavior before reviving #4525. Keep that optimization out of this correctness change.
4. **Keep the revised 4212 test.** Already on base and HEAD. It asserts exact order, one connection for direct insertion and exactly one move for existing C. This tests the intended browser behavior more precisely. No workaround or redundant move is warranted.
5. **Make the code reviewable.** Document a single update and cleanup timeline near View.update. Share transfer setup and draining. Give ClonePatch a typed callback interface instead of any. Rename or split findDeadCIDs to expose its mutation of resetRender and unmountedAlive. Document fast-path preconditions and portal ownership, retire stale portal IDs, and replace review labels and outdated algorithm comments with behavior names. Keep the hidden-root metadata and SVG guards. Add a common differential suite running direct, unrelated lock, source lock and destination lock with both sibling orders. Avoid an unrelated rewrite during stabilization.
6. **Release verification.** Run the pinned build and new reductions on real HEEx and Chromium, Firefox and WebKit. Include native formdata, focused selection, transitions, custom-element moves, portal target replacement, component cleanup and long-running locks. Recheck performance with and without hidden references. Neither branch updates priv/static against main. Regenerate and verify distributed assets through the normal release process.

**Decision:** ship after targeted fixes and verification. The value is real and the architecture is defensible. The remaining risks concentrate in boundaries we can name and test. A new architecture would reset that evidence. Shipping as-is would leave a known rendering exception and a lock-dependent loss of retained state.

## Reproduction

From the repository root, use the archived configs below. The extra probes intentionally include failing cases. Read the log lines as well as the assertions.

~~~sh
d=.workspace/lock-issues/astra-probes
node_modules/.bin/jest --config "$d/8057f857-pin.json" --maxWorkers=3 --testPathIgnorePatterns=astra_
node_modules/.bin/jest --config "$d/538b2369-pin.json" --maxWorkers=3 --testPathIgnorePatterns=astra_
node_modules/.bin/jest --config "$d/8057f857-pin.json" --runInBand astra_check
node_modules/.bin/jest --config "$d/8057f857-suite.json" --runInBand astra_check
node_modules/.bin/jest --config "$d/8057f857-pin.json" --runInBand astra_adapt
node_modules/.bin/jest --config "$d/8057f857-codex.json" --reporters=default --runInBand
~~~

The suite config uses the locally installed morphdom. The pin config explicitly maps the archived dependency. Substitute 538b2369 or 128963a8 for the matching comparison probes. No branch switch is needed.
