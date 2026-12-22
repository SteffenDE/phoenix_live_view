# DOM patching with locked elements

## Current decisions for `sd-view-clone-links`

Updated 2026-12-18 at `a078a9ad`. See [the review rules](guarantees.md) for the distinction between public guarantees and branch goals. The [historical results](#historical-results) below use earlier clients.

**Each completed server update may place a LiveComponent at most once in its LiveView.** Identify the component by module and ID. Check all parents, including the LiveView template, nested components and stream items that an update leaves untouched. A lock can keep an earlier placement visible in the browser. That is a supported case.

**A lock lasts until its own acknowledgement or until the element disappears from both the page and the server's rendered state.** An outer lock can keep the element visible after the server removes it. A user interaction with that visible element can still lock it independently.

**Replay follows links between the copy and the page.** The client applies the diff to an inert copy, then applies the pending changes to the corresponding live nodes. A blocked change waits for the relevant lock to clear. An empty acknowledgement can release pending work without rendering every element again. A regular render can still overwrite unsynchronized values. See [S9](#s9-replaying-a-stream-row-clears-a-selection) for omitted stream rows.

For a card moving from A to B, use the state after each server message to classify a report.

| Server placements | Decision | Expected behavior |
| --- | --- | --- |
| A → B in one diff | Supported | Either DOM patch may run first. Reuse a compatible keyed card, its hook and its streamed comments. |
| A → B, but a lock still shows A or hides B | Supported | The card may be temporarily absent. Retain its state, avoid duplicates and show it once in B when the relevant locks clear. |
| A → absent → B in separate diffs | Supported | A gap can be visible. Reuse of eligible DOM before the current `cids_will_destroy` reply is a [branch goal](guarantees.md#separate-branch-goal-for-a-genuine-gap). |
| A → absent, removal confirmed, then B | New placement | The original hook can be destroyed. A later insertion can mount a new element. |
| A → both A and B → B or A | Invalid | The server placed the same component twice, even if only briefly. The client makes no guarantee about which copy survives a subsequent removal or cancellation. |

Two `send_update` calls produce separate messages, even in one callback. Queue the source removal first, then the destination insertion. To avoid a gap, update both lists in a single render of their common ancestor. The order of component patches **within** that render is immaterial.

For streams, check DOM IDs as well. Two lists cannot simultaneously contain the same DOM ID. Giving the rows different IDs still leaves an invalid overlap if they contain the same LiveComponent. Two independent rows with unique identities are valid. A single diff that transfers an item, or changes which of two mutually exclusive filters matches, is valid too.

### LiveComponents inside ignored content

On 2026-12-21 we reclassified the [locked stream row at `6ed1bc5e`](6ed1bc5e-review.md) as **out of scope for state preservation**. The component was introduced exclusively inside an existing `phx-update="ignore"` slot and never mounted. It later rendered with fresh state. A [missing-component crash on a subsequent render](16ea9d1b-review.md) remains **in scope**. See the [review decision](guarantees.md#livecomponents-inside-ignored-content).

### Triage of earlier reports

The IDs refer to the original reproductions below. “In scope” describes the expected behavior. The [current results](#current-results) identify the cases checked separately on this commit.

| Reports | Classification | Reason |
| --- | --- | --- |
| E1–E6, E8–E10, C1–C6, S1–S9, P1–P2 | In scope | Locks alone must not lose updates, cause duplicate IDs, leave stale locks, or break cleanup. This includes components that have only appeared in the copy. |
| E7 | Expected behavior | A card that stays visible keeps its own lock when it moves. Its content must catch up when that lock clears. |
| F1, N11 | Incidental after blur | A render or replacement may clear unsynchronized text. Overwriting a surviving focused text field without `phx-patch-focused` or applying an update through an active lock remains a bug. |
| N1–N3, N5–N10 | In scope | Morphing, change tracking, stream order, limits and cleanup can fail without any overlap. |
| N12, N14 | In scope | One update transfers the item or switches its filter. The result must contain the item once with its component content intact. |
| N4, N15, N16, N18 | Invalid as reproduced | The destination renders the component while the old parent still lists it. This includes a LiveView taking a card and then cancelling the move. |
| N13, N17 | Invalid as reproduced | Separate updates put the same row ID or component in both streams. Re-inserting it into the old stream during this overlap is also unsupported. |
| N19 | Depends on the move | Streamed comments must survive continuous moves, including lock-delayed moves. Across a real gap, continuity before confirmation is a branch goal. Destination-first overlap is invalid. |
| N20 | Depends on the move | A lock or patch order alone must not destroy a nested LiveView. A separate removal of a subtree with a nested LiveView or portal template uses normal teardown. |

A client-only reorder of stream rows during a lock has no general persistence guarantee. The linked patch [keeps untouched rows in their current order](assets/test/integration/view_clone_test.ts#L313-L333) in the tested case. Persist the order or reconcile it in an `updated` hook if it matters. The deprecated `append` and `prepend` modes are outside this investigation.

### Current results

**Fixed in `a078a9ad`.** The [eight reply and replay tests](assets/test/integration/linked_reply_test.ts) cover these regressions from `def548a8`.

| Scenario | Verified result |
| --- | --- |
| Reply contains only a pushed event | The handler sees the released update, including when a parent locked an element in a child LiveView. |
| Submit finishes | The handler sees the restored button. A native submission includes the selected file in an unchanged function component. |
| A hook pushes from `updated()` | The new lock and loading state survive the earlier reply. |
| A modal fades out | Its component stays visible for the transition. A second patch does not restart the removal. |
| A detached component pushes, receives an edit and returns | The acknowledged lock stays cleared and later edits appear. |
| JS assigned an ID before an unrelated lock | The same element retains the ID and receives the new text. |

**Earlier reports rechecked at `a078a9ad`.** The open cases below can pass unnoticed in the branch's normal test suites.

| Case | Result | Observation |
| --- | --- | --- |
| C6 | Open | A component rendered again while absent can escape cleanup. In Chromium the server confirmed deletion of the parent alone, then accepted another update to the absent child. The client sent no second removal report. |
| N5 | Open | In jsdom a row updated and then evicted by a limit in the same diff still received `updated` instead of `destroyed`. |
| N6 | Passed | With three appends and a limit of two, Chromium scheduled each evicted row's `phx-remove` once. The [modal test](assets/test/integration/linked_reply_test.ts#L156-L189) also checks a second patch during a fade. |
| N7 | Open | Adding a container and several items at index 1 timed out after nine seconds in an isolated Jest process. Run this case with an external timeout. |
| N8 | Open | Positions `-1, 3, -1` produced `a c b` instead of `a b c` in Chromium. |
| N9, N10 | Open | Positive and negative stream limits both counted the empty-state row. After a positive limit removed it, a reset restored the row with its function component blank. |
| N12 | Passed | One server diff deleted a row in one stream and inserted it in another. Chromium showed the LiveComponent's content in the destination. |
| N14 | Open | With two opposite filters on the same stream, the row acquired the new text but stayed in the old list. This was a single server update with no overlapping placement. |
| N19, return across a gap | Open | A card with comment 1 returned before the removal reply. The same diff inserted 2 then 3 at index zero. Chromium kept the hook and comment 1 but showed `2 3 1` instead of `3 2 1`. |
| N20, updates while off the page | Open | A card containing a child LiveView waited off the page for a locked column. A component-only edit in the child was missing on return. A child stream deletion also left the row visible. The same child root survived. |

C6, N12, N14 and the N19 return used a real LiveView server in Chromium. N6, N8–N10 and the N20 child updates used Chromium with a stubbed channel. C6, N5, N7 and N10 also have reproductions in the tests on `sd-lock-rerender` at `681aabd4`. N10's Jest assertion first fails on the limit. The browser check continued through the reset.

### S9. Replaying a stream row clears a selection

**Fixed on this branch.** [The review requirement](guarantees.md#leave-current-stream-rows-alone) applies once the row's update has reached the page.

1. Render an unchecked box in a stream row with `phx-click="toggle"` and `checked={item.id in @selected}`. Show the selection count outside the stream.
2. Check the box. The handler adds the ID to `@selected` without calling `stream_insert`. The reply shows a count of one. The browser has set the box's `checked` property, while the last HTML for the row still lacks the attribute.
3. Update an unrelated counter while another button is locked, then acknowledge that button with an empty reply.

On `sd-view-clone` at `a4be6eb9` the count stayed at one and the box became unchecked. On `main` and the linked branch the box stays checked. The same rule applies if the row was reinserted and became visible during the pending push. An explicit later reinsertion can still clear the box.

If a lock blocks only the version label beside the checkbox, unlocking updates the label and leaves the box alone. If the box itself is locked when the row is reinserted, the box must receive that pending update. See [the checkbox cases](assets/test/integration/locked_elements_test.ts#L596-L658), [a streamed portal](assets/test/integration/view_clone_test.ts#L133-L155) and [the stream hook](test/e2e/tests/forms.spec.js#L482).

### Implementation and regression coverage

- **Linked replay.** [ViewClone](assets/js/phoenix_live_view/view_clone.ts) copies the view lazily and links nodes in both directions. [DOMPatch](assets/js/phoenix_live_view/dom_patch.ts) applies the diff to the copy without running application hooks. [ClonePatch](assets/js/phoenix_live_view/clone_patch.ts) follows the links, updates visited nodes and retains blocked work. Form fields still use morphdom. [These tests](assets/test/integration/view_clone_test.ts) cover skipped content, client changes, ignored regions, fields and portals.
- **Replies.** [ElementRef](assets/js/phoenix_live_view/element_ref.ts) restores eligible controls and removes old lock and loading state before the reply patch. [View](assets/js/phoenix_live_view/view.ts#L1826-L1855) applies the reply and outstanding work across affected views before notifying ref listeners. Default reply events follow those listeners. An explicit `dispatch: :before` still runs before the patch.
- **Continuous moves.** [ComponentPlaces](assets/js/phoenix_live_view/component_places.ts) looks up existing placements once per diff as needed. It retains detached subtrees so another patch in that diff can take a child without taking its old parent. [Component moves](assets/test/integration/component_moves_test.ts) cover both patch orders. [E7](assets/test/integration/component_parking_test.ts#L78) covers the card that stays visible after the server removes it from a locked column.
- **Gaps.** An eligible card can return before the reply to its current `cids_will_destroy` report. [Component parking](assets/test/integration/component_parking_test.ts) and [parked columns](assets/test/integration/parked_column_test.ts) cover reuse, edits and cleanup. The copy may outlive the last lock or be created for an edit to a detached component. The client copies each detached tree once, including nested components, and clears temporary refs on its root too. A genuine deletion can delay hook cleanup by one round trip.

**Verification on 2026-12-18.** All 752 Jest tests, both TypeScript checks and all 249 Chromium e2e tests passed. The nine targeted real-server checks for the reply fixes and nested edits also passed. Firefox and WebKit were not run for this commit. The separate checks of [earlier reports](#current-results) are outside those totals.

**Component lookup cost.** Median milliseconds in headless Chromium 159 with a stubbed channel, 2,000 LiveComponents, two warm-ups and nine samples per client. The counter and locked button are outside the list. The client batches the post-patch visibility check for multiple changed CIDs as well as indexing placements before reuse.

| Operation | main `128963a8` | `def548a8` | `a078a9ad` |
| --- | ---: | ---: | ---: |
| Insert all components | 17.0 | 87.9 | 18.5 |
| Update the counter without a lock | 3.3 | 38.8 | 4.1 |
| First counter update during a lock | 3.1 | 75.1 | 6.5 |
| Later counter update during the lock | 3.5 | 72.9 | 4.5 |

## Historical results

This inventory records findings from PR #4525 and the `sd-lock-*` branches through 2026-12-16. The tables preserve the results of the original tests. A historical failure can describe a case now classified as invalid or out of scope. In particular, `rerender` and `sd-view-clone` are different implementations.

**Versions**

| Name | Commit | morphdom | Approach |
| --- | --- | --- | --- |
| main | `55525d41` | `1f62b767` | Nested clones of locked elements |
| 4525 | `sd-4525`, `a03ab66f` | `bd310a7b` | main, with lookups that also search clones |
| laws | `sd-lock-laws`, `780a42a3` | `1f62b767` | One shadow copy of the locked parts |
| fixes | `sd-lock-fixes`, `5f98a403` | `bd310a7b` | Clones, with stream operations applied to them |
| clones | `sd-lock-clones`, `3e898272` | vendored | One clone for the outermost lock |
| rerender | `sd-lock-rerender`, `681aabd4` | `d0397c55` | No clones. Locked content is rendered again after the ack |

The rerender results are from `7f22c156`, unless the text names another commit. On `681aabd4`, all 690 Jest tests and all 249 e2e tests in Chromium pass. E7, E10, N9 and N11 to N19 were tested on `b4588780`, N20 on `681aabd4`.

**Evidence**

- **Tested:** reproduced on 2026-12-16 with Jest and jsdom. The status tables only use these results. The text says if a bug was also reproduced in Chromium with a real server.
- **Session:** taken from an earlier agent session or a commit message. Not tested again. The text says if it was seen in Chromium.

**Historical status tables**

- **bug** records a failed assertion under the earlier expectations, including tests which intentionally allowed duplicate placements.
- **ok** records a passing test.
- **?** means the test was not run on this version.

## Historical summary

- The original tests reproduced 47 cases on `main`. Of these, 27 required a lock and 20 did not. Seven more affected portals without a lock.
- `sd-lock-rerender` fixes all of them except E7, N11, N17 and parts of N9, N19 and N20. It also has open problems of its own, see [below](#sd-lock-rerender-open).
- **N12 needs neither a lock nor separate updates.** One `handle_event` that moves an item between two streams is enough to leave a LiveComponent in it blank. There is no separate fix for `main` yet.
- Three problems on `main` have small fixes that don't depend on the lock design:
  - **N1, crash in morphdom:** already fixed in the fork. `main` only has to update from `1f62b767` to `d0397c55`. All 462 Jest tests of `main` pass with it. The e2e tests were not run with this combination.
  - **N7, endless loop with streams:** fixed on `sd-stream-at-endless-loop` (`ae0e801e`), not merged.
  - **N3, function component stays empty:** fixed by `c55e5e51` on `sd-lock-fixes`.

Most bugs with locks have the same cause. A lock on a subtree means that two server versions are on the page at the same time.
Everything with an identity can move between them: elements with an ID, components, stream items and hooks.
Code that looks up an element in the document then finds the wrong copy, or none.

## Historical cases on main that need a lock

### Elements

| ID | Bug | main | 4525 | laws | fixes | clones | rerender |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E1 | Element that moves out of a lock is shown twice | bug | bug | ok | ok | ok | ok |
| E2 | Element that is hidden and shown again disappears | bug | ok | ok | ok | ok | ok |
| E3 | Duplicate IDs after moving into an element that leaves a lock | bug | bug | ok | ok | ok | ok |
| E4 | Duplicate IDs if a component and its parent move separately | bug | bug | bug | ok | ok | ok |
| E5 | Wrong page if the old parent of a locked element leaves the lock | bug | bug | ok | bug | ok | ok |
| E6 | Removed content comes back if an outer element is locked later | bug | bug | ok | ok | ok | ok |
| E7 (now expected) | Element is locked after the server removed it | bug | bug | ok | bug | bug | bug |
| E8 | Lock of a parent LiveView is never released in a child | bug | bug | ok | partial | partial | ok |
| E9 | Ack and reply are applied in two steps | bug | bug | bug | bug | ok | ok |
| E10 | Loading class stays after all acks | bug | ? | ? | ? | ? | ok |

- **E1:** Lock an element. The server moves a child with an ID to a place outside of it. The old copy stays in the locked element until the ack, so the ID exists twice.
- **E2:** Lock a form with a focused input. The server removes the input, then adds it back. The input disappears from the page until the ack and loses focus.
  - Cause: morphdom indexes the elements on the page by key. When LiveView hands it a clone, keys that are missing in the clone still point to elements on the page. morphdom then moves the visible element into the hidden clone.
  - Fixed in morphdom by `7fc4222d`. `d0397c55` reverts that commit, because rerender has no clones. Updating `main` to `d0397c55` therefore doesn't fix E2.
  - With the client of `main`, `7fc4222d` repaired 9 and broke 28 of 20,000 random sessions (session, 2026-12-07).
- **E3, E4, E5:** Found by random sessions and reduced to a few steps. All three need an element with an ID that crosses the border of a lock.
- **E6:** Lock an inner element and update it. Then lock an outer element and ack the inner one. `main` shows the inner update although the outer element is still locked. A component that the server already removed can come back.
- **E7.** The original model dropped the lock on the next diff if the element was absent from the server's tree, even when a locked ancestor kept it on the page. That made the expected result depend on whether an unrelated diff arrived before the element returned. The table preserves those historical results. See the [current classification](#triage-of-earlier-reports).
- **E8:** `JS.push` with `loading:` can lock an element in a child LiveView. If the child moves it into another locked element, the parent doesn't find it at the ack. The element stays locked and `phx:undo-lock` never fires. fixes and clones only fail if a single element is released.
- **E9:** `main` first morphs the clone into the page and then applies the reply. Hooks get two `updated` calls, and a listener for `phx:undo-lock` sees the older content.
- **E10:** Lock an element twice, then lock an element around it. An update arrives before the acks. After all three acks, the inner element keeps `phx-click-loading` and `data-phx-ref-loading`.

### Components

| ID | Bug | main | 4525 | laws | fixes | clones | rerender |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C1 | Update lost after a component moved out of a lock | bug | ok | ok | ok | ok | ok |
| C2 | Update lost for a component first added under a lock | bug | ok | ok | ok | ok | ok |
| C3 | Nested component is outdated after it is added back | bug | ok | ok | ok | ok | ok |
| C4 | Component removed with its locked element is never reported | bug | bug | ok | ok | ok | ok |
| C5 | Same as C4, for a component that was never shown | bug | bug | ok | ok | ok | ok |
| C6 | Component is not reported again after the server rendered it | bug | bug | bug | bug | bug | ok |

- **C1:** Two copies exist (E1). The lookup takes the first one on the page, which is the outdated copy in the lock.
- **C2:** The component only exists in the clone. `findExistingParentCIDs` only searches the document, so a component-only diff is dropped.
- **C3:** Under a lock, remove a component with a nested component, update both, and add them back. The nested component keeps its old content.
  - Cause: rendering clears the change tracking before the client knows if the patch can be applied. The dropped HTML counts as shown, and the next render skips it.
- **C4, C5:** The client never sends `cids_will_destroy`, so the component stays on the server.
- **C6:** The client reports a component. Before the reply arrives, the server renders it again, but without an element on the page. The client doesn't send a second `cids_will_destroy`.
  - The server clears the deletion mark when it renders a component (`diff.ex:878`) and only deletes marked components (`diff.ex:359`). It therefore ignores the following `cids_destroyed`. The leak follows from the code. It was not reproduced with a real server.

### Streams

| ID | Bug | main | 4525 | laws | fixes | clones | rerender |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | Item inserted at the top ends up at the bottom | bug | bug | ok | ok | ok | ok |
| S2 | Deletes and resets are applied while the list is locked | bug | bug | ok | ok | ok | ok |
| S3 | Deleted items come back after the ack | bug | bug | ok | ok | ok | ok |
| S4 | Limits are ignored | bug | bug | ok | ok | ok | ok |
| S5 | List that moves out of a lock stays outdated | bug | bug | ok | ok | ok | ok |
| S6 | Inserts are lost if the component is not in the clone | bug | bug | bug | bug | bug | ok |
| S7 | List is empty if it moves out of a lock during a reset | bug | ? | ? | ? | ? | ok |
| S8 | Limit of an insert is lost if the item is deleted under the same lock | bug | ? | ? | ? | ? | ok |

- **S1:** The ack morphs the clone into the page and doesn't know the stream position. `c a b` becomes `a b c`.
- **S2:** Deletes and resets change the page, not the clone. The user sees them before the ack.
- **S3:** This happens if an update is already pending when the delete arrives. The item is still in the clone.
- **S4:** With a limit of two, `c d` becomes `a b c d`. In Chromium, six updates to a locked list left six rows instead of one (session, 2026-12-10).
- **S6:** Two diffs insert items into a component that the server removed under the lock. Stream entries are deleted from the rendered tree after each render, so only the last insert survives.
- **S7, S8:** Found with the newest tests of rerender. They were only run on `main` and rerender.

### Forms

| ID | Bug | main | 4525 | laws | fixes | clones | rerender |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F1 | Typed text is lost after the ack | bug | bug | ok | ok | ok | ok |

- **F1:** An update arrives for a locked form. The user then types and leaves the field. The clone has the old value, so the ack resets the field. Fixed by `c59e7d4c` on fixes.

### Portals

| ID | Bug | main | 4525 | laws | fixes | clones | rerender |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | Portal inside a locked element is updated before the ack | bug | bug | ok | bug | ok | ok |
| P2 | Locked input in a portal is never released after it moved | bug | bug | bug | bug | bug | ok |

- **P1:** The content is in another part of the page, so the search for a locked ancestor doesn't find the lock.
- **P2:** Lock an input in a portal, then move it into a second locked element. `phx:undo-lock` never fires for it.

## Historical cases on main that need no lock

See the [current classification](#triage-of-earlier-reports) for the scope of each case. Only N1, N3 and N5 were tested on all branches. N1 is fixed in the morphdom version of 4525, fixes and rerender.

| ID | Original observation | main | rerender | Historical fix |
| --- | --- | --- | --- | --- |
| N1 | morphdom crashes or leaves elements in the wrong place | bug | ok | morphdom `cc297fd6` |
| N2 | Component stays empty after an update while it was not on the page | bug | ok | rerender |
| N3 | Function component stays empty because it was never shown | bug | ok | `c55e5e51` on fixes |
| N4 (invalid) | Nested function component is lost when a component moves | bug | ok | `dafeb204` |
| N5 | Hook of a stream item is never destroyed | bug | ok | `dd771b87` |
| N6 | `phx-remove` runs several times for one item | bug | ok | rerender |
| N7 | Endless loop with a positive `:at` | bug | ok | `ae0e801e`, or rerender |
| N8 | Wrong order with mixed values of `:at` | bug | ok | rerender |
| N9 | Stream limit counts the empty state | bug | partial | rerender, for positive limits |
| N10 | Empty state is blank after a limit removed it | bug | ok | `34012439` |
| N11 (out of scope) | Typed text is lost if the server moves an input | bug | bug | none |
| N12 | LiveComponent in a stream item is blank after the item moves to another stream | bug | ok | rerender |
| N13 (invalid) | Stream item disappears from both lists after a move | bug | ok | rerender |
| N14 | Item that switches between two filtered lists stays in the old one | bug | ok | `8777a182` |
| N15 (invalid) | Component that changes during a move keeps its old content | bug | ok | `c8453d09` |
| N16 (invalid) | Component stays in the LiveView's list after it moved to a component | bug | ok | `c8453d09` |
| N17 (invalid) | Stream item is lost if the new list cancels a move | bug | bug | none |
| N18 (invalid) | Component is destroyed if the LiveView cancels a move | bug | ok | `6a393e0e`, `e36b421f` |
| N19 (mixed) | Streams in a component lose their items when it moves to another component | bug | partial | `c8453d09`, `19b65d7b` |
| N20 (mixed) | Nested LiveView in a component is destroyed when the component moves to another component | bug | partial | `c8453d09`, `19b65d7b` |

- **N1:** Move an element with an ID into the element directly before it. morphdom remembers the next sibling, then moves this sibling while it patches the current element. The loop continues in the wrong parent.
  - Result: `NotFoundError: The child can not be found in the parent.` In other layouts, an element ends up in the wrong parent or a removed element stays.
  - laws still pins the old morphdom. Its random test crashes with this error and passes with `d0397c55`.
- **N2:** Remove a component together with its parent. The server sends a diff for the parent, then shows the component in another place. The client renders `<div id="b"></div>` with `data-phx-skip`, because it thinks that the content was shown before. `c55e5e51` doesn't fix this.
- **N3:** Same mistake as N2, for a function component. The unit test also fails on 4525 and clones, and passes on laws and fixes. It can't run on rerender, which uses a different API. Other tests cover the case there.
- **N4:** A component moves between two parent components, and the new parent updates first. `text function nested` becomes `text nested`.
- **N5:** One diff updates a stream item and removes it through a limit. The hook gets `updated` instead of `destroyed`, and `phx-remove` doesn't run. Components and nested LiveViews in the item are not cleaned up. This fails on all versions except rerender.
- **N6:** Three inserts with a limit of two in one diff. `phx-remove` ran twice for `a` and three times for `b`.
- **N7:** One diff adds a stream container with two or more items at a positive `:at`, for example `[1, 1]`. LiveView moves each item behind the next one while morphdom visits them. The page hangs. Also confirmed in Chromium (session, 2026-12-15). The fix applies to v1.2 and conflicts on v1.1.
- **N8:** New container with the positions `-1, 3, -1`. The result is `a c b` instead of `a b c`.
- **N9:** A list has an empty state without a stream, and the insert has a limit. The empty state counts as an item. With positive limits, `main` also removes it. With `limit: -2`, both versions show one item instead of two.
- **N10:** The empty state contains a function component. After a limit removed it, a reset adds it back without its content.
- **N11:** An unfocused input that moves to another parent is created again and loses its text. This was left as it is on all branches.
- **N12:** One update deletes the item containing a LiveComponent from the first stream and inserts it into the second. Only one stream lists it at a time. The new item is there, but the component in it is empty. Reproduced in Chromium with a real server.
  - Cause: `main` removes deleted items before it patches the page. The component is unchanged, so the server omits it from the diff. The client then renders `data-phx-skip` for an element that is already gone.
  - With different DOM IDs, which is the default, this happens in both page orders. With the same DOM ID, it only happens if the old list comes first.
- **N13:** Both streams are in one LiveView and use the same DOM ID for the item. They update separately, and the new list updates first. The insert moves the element to the new list. The delete from the old list then finds it by its ID and removes it.
- **N14:** Two comprehensions show the same stream with opposite `:if` filters. An update changes the item so that it belongs in the other list. The server sends no delete, and the item stays where it was.
- **N15:** A component moves between two parent components, and the new parent updates first. The component changes before the old parent removes it. The client only patches the first copy on the page. If this is the copy in the old parent, the new parent keeps the old content.
- **N16:** A component moves from the LiveView's own template into another component, which updates first. The list comes first on the page, and the new parent is inside another element. When the LiveView removes the component from its list, morphdom looks it up by its ID and removes the copy in the new parent.
- **N17:** The new list inserts an item and deletes it again, while the old list never deleted it. The item is missing in the old list, and the server doesn't send it again. `main` also leaves a copy in the new list.
- **N18:** The LiveView's own template lists a component that another component already renders, and then removes it again. The other component never removed it. The component disappears, and the client asks the server to destroy it. Reproduced in Chromium with a real server. `e36b421f` is needed if the other component is in a stream item.
- **N19:** A component contains a stream and moves to another parent component. `main` creates a new element for it. The old stream items only existed in the DOM, and the server doesn't send them again. On `main`, this happened in all 12 tested variants: with and without a lock, in both orders, and with both parents in one update.
  - rerender keeps the element, also if the new parent is locked (`19b65d7b`).
  - It still loses the items if the old parent removes the component in an earlier update. The component is then not on the page for a moment.
- **N20:** Like N19, for a nested LiveView in the component. `main` destroys it in all four tested moves: the new parent first, the old parent first, both in one update, and to a locked parent. A portal in the component gets a new element in all of them except the first. rerender keeps both, unless the old parent updates first.

### Portals without a lock

All of these fail on `main` and pass on rerender. The fix is `a481af55`.

- A function component is missing after the portal target was removed and added back.
- A LiveComponent in a portal is reported as destroyed while the target is missing, although the source still has it. Its updates in that time are lost.
- A rejoin while the target is missing throws `portal target with selector … not found`.
- An unchanged LiveComponent is empty after it moves into a portal, out of one, between two portals, or into a nested portal.
- A nested LiveView in a portal is not destroyed if only the source is removed.
- A portal isn't shown in its new target after `phx-remove` of the old target ends.
- A hook in a portal is replaced or lost if the component root that contains the target is replaced.

### Other

- **Old hook after a rejoin:** a hook that was removed under a lock is not destroyed when the view joins again. Tested: `main` fails, rerender passes.
- **Children of a removed component stay on the server.** A removed component is updated before `cids_destroyed` arrives. Session, 2026-12-07, confirmed with the real `Diff` module. No fix is known.
- **Unnecessary rendering in `cloneMerge`:** this is the change in #4525. A component diff copies and renders unchanged subtrees again. This hid lost updates on `main`, for example C3. Applying #4525 alone exposes them.
- **Stream inserts without content:** the server lists inserts that a comprehension filtered with `:if`. The client then can't match the list with the content. rerender changes the server and has a fallback for older ones (`legacyStreamInserts`).

## Historical findings on other branches

These never were on `main`. They are from earlier sessions and commit messages, and were not tested again unless noted.

### #4525 and sd-4525

- **Function component is blank, without a lock.** Remove and add back a component with a new function component, then update something else, then the component. The function component had no magic ID. Fixed in `sd-4525`.
- **Stale content after a dropped component patch.** Only with a lock. See C3.
- **Typed text in unchanged components was lost** by the first fix, which reset too much. Fixed before it was committed.

### sd-lock-laws

- `append` and `prepend` containers had the wrong order, and elements with an ID changed by client code were replaced. Fixed by `53cf5440`.
- The full shadow page made patches with a lock up to 10 times as slow. `780a42a3` only copies the locked parts. The first update in a lock stayed about 20% slower.
- **Open:** an element that moves into a lock is added again at the ack, so its hook mounts again.

### sd-lock-fixes

- Outdated content of nested clones was searched, an element was morphed into itself, and the ack didn't release the copy in an outer clone. Fixed by `390cde4e`.
- **Open:** "keep an element in a lock if its old parent leaves the lock" fails only here. Tested.
- **Open:** a locked element that leaves another lock can show newer content before its own ack.

### sd-lock-clones

- **Open:** a component that is added back to a locked element is destroyed. This is #4546. Tested, 5 tests fail.
- **Open:** a reset of a parent stream empties a locked list of a child LiveView with the same stream ref.
- **Open, seen in Chromium:** a nested LiveView that comes out of a clone doesn't join, and a portal in a component that comes out of a clone isn't teleported.
- **Open, random sessions:** three seeds showed a duplicate ID, a wrong stream order, and components reported too early.
- **Open, performance:** the initial render queries the document for every new element with a key. It took 1015 ms instead of 50 ms in jsdom.

4525, laws, fixes and clones also fail the two tests for #4543, because they don't contain the fix from `main`.

### sd-lock-rerender, fixed

Components and locks:

- A component added to a locked element and then removed with it was never reported. `82ba40f1`
- A component that the server rendered in full before the `cids_will_destroy` reply was never reported. `d4b7543a`
- A component that moved between parents stayed empty if the new parent updated first. Seen in Chromium. `dafeb204`
- The same move with a lock on the old column showed the card twice or in the wrong column. Seen in Chromium. `8777a182`
- A card was lost if the lock moved from the old to the new column during a move. Introduced by `8777a182`, fixed by `c8453d09`.
- A card was destroyed if the LiveView updated while the card moved between its template and a column. Seen in Chromium. Introduced by `c8453d09`, fixed by `6a393e0e`.
- A component in a stream item kept its old content after it gave a card back to the LiveView. `3c1a638c`
- A card was destroyed although a column still listed it. Introduced by `c8453d09`, fixed by `e36b421f`. Seen in Chromium. See [below](#which-parent-owns-a-moving-component).
- Streams in a card lost their items if its new column left the page. Components in these items were destroyed. Introduced by `e36b421f`, fixed by `19b65d7b`. Seen in Chromium.
- In the same case, text in unrelated inputs was cleared, also if the update only changed a component. Introduced by `e36b421f`, fixed by `19b65d7b`. Seen in Chromium. One case is still open, see below.
- A card lost its stream items when it returned to a column in a stream item. Introduced by `c8453d09`, fixed by `b4588780`. Seen in Chromium. `main` keeps the items. No lock is needed. It happened in two cases:
  - Another card returned to the LiveView's own list in the same update.
  - The reply that returned the card also released a lock on the column that gave it back.
- If a component got a new root element while a lock or a move was pending, the old element stayed parked and its hook was never destroyed. Introduced by `19b65d7b`, fixed by `b4588780`.
- A card lost its stream items if its column was parked and then discarded, although another list still had the card. Steps: a column takes the card and moves to a locked board, and the board removes the column before the ack. Introduced by `c8453d09`, fixed by `681aabd4`. Seen in Chromium. `main` keeps the items.
- The same happened if the column returned, because a parent that waits for a lock itself was treated as gone. Fixed by `681aabd4`.
- A card that was never shown because of a lock was reported with `cids_will_destroy` while it returned to its previous parent. It was not destroyed. Fixed by `681aabd4`.
- A nested LiveView was not destroyed if its element was parked and then discarded. `main` destroys it. This was already the case on `a481af55`. Fixed by `681aabd4`.
- An empty ack rendered the whole view and cleared a draft in an unrelated input. Seen in Chromium. `8777a182`
- A child LiveView kept the lock of its parent, and a portal lost a hidden input. `ddcb1c0d`
- The set of applied magic IDs grew without a limit. `30606cbd`, `0448db66`

Streams:

- An item kept its old content if it contained a locked element or component and the reply didn't send it again. `176a77d3`
- A reset emptied the list while one item was locked. Items removed by a limit came back. `176a77d3`
- An outer reset together with an inner delete lost the delete, without a lock. `176a77d3`
- An item that moved to a list that updated first was shown twice. `dafeb204`
- Two filtered comprehensions of one stream put all rows into the second list. Seen in Chromium with a real server. `8777a182`
- `ReportingBuffer` reported a pending item as changed instead of the new one. `9c7be763`
- Each delete or reset of a stream in SVG or MathML logged an error. Introduced by `8777a182`, fixed by `0d2588c5`.

Performance:

- Every update ran one document query per component. 20 updates with 300 components took 6510 ms instead of 291 ms in jsdom. `82ba40f1`
- 200 inserts into a locked list rendered 20,100 rows. `7f22c156` renders one before the ack.
- An update to a locked component searched the page for removed components. `1a1695a2` only searches if a component is waiting to appear.

### sd-lock-rerender, open

These were open on `rerender` under its original contract. For current triage, check the server placements before treating a pending insert or a parked card as an overlap. A lock by itself cannot invalidate a move.

- **E7, N9 (negative limits), N11 and N17** from above. Tested.
- **Stream item or its component is lost if the old list inserts the item again during a move.** Tested, see [below](#stream-items-that-move-between-lists).
- **Card disappears** if inserts into two lists are pending at once. `StreamPatch` only keeps one stream per ID. The client also asks the server to destroy the component. Seen in 3 of 2,000 random sessions on `30ce7c25`.
- **Component moves between a locked element and a portal:** a wrong or old copy stayed in 4 of 3,000 runs. Not checked again after `8777a182`.
- **A card can lose its stream items** if it is parked in a parked column, and a third parent takes it. Seen in 3 of 4,000 random sessions with 60 steps on `681aabd4`. The seeds are listed in `component_ownership_test.ts`.
- **Removed component returns while a lock is active:** the page is wrong until the ack in 2 of 3,000 random sessions on `30ce7c25`.
- **Deferred content is rendered again on every patch during a lock.** Tested on `30ce7c25`. A function component contains a locked element with a pending update. Every unrelated update renders the function component again, calls `updated` for hooks around the lock, and closes an open `<details>`. `main` does neither.
- **An unrelated input can lose its text** if a component goes back to the LiveView's own list, and the update only changed another component. The view is then patched as a whole. `main` keeps the text. An update of the LiveView itself clears it on both.
- **An empty reply is slower after a blocked update.** See the table below.
- **The bundle is larger:** 44.7 KB instead of 39.5 KB, minified and gzipped.

Median times in headless Chromium on 2026-12-16, for `main` and `30ce7c25`. The second number is the ack with an empty reply.

| Scenario | main | rerender |
| --- | --- | --- |
| Update without a lock, 3,000 rows | 16.5 ms | 14.5 ms |
| Update while a button is locked, 3,000 rows | 17.3 + 0.0 ms | 15.1 + 3.5 ms |
| Same, rows are function components | 5.1 + 0.0 ms | 4.0 + 2.8 ms |
| Update of one locked component among 2,000 | 0.3 + 0.1 ms | 0.2 + 0.1 ms |
| Insert into a locked list with 3,000 items | 4.4 + 21.2 ms | 1.8 + 2.2 ms |
| 20 inserts into a locked list with 3,000 items | 74.1 + 27.9 ms | 1.8 + 2.4 ms |

The commit message of `dafeb204` still says that a moved component can be shown in the old parent after the ack. `8777a182` fixed that.

### Which parent owns a moving component

This section records the ownership policy tried on `sd-lock-rerender`. The `sd-view-clone` branches dropped it. The current rule requires the server to place a component at most once after every update.

The old tests allowed two parents to list the same component during a move. Starting with `c8453d09`, only the last one showed it. The client had to notice when that parent disappeared and give the component back to the other one.

`c8453d09` searched for the parent in the rendered tree. This failed in two cases:

- **The parent is in a stream item.** The tree doesn't contain stream items that are on the page. Steps: the LiveView lists a card, a column in a stream item takes it, the LiveView updates a counter, then the LiveView removes the card from its list. The card disappeared and was destroyed on the server. No lock is needed.
- **A component removes the parent.** The search only ran after an update of the LiveView, so a removed nested column was not noticed.

`e36b421f` doesn't use the tree. A parent keeps the component until its own template drops it, or until the parent leaves the page. This also covers stream items that are deleted, reset or removed by a limit.

`e36b421f` rendered the component again in the other parent. It got a new element, so its streams lost their items. `19b65d7b` uses one rule instead: the element of a component is parked while a parent that lists it can't show it yet. The parent can be locked, or it gets the component back because another parent left the page. If no parent is left, the component is destroyed.

`19b65d7b` only searched for such components while a move or a lock was pending. This was meant to save time, but the move is already done when a component returns to its previous parent. `b4588780` always searches. A review suggested a flag that also starts the search when a component returns. This fixes the same cases, but it is another state that has to be correct.

**Cost:** measured in Chromium on 2026-12-16.

| Scenario | main | `48626fc7` | `b4588780` |
| --- | --- | --- | --- |
| Remove 1,500 components, no lock | 5.2 ms | 3.0 ms | 3.7 ms |
| Remove 1,500 of 3,000 components while a lock is pending | 45.9 ms | 7.2 ms | 7.1 ms |

The template of a parent must only be visited once for each diff. Without this, the second scenario took 220 ms.

**Tests:** every bug in this section passed all tests that existed at the time. They were found in reviews, four of them by other agents. The original `component_ownership_test.ts` on rerender evolved as the reviews found new cases.

- Until `19b65d7b`, the cards had no streams, so a new element was not noticed.
- Until `b4588780`, sessions started without cards. Two cards almost never moved together. A card that returns to the LiveView together with one that returns to a stream item came up in none of 6,000 sessions.
- It also accepted a report for a card that a place still listed. This hid lost stream items.
- Until `681aabd4`, only cards could move, not columns. With 16 steps, sessions were also too short for most combinations of locks and moves.

It doesn't cover focused inputs. Portals and nested LiveViews in a card only have direct tests.

**Historical comparison.** These sessions allowed the same component in several parents. They measure how well each version handled overlapping placements and cannot predict failures under the current rule. The numbers are failed sessions of 2,000 with 30 steps on 2026-12-16 in jsdom. One session can have several failures.

| Failure | main | `2aeea70d`, without ownership | `b4588780` |
| --- | --- | --- | --- |
| Component destroyed while it is listed | 52 | 38 | 0 |
| Component missing on the page | 51 | 40 | 0 |
| Stream items lost | 1,065 | 1,001 | 0 |
| Component on the page twice | 1,765 | 1,739 | 1 |
| Any failure | 1,868 | 1,842 | 1 |

With 60 steps, 11 of 3,000 sessions fail on `b4588780`, 3 on `681aabd4`, and 2,917 on `main`.

### Stream items that move between lists

The following experiment on rerender allowed overlapping placements. An item moves between two streams that update separately, and the new list updates first. Before the old list deletes the item, it inserts it again, for example after an edit. rerender then loses the item or the component in it.

| Content of the item | Same DOM ID in both lists | Different DOM IDs |
| --- | --- | --- |
| Plain HTML | Item is lost | ok |
| LiveComponent | Item is lost, component is destroyed | New item is empty, component is destroyed |
| Introduced by | `dafeb204` | `c8453d09` |

`main` handles all of these if the lists are in separate components. If both streams are in one LiveView, `main` only handles plain HTML with different DOM IDs.

By default, the DOM ID contains the name of the stream. Two streams in one LiveView therefore have different IDs. Two instances of the same column component have the same IDs.

**Cause:** the second insert from the old list can mean two things. It can update the item, or it can take the item back. Both send the same message, and only a later delete shows which one was meant. The client can't restore the item at that point, because neither the client nor the server keeps the content of stream items.

`update_only: true` avoids the problem if the DOM IDs are the same. It doesn't help if they are different, because the old item is still on the page and takes the component back.

**Fix for different DOM IDs, decided against:** only take a component out of a stream item if the item is locked (`findMovingComponent` in `dom_patch.ts`). The new item then renders its own copy of the component, and the old list can't take it back. In a test on `30ce7c25`, this fixed the case for lists in separate components, and all tests passed.

It also changes every other move of a component between stream items in which the new list updates first. These moves then work as on `main`. Tested on 2026-12-16 with two lists in separate components:

| The new list updates first | rerender | With the condition |
| --- | --- | --- |
| Move without other updates | Keeps the element and its hooks | New element, hooks mount again, on the page twice during the move |
| Component changes during the move | ok | Keeps its old content if the old list comes first on the page, see N15 |
| Old list inserts the item again | New item is empty, component is destroyed | ok |

The rerender branch left this case unresolved. The current contract excludes these destination-first sequences when they duplicate a DOM ID or a LiveComponent.

**Two fixes for the same DOM ID were tried and not used:**

- Keep both copies until the old list deletes its own. This causes duplicate IDs, fails 3 existing tests, and loses components in 9 of 2,000 sessions that had no failures before.
- Ignore another insert from a list that already lost the item. If the new list then deletes the item to cancel the move, the old list doesn't get it back. This worked on rerender.

**Historical status on rerender.** Documented in `stream_insert/4` by `30ce7c25` and `48626fc7`. A single render can change both streams. With separate messages, delete the item from the old stream first. The item ended up in the right list in all tests. If the old stream deletes it in an earlier update, a LiveComponent in the item keeps its state, but its own streams lose their items, see N19.

## Historical identity limits

The earlier clients matched unkeyed elements by position. The linked branch can follow a node from the copy to the page, but the initial patch to the copy still has to match the server HTML.

- Inserting a sibling before an unkeyed element can cause replacement. Use a stable DOM ID where continuity matters.
- A function component in a stream row can receive a new internal ID on reinsertion. Give the root a stable DOM ID if it must remain the same element.

## Already fixed on main

| Bug | Issue | Fix |
| --- | --- | --- |
| Skipped updates were lost with locked containers | | #3313 |
| Loading and lock state shared one ref | | #3324 |
| Uploads in locked forms, separate patch for clones | #3647, #3651 | #3652 |
| Nested clones were lost | #3684 | #3690 |
| Clone was used although the lock was already released | #3758 | #3761 |
| Component-only patches were lost in locked trees | #3941 | #3942 |
| Container of a LiveComponent was locked | #4088 | #4134 |
| Locks on skipped elements | #4209 | #4210 |
| Wrong listener in `lock()` | | #4352 |
| Teleported element in a stream on reset | | #4445 |
| Lock of a parent LiveView captured patches of a child | #4444 | #4446 |
| Auto-upload didn't wait for all locked ancestors | | #4454 |
| Outdated nested clone overwrote a focused input | #4504 | #4513 |
| Component was destroyed while a second report was pending | #4543 | #4545 |
| Component in a clone was destroyed | #4546 | #4547 |

On v1.2, a component that moves into a locked element and out again before the ack can still be destroyed (session, 2026-12-15).

## Other differences in historical tests

These tests fail on `main`, but don't show a bug there:

- **Focused inputs:** `main` still updates attributes of a focused input in a locked form. The branches except 4525 freeze it.
- **`append` and `prepend`:** `main` adds the new children after the ack. rerender adds them immediately on purpose.
- **Stream item moves and the new list updates first:** `main` creates the element again. rerender keeps it.
- **Tests that use internals of a branch:** `reachableCIDs`, `view.rendered.streams`, the set of applied roots, and the fourth argument of `undoRefs`. This includes some tests for components in stream items.

## Historical random sessions

The test simulates a server and compares the page with a model after each step. It moves components across locks all the time, so the numbers don't say how often an app hits a bug.

**2026-12-16, 500 sessions with locks, jsdom.** The numbers are failed sessions per check.

| Version | Page without locks | Page with locks | Unique IDs | Typed text | Components |
| --- | --- | --- | --- | --- | --- |
| main | 79 | 118 | 59 | 29 | 4 |
| main with morphdom `d0397c55` | 79 | 118 | 59 | 29 | 4 |
| 4525 | 62 | 113 | 59 | 29 | 1 |
| laws | crash, see N1 | | | | |
| laws with morphdom `d0397c55` | 0 | 0 | 0 | 0 | 0 |
| fixes | 1 | 0 | 0 | 0 | 0 |
| clones | 0 | 0 | 0 | 0 | 0 |
| rerender | 0 | 0 | 0 | 0 | 0 |

**2026-12-16, 10,000 sessions without locks, main.** Six sessions failed: three crashes and three wrong pages. The newer morphdom fixes the three crashes and one wrong page (N1). The other two are N2. rerender passes all six seeds. The other seeds were not run on it.

**2026-12-16, 3,000 sessions per check, rerender `30ce7c25`.** Two sessions failed "page with locks". The other four checks passed.

**2026-12-16, 2,000 sessions with moves, jsdom.** This is a different test. A page has a list in the LiveView and two column components. Cards are LiveComponents that are added, edited, removed and moved between the three places. The final page is compared with the server, and no component may be destroyed while it is in use. The numbers are failed sessions on `main` and rerender `30ce7c25`.

| Moves | Cards | Locks | main | rerender |
| --- | --- | --- | --- | --- |
| Both parents in one update | normal | yes | 218 | 0 |
| Old parent first | normal | yes | 213 | 0 |
| New parent first | normal | yes | 248 | 0 |
| New parent first, other updates in between | normal | yes | 244 | 0 |
| Both lists in one update | stream items | yes | 279 | 0 |
| New list first | stream items | yes | 277 | 3 |
| New list first, other updates in between | stream items | yes | 281 | 25 |
| New parent first | normal | no | 34 | 0 |
| New parent first, other updates in between | normal | no | 40 | 0 |
| New list first | stream items | no | 47 | 0 |
| New list first, other updates in between | stream items | no | 59 | 21 |

The updates in between include another insert from the old list. The “new parent first” and “new list first” rows allow overlap. They do not measure valid single-placement moves in isolation.

**2026-12-16, 3,000 sessions with changing parents, jsdom.** Each message changes one place, so a card can be listed in several places for a longer time. The places are the LiveView, two columns, a nested column and columns in stream items. Columns can disappear. The numbers are failed sessions.

| Columns in stream items | Locks | main | rerender `30ce7c25` | rerender `e36b421f` |
| --- | --- | --- | --- | --- |
| no | no | 939 | 9 | 0 |
| yes | no | 536 | 4 | 0 |
| yes | yes | 551 | 17 | 0 |

Most failures on `main` are components that are on the page twice at the end, because two places list them. A card was destroyed while it was in use in 49 of the 9,000 sessions on `main`, and in 23 on `30ce7c25`.

The original `component_ownership_test.ts` on rerender was a cleaned up version of this test. It also adds streamed comments to the cards, and columns move as well. See [above](#which-parent-owns-a-moving-component) for its results.

**Earlier results from sessions.** The test and the model changed in between, so compare only within a row.

| Date | Sessions | Result |
| --- | --- | --- |
| 2026-12-08 | 60,000 | No wrong final page on laws, fixes and rerender. While locked: 39 on fixes, 36 on rerender |
| 2026-12-11 | 5,000 | Page with locks: 1,176 on main, 10 on clones, 4 on rerender |
| 2026-12-16 | 2,000 | 564 on main, 61 on fixes, 1 on clones, 0 on rerender (`176a77d3`) |

## Reproduce

Run the linked replay and move regressions from the project root. The [component move generator](assets/test/integration/component_ownership_test.ts) defaults to 500 seeds starting at 0. The [lock suite](assets/test/locks/locks_test.ts) defaults to seeds 1–500 with all six checks. Select a `FUZZ_CHECK` to override the lock suite's seed range.

```sh
npx jest --runInBand linked_reply view_clone locked_elements
npx jest --runInBand component_moves component_parking parked_column component_ownership
npx jest --runInBand assets/test/locks/locks_test.ts
FUZZ_SEED=42 FUZZ_RUNS=1 npx jest --runInBand component_ownership
FUZZ_CHECK="client state" FUZZ_SEED=42 FUZZ_RUNS=1 npx jest --runInBand assets/test/locks/locks_test.ts
```

For the cross-view check, push from a parent with `loading: "#locked"` targeting a child LiveView's paragraph. Update the paragraph from 0 to 1 in the child before the parent's events-only reply. A default event handler must read 1. For the file check, select a file in an unchanged function component and inspect the native `formdata` event when `phx-trigger-action` is set. Check the file name and size at that submission, separately from the initial LiveView event.

### Historical reproductions

- **Branch tests against `main`:** check out the tests of rerender, replace `assets/js/phoenix_live_view` with the version from `main`, and run Jest. The files are `locked_elements`, `component_destroy`, `stream`, `portal` and `change_tracking` in `assets/test/integration`.
- **Use a timeout for the stream tests.** N7 hangs the process on `main`.
- **Random sessions with locks:** `assets/test/locks/locks_test.ts` on `sd-lock-rerender-laws`.
- **Random sessions with changing parents:** `assets/test/integration/component_ownership_test.ts` on rerender. It doesn't run on `main`, because `undoRefs` has a different signature there.
- **Install the morphdom version that the branch pins.** The results of N1 and E2 depend on it.

E2, E9, E10, C1 to C3, S6, N6, N8, N9 and N11 to N20 were tested with small additional tests. These tests and the random sessions with moves are not in a branch.

The historical random sessions and status tables used jsdom. The 2026-12-16 Chromium runs covered the e2e tests of rerender, the benchmarks and the individual cases marked above. Those sessions did not cover Firefox or WebKit.
