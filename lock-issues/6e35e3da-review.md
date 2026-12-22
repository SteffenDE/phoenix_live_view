# Review of sd-view-clone-links-streams at 6e35e3da

**Request changes for one remaining crash.** The three issues reported against d4f6ce26 are fixed for the original cases. A different placement of the child can still cause the server to delete it while the current render references it.

## High severity · A LiveComponent moves to an ignored destination

The previous fix checks whether the removed parent is still present before expanding its rendered children. That protects a child whose original parent remains on screen. When the original parent really leaves, the current LiveView template can still need that same child.

### Minimal real-server case

1. Show LiveComponent 1 with an empty ignored div inside it. The LiveView has a second empty ignored div outside component 1. Both divs have unique IDs.
2. Update component 1 to render LiveComponent 2 inside its div. LiveView correctly leaves the ignored content alone. The server and Rendered know about 2.
3. In one server diff, remove 1 and render 2 in the LiveView's ignored div. There is only one server placement at every step. No outstanding lock or detached interval is required.
4. Wait for destruction to complete, then increment an unrelated counter in the LiveView.

Chromium recorded cids_will_destroy and cids_destroyed for [1, 2]. The real server confirmed deletion of [1, 2]. The next diff only changed the counter. Rendering threw “Cannot continue render due to missing component: 2” and the counter stayed at 0. A normal destination worked.

The simpler case started at d4f6ce26. The new commit introduces a second route to the same error. Lock the source, remove 1, send_update to 1 to add and then clear 2, and render 2 in the LiveView's ignored region before unlocking. On 6e35e3da the server confirms [1] and [2] separately. On d4f6ce26 this particular case leaves 2 alive.

| Chromium with a real server | main | 064aa750 | d4f6ce26 | 6e35e3da | Experiment |
| --- | --- | --- | --- | --- | --- |
| Single diff, no outstanding lock | Pass | Pass | Crash | Crash | Pass |
| Single diff, source locked | Pass | Pass | Crash | Crash | Pass |
| Intermediate child moves into ignore before unlock | Pass | Crash | Pass | Crash | Pass |
| Ordinary destination, source locked | Pass | Pass | Pass | Pass | Pass |

A pass means the unrelated counter reached 1 and the browser had no rendering exception. A separate Jest case covers the child returning to an ignored region between the two destruction messages. The negative control checks that a parent and its genuinely removed child are still deleted.

### Code and proposed fix

- In assets/js/phoenix_live_view/view.ts at 1252–1264, the unlock check considers the remaining waiting parents. The new owner can be the LiveView itself.
- At 3304–3314, the old parent is absent and the child has no element to find in the DOM. At 3363–3368 the final confirmation checks DOM presence again. Both can miss a current reference under ignore.
- The experimental patch checks the current rendered template and placed components when ignored regions exist. It deliberately skips the global component cache as a source of placements. The cache includes removed components. It repeats the check at confirmation because placement may have changed since the first message.

This is a candidate fix. It adds a traversal on pages with ignored content. I would review the cost on large views that remove components frequently. A narrower check could track references at the point where patching skips an ignored subtree.

## Verification

- 6e35e3da passed both TypeScript projects, 781 Jest tests and 249 Chromium e2e tests. I also ran the original six regression tests independently with 49 earlier cases, 280 continuous moves, 2,400 reorder scenarios and 12 real-server cases from the previous review. The previous nested LiveView, intermediate cleanup and returning ignored-parent cases passed.
- The new test patch has four reproductions and one cleanup control. Four fail on 6e35e3da. All five pass with the experiment, bringing the totals to 786 Jest and 249 Chromium e2e tests. Both TypeScript projects passed.
- The real-server checks used Chromium and instrumented WebSocket frames. I did not run Firefox or WebKit. I excluded DOM reuse across an unlocked gap per guarantees.md.

### Performance

Headless Chromium, median milliseconds over nine runs, stubbed channel. The removal benchmark covers the local patch and initial report. It excludes the server round trip and confirmation.

| Scenario | d4f6ce26 | 6e35e3da | Experiment |
| --- | ---: | ---: | ---: |
| Remove half of 2,000 stream components | 2.1 | 2.1 | 2.2 |
| Same removal with an ignored region present | 2.2 | 2.2 | 2.5 |
| Unrelated component update while a removed parent has 2,000 unseen children | 0.04 | 0.04 | 0.04 |
| Update that same parent | 0.52 | 1.21 | 1.19 |

The new tracking keeps unrelated diffs cheap in this benchmark. The older revision leaked intermediate children in the replacement case.

The two patches apply independently to 6e35e3da. No tracked files in the checkout were modified.
