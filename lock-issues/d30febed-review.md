# Review of sd-view-clone-links-streams at d30febed

**Hold the merge for two component lifetime bugs.** Both reproduce on a real LiveView server in Chromium without a lock or any overlapping placement. The previous locked-parent crash is fixed.

## High severity · A LiveComponent in an ordinary template inside a stream row is destroyed immediately

1. Start with an empty stream. Insert one article containing a plain HTML template with a LiveComponent inside.
2. Let the client finish its replies. The article still exists, and the template's content has the component element with CID 1.
3. Call send_update for the component. Reinsert the same row with the same component module and ID. Finally delete the row.

At d30febed the server confirms destruction of CID 1 before step 3. The update produces no component diff. The reinsertion creates CID 2, which the client immediately destroys too. Both main (128963a8) and 16ea9d1b preserve CID 1 for the update and reinsertion. f4f9d540 already has the regression. The experiment keeps CID 1, receives its edit, then releases it when the row is deleted.

In assets/js/phoenix_live_view/view.ts at lines 3262–3286 and 3338–3350, the client can recover references from Rendered or from ignored elements. Ordinary selectors cannot see template.content and Rendered has already released the stream entries. A top-level plain template passes the existing test because Rendered still references its component.

## Medium severity · A child removed from a hidden parent survives on the server

1. Start with an empty div with a unique ID and phx-update="ignore".
2. Render parent LiveComponent 1 with nested child 2 into the div. The browser correctly leaves the div empty.
3. Use send_update to make parent 1 omit child 2. Keep the parent and the ignored div. After all replies, send an update addressed to child 2.

d30febed never asks the server to release the child. The server still returns a diff for 2. This also happens on main. The immediate predecessor f4f9d540 and the experiment release only 2. The same parent outside ignore behaves correctly in all three clients.

In assets/js/phoenix_live_view/view.ts at lines 3241–3256, the ignored element stores both 1 and 2 as independent references. A component-only update changes the parent's current children in Rendered without revisiting that ignored element. Its stored list of descendants can keep a stale child alive until the outer region changes or disappears.

## Experiment

The patch records references on inert templates as well as ignored elements. It stores only the roots of the hidden component graph and consults Rendered for their current descendants. It uses the existing removal batch to check placement when possible. This is a server lifetime change. It does not add live patching inside ordinary template content.

The patches apply together against d30febed. The checkout has no tracked changes.

- d30febed-tests.patch covers eight variants with and without locks, including clearing a template, moving its component to a visible slot, and deleting the row.
- d30febed-experiment.patch is a scratch implementation, +51 and −26 lines across five source files.
- d30febed-traces.json contains the real-server observations. In the template cases, prep inserts a row, kick edits its component and schedules reinsertion, and checksub deletes the row. In the ignored cases, prep adds the hidden parent and child, kick drops the child, and checksub attempts to edit that child.

| Check | d30febed | Experiment |
| --- | ---: | ---: |
| TypeScript, source and tests | Pass | Pass |
| Jest | 827 / 827 | 835 / 835 including new tests |
| New variants alone | 0 / 8 | 8 / 8 |
| Chromium e2e | 249 / 249 | 249 / 249 |
| Continuous moves, Chromium with stubbed channel | 280 / 280 | 280 / 280 |
| Stream reorders, Chromium with stubbed channel | 2,400 / 2,400 | 2,400 / 2,400 |

An additional 140 checks for retained DOM identity across a real removal gap fail equally on both versions. This is explicitly outside the agreed guarantee. Of 69 earlier probes, four initially failed on the timing of cids_will_destroy. All 69 passed on d30febed when those four checked for premature cids_destroyed and the final deleted IDs. The server traces agreed.

With 2,000 other components, an unrelated component update took about 0.06 ms, or 0.60 ms while a hidden component waited. In a separate stress test inserting 2,000 components into an existing ignored element, d30febed made 2,000 document.querySelector calls. The experiment made zero and reduced the median from 20.2 to 18.7 ms. Times are local Chromium measurements.

The standalone sd-stream-fixes branch at 538b2369 passed all 508 Jest tests. Chromium passed 243 of 244. The teleported stream test sampled three rows instead of four and failed twice in ten isolated reruns. With the polling assertion used on the combined branch, the same source passed 15 of 15. I found no persistent missing row in this test. Firefox and WebKit were not run.
