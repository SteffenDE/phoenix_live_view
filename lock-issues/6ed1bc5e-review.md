# Review of sd-view-clone-links-streams at 6ed1bc5e

Both findings from d30febed are fixed. Chromium with a real server kept the same CID when reinserting a stream row containing a plain template, delivered the component edit and released the CID on deletion. Updating a parent inside an ignored slot to drop its child released only the child. Both cases also passed the previous Jest reproductions.

## Non-blocking · A component introduced inside an ignored slot loses state

**Reclassified on 2026-12-21.** The ignored slot correctly stays empty. The later visible placement renders with fresh state, and this reproduction shows no rendering crash. Under the [maintainer's review decision](lock-issues/guarantees.md#livecomponents-inside-ignored-content), preserving this never-mounted component's state is optional. The experimental patch and tests below document a possible improvement.

A stream row has to arrive twice before the list first unlocks. Only the second render contains the component. This also fails at d30febed.

1. Lock a currently empty stream container. In the Chromium reproduction a parent LiveView pushes an event with the child list as its loading target, keeping the list locked while the child LiveView can process events.
2. Insert a row containing an empty div with a unique ID and phx-update="ignore". While still locked, reinsert the same row with LiveComponent 1 inside the ignored div.
3. Unlock with no further change to the list. The row appears, and the ignored slot stays empty as expected. The client also sends cids_will_destroy and cids_destroyed for 1. The server confirms deletion.
4. Send an edit to the component via send_update. Then move the component from the row to an ordinary visible slot in one render. The server creates CID 2 with the default text. There was no absence or duplicate placement on the server.

| Real server with Chromium | Lock before first insert | Lock after first insert | No lock |
| --- | --- | --- | --- |
| main (128963a8) | CID 1, empty output | CID 1, empty output | CID 1, empty output |
| d30febed | CID 2, default text | CID 1, edited | CID 1, edited |
| 6ed1bc5e | CID 2, default text | CID 1, edited | CID 1, edited |
| Experiment | CID 1, edited | CID 1, edited | CID 1, edited |

Main retains the server instance and receives the edit but shows an empty component shell on the move. The premature server teardown is specific to the reviewed branch in this comparison.

In assets/js/phoenix_live_view/clone_patch.ts lines 116–118, patching an existing ignored element transfers its hidden CID references. In create at lines 297–317, only ordinary HTML templates receive them. A newly materialized ignored element is cloned without its private references. Once the copy is discarded, the stream entry has already left Rendered, so nothing keeps the CID alive.

The experiment moves the existing DOM.copyIgnoredCIDs(el, node) call above the template check in create. This transfers the stored roots on the first insertion. The patch changes one source file and has no protocol changes.

## Optional cleanup

At clone_patch.ts lines 107–111, replay of an existing ordinary template now replaces its content with a deep clone. In jsdom this replaced the node inside a static template on unrelated updates during a lock. A dynamic template changed from old to new still read old, because the copy itself did not receive new content. The stale text also occurs on main and d30febed. Only the extra node replacement is new. I would keep copying the CID references and omit the extra replacement on updates unless a test demonstrates why it is needed. The experiment leaves this behavior alone.

## Verification

| Check | 6ed1bc5e | Experiment |
| --- | ---: | ---: |
| TypeScript, source and tests | Pass | Pass |
| Jest | 835 / 835 | 839 / 839 including the four added cases |
| Four added variants alone | 3 / 4 | 4 / 4 |
| Chromium e2e | 249 / 249 | 249 / 249 |
| Continuous moves in Chromium with stubbed channel | 280 / 280 | 280 / 280 |
| Stream reorders in Chromium with stubbed channel | 2,400 / 2,400 | 2,400 / 2,400 |

77 earlier targeted tests also passed at 6ed1bc5e. The 140 separate DOM identity checks across an actual removal gap remain outside the agreed guarantee. Firefox and WebKit were not run.

6ed1bc5e-experiment.patch and 6ed1bc5e-tests.patch apply together against 6ed1bc5e. In 6ed1bc5e-traces.json, cross holds the list lock, prep inserts the empty row, kick inserts the hidden component, and checksub sends the edit and schedules the continuous move. The checkout has no tracked changes.
