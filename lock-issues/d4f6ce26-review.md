# Review of sd-view-clone-links-streams at d4f6ce26

**Hold the merge.** I verified three problems in Chromium with a LiveView server. The first two regress against main. The third is a cleanup gap that main also has. All three are independent of overlapping component placements and of DOM reuse across an unlocked gap.

I reviewed the changes after da80ae24, including the shared stream base 40b4d0dc. I compared the affected cases against 064aa750 and main at 128963a8. I used the current rules in .workspace/lock-issues/guarantees.md.

## 1. A child under phx-update="ignore" can crash a returning parent

**High, new in d4f6ce26.** See assets/js/phoenix_live_view/view.ts lines 1173 and 3245–3251.

1. Parent LiveComponent 1 has an empty ignored div with an ID. A send_update makes the parent render child 2 there. The ignored div stays empty as expected. Rendered still references child 2.
2. Lock the source section and remove parent 1. The clone drops 1 while the page still contains it.
3. Allow the destruction handshake to finish. Return the same parent unchanged in another section before unlock.

The browser sends cids_will_destroy for 2 alone. The server confirms deletion of 2. When 1 returns, the client throws “Cannot continue render due to missing component: 2”. The same case works on 064aa750 and main. A control without a lock on d4f6ce26 removes the parent and child together and renders a fresh instance successfully.

The cleanup code expands every discarded component to its rendered children before checking which parents are still present. Filter out present parents first and stop the walk at any surviving component. This also avoids treating a child that never mounted in an ignored subtree as independently removed.

## 2. A parked wrapper can take down a child LiveView that remains on screen

**High, also present on 064aa750.** See view.ts lines 1192–1209 and view_clone.ts lines 223–257.

1. Render a keyed div containing a keyed article with a hook and a nested LiveView. Set the child counter to 1.
2. Lock the destination section. Move the div there in one diff. The browser parks it.
3. While the destination is still locked, replace the outer div with one with a different ID. Keep the same article, hook and LiveView throughout.
4. Unlock and click the counter again.

The browser sends phx_leave for the child, then reattaches the same DOM nodes without a new join. The hook sequence is mount, destroy, mount. The counter stays at 1. It reaches 2 on main, without the lock, without the wrapper change, and when the article is itself a LiveComponent.

The cleanup path separates nested LiveComponents before destroying obsolete parked wrappers. It can miss ordinary keyed elements and nested LiveViews. Preserve surviving keyed descendants before destroying the wrapper. A detached wrapper can have no closest view, so ownership checks must also handle that case.

## 3. Replacing a child while its removed parent waits for unlock leaks the first child

**Medium, C6.** See view.ts lines 1000, 1126–1174 and 3207–3246.

Lock the source holding parent 1, remove the parent, then send two updates to it. The first renders child 2, the second switches to 3. Release the lock. The server confirms deletion of 1 and 3. A later send_update to 2 still produces a diff, proving that it remains alive on the server. After simulated confirmations the client also retains 2 in Rendered.

| Sequence while absent | Server deletes on d4f6ce26 | Expected deletions |
| --- | --- | --- |
| Add 2, then unlock | 1, 2 | 1, 2 |
| Add 2, clear it, unlock | 1 | 1, 2 |
| Add 2, replace with 3, unlock | 1, 3 | 1, 2, 3 |
| Add 2, replace with 3, return parent | None | 2 |
| Add 2, replace with 3, restore 2, return parent | None | 3 |

The last Rendered tree no longer has the reference to the intermediate child. Neither DOM ever saw it. The previous revision cleaned these examples by reporting children early, which can destroy a child still needed by its parent. I rejected an experimental eager variant after reproducing that crash on the last row. The attached experiment records intermediate references before mergeDiff and checks them when the last lock clears.

## Verification

| Client | Jest | Chromium e2e | TypeScript, source and tests |
| --- | --- | --- | --- |
| 40b4d0dc, standalone stream fixes | 496 passed | 244 passed | Clean |
| d4f6ce26 | 775 passed | 249 passed | Clean |
| Experiment including the six tests | 781 passed | 249 passed | Clean |

All six new tests fail on d4f6ce26 and pass with the experiment. I checked real WebSocket frames, DOM identity, hook callbacks and counter values in the browser fixtures. The 12 focused real-server scenarios produced the intended results with the experiment. I did not run Firefox or WebKit.

The combined branch passes the 49 earlier regression checks, 280 continuous-move cases and 2,400 reorder cases. I excluded 140 deliberate removal gaps from the move identity check. The previous portal cleanup, wrapper replacement, delayed child reporting and standalone stream cases I rechecked work. The standalone base made zero lock scans for a 3,000-row insert with an unrelated lock. I evaluated the standalone base for its stream fixes, not for the combined branch's move guarantees.

The inherited fading-root reuse case after the lock ends still fails in the existing diagnostic harness. The experiment leaves it open. It is separate from the three findings above.

### Performance on this machine

Headless Chromium medians in milliseconds with a stubbed channel. The plain-page measurements use nine runs, stream measurements seven, and LiveComponent measurements five.

| Scenario | main | 064aa750 | d4f6ce26 |
| --- | ---: | ---: | ---: |
| 2,000 rows, full update without a lock | 7.2 | 6.4 | 6.4 |
| 2,000 rows, first full update during a lock | 7.4 | 19.3 | 18.6 |
| 2,000 rows, later full update during a lock | 7.4 | 16.5 | 16.1 |
| Add 2,000 LiveComponents | 18.5 | 20.1 | 20.2 |
| Remove half of 2,000 LiveComponents | 18.6 | 2.1 | 2.0 |
| Insert 8,000 stream rows without a lock | 14.8 | 15.4 | 16.5 |
| Release the lock after inserting 8,000 stream rows | 8.3 | 18.4 | 18.9 |

## Files

The tests and experimental client changes are separate patches against d4f6ce26. Both apply together. The client patch adds two sets for the lifetime of the clone. The extra traversal for a removed component with many descendants under a long-running lock still needs performance evaluation. No generated bundles or tracked checkout files were changed.
