# Review of sd-view-clone-links-streams at 05cd9977

**The previous crash is fixed. I would hold the merge for the next step in the same component's lifetime.** Two real-server cases fail when a component leaves an ignored region. Neither case requires an outstanding lock, duplicate placements, stream operations or nested components.

## Reproduction

The test uses a LiveComponent with ID "first". It initializes a counter to 0 in mount. A send_update sets the counter to 42. There is a visible section and an existing empty div with a unique ID and phx-update="ignore". The server renders exactly one placement.

1. Show the counter in the ordinary section. Verify that it displays 42.
2. In one update, take it out of the ordinary section and have the ignored div render it. The ignored div stays empty as expected. The new guard preserves the CID and the server state.
3. Try each of the following continuations in a fresh session.

### High · Returning to an ordinary section produces an empty root

Move the same counter straight back in one update. No removal gap occurs. The server sends just the placement change because its assigns have not changed. Chromium shows the following element.

```html
<div id="first" data-phx-id="c1-board" data-phx-component="1" data-phx-view="board" data-phx-skip=""></div>
```

The expected result is 42. I also reproduced the empty element after an unrelated render. The ordinary destination control displays 42 throughout. Main and 6e35e3da prematurely destroy the original instance and show a newly mounted 0 on immediate return. The previous behavior also loses state.

In assets/js/phoenix_live_view/view.ts, excludeIgnoredReferences filters the CID at lines 3332 and 3347. The resetRender at line 3363 then runs only for components being destroyed. The preserved component has no element to reuse. Rendering consumes a reset even if a patch skips the ignored content, so resetting only on the first move is insufficient.

### Medium · Removing the final reference leaks the component

After step 2, render the counter nowhere. Allow the destruction handshake to finish. The client never reports the CID. A subsequent send_update to the removed instance still produces a diff. The test changed the counter to 77 this way and observed 77 when the same ID was shown again. A new mount should start at 0. Removing the entire ignored container reproduces the issue too.

Main and 6e35e3da delete the instance prematurely in the no-lock case. Both start fresh when the ID is reused after actual removal. The new code correctly postpones deletion at step 2, then loses the cleanup opportunity. The last reference has no corresponding DOM element to discard. The same issue can arise if the reference is protected during confirmation at view.ts lines 3404–3407.

## Experiments

Both candidate patches apply directly to 05cd9977. Choose one. The test patch applies independently.

- **05cd9977-experiment.patch** remembers the CIDs that the ignored-reference check excluded. At the end of later non-empty updates it reevaluates them. A returning component gets its full render, a genuinely absent one enters the existing handshake, and a still-hidden one remains eligible for rechecking. The set is cleared with the view's destruction reports.
- **05cd9977-guarded.patch** contains the same changes and a performance optimization. It delays the expensive reference search until an ignored patch has actually skipped a component or portal in this view. The flag stays set for that view once triggered.
- **05cd9977-tests.patch** adds six cases, including zero, one and two unrelated updates, a locked source and a move during the destruction handshake. All six fail on HEAD and pass with both candidates.

These are scratch experiments. The retry approach can scan the rendered tree on unrelated updates while a component is actually hidden in ignore. It handles rejected destruction candidates. It does not generally track the lifetime of every component first rendered inside ignored content.

## Checks

| Client | Jest | Chromium e2e | Source and test TypeScript |
| --- | ---: | ---: | --- |
| 05cd9977 | 786 passed | 249 passed | Clean |
| Experiment | 792 passed | 249 passed | Clean |
| Guarded experiment | 792 passed | 249 passed | Clean |

HEAD also passed 60 earlier regression checks, 280 continuous moves, 2,400 stream reorders and the real-server checks for the previous crash, intermediate child cleanup and nested LiveView. The new real-server fixtures verified both directions of the move and server deletion using DOM inspection and WebSocket frames. Firefox and WebKit were not run.

## Performance

Headless Chromium, stubbed channel, times in milliseconds. One component-only update removes a single nested component. A separate empty ignored div on the page has never contained components. Each cell gives the median patch time and median confirmation time, with network latency excluded. I used seven runs with five timed repetitions in each run. Values below the browser timer granularity appear as 0.

| Unrelated sibling components | 6e35e3da | 05cd9977 | Guarded experiment |
| --- | ---: | ---: | ---: |
| 2,000 | 0.1 + 0.0 | 0.6 + 0.5 | 0.1 + 0.1 |
| 8,000 | 0.3 + 0.1 | 2.4 + 2.1 | 0.3 + 0.1 |

The guard avoids walking every placed component when the view has only ignored client-side content. In a separate test with 2,000 sibling components and a counter actually hidden in ignore, unrelated component updates took 0.06 ms on HEAD and 0.62 ms with either experiment. The counter returned empty on HEAD and displayed 42 with either experiment. The extra cost lasts as long as that hidden CID still needs checking.

I used scratch copies. The tracked checkout is unchanged.
