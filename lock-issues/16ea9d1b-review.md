# Review of sd-view-clone-links-streams at 16ea9d1b

**Request one change before merging.** The previous six cases pass. The new retry of deferred removals exposes one crash when a locked parent temporarily leaves the server render. I reproduced it against a real LiveView server in Chromium. It passes on the previous commit 05cd9977. Main also crashes.

## High severity · A hidden child can be deleted while its parent is still on the page

1. Show parent LiveComponent 1 in the source section. Inside it, display child LiveComponent 2 next to an empty div with a unique ID and phx-update="ignore".
2. Update the parent to move the child into that div. The browser correctly leaves the div empty. The parent still references child 2 in Rendered.
3. Lock the source section. Remove parent 1 in a diff. The lock keeps the parent on the page. Wait for the round trip for any destruction messages.
4. Before unlocking, return the same parent unchanged in the destination section. There are no overlapping server placements.

The client sends cids_will_destroy for [2], then cids_destroyed for [2]. The server confirms deletion of [2]. The returning diff places parent 1 again without resending the child. Rendering throws “Cannot continue render due to missing component: 2”. The parent is missing after unlock. The failure concerns server state and rendering, independent of DOM reuse across a gap.

| Real-server case | main | 05cd9977 | 16ea9d1b | One-line change |
| --- | --- | --- | --- | --- |
| Parent returns before unlock | Crash | Pass | Crash | Pass |
| Same sequence with a second, empty ignored div elsewhere | Crash | Pass | Pass | Pass |
| Parent never returns | Deletes 2 early | Deletes 1 and 2 together | Deletes 2 early | Deletes 1 and 2 together |
| Source unlocked | Pass | Pass | Pass | Pass |

A return passed when the parent appeared in the destination, the subsequent update moved its child back to the visible slot, and no rendering error occurred. The two locked return cases with the fix sent no destruction reports.

## Cause and recommendation

In assets/js/phoenix_live_view/view.ts lines 1041–1052 the client retries a CID that was protected when its element moved into ignore. The earlier guard at lines 3335–3344 searches only clone roots while a copy exists. The removed parent took the last ignored div out of that copy. The guard returns before inspecting the references of the parent still visible on the page. An unrelated ignored div prevents the early return, explaining the control result.

At line 3344, preserve the early return only if the copy also has no parents waiting for removal.

```ts
if (!hasIgnored && !this.clone?.waitingForRemoval.size) return cids;
```

This reuses the existing tracking and reference walk. The earlier skippedComponents check still avoids the work on ordinary views. The extra traversal can run during a pending removal if this view previously skipped a component or portal in ignore. I also tested removing the selector check altogether. That fixed the crash but unnecessarily kept the slower path active after the last ignored region disappeared.

## Verification

| Client | Jest | Chromium e2e | TypeScript source and test projects |
| --- | ---: | ---: | --- |
| 16ea9d1b | 792 passed | 249 passed | Clean |
| One-line change with three new cases | 795 passed | 249 passed | Clean |

Two of the three new tests fail on HEAD. The unrelated-div control passes. I also ran 66 previous regression checks, 280 continuous moves, 2,400 stream reorders, and real-server scenarios covering the previous ignored-region failures, child cleanup and nested LiveViews on HEAD. The counter returned at 42 after moving back, and a fresh instance started at 0 after genuine removal. No Firefox or WebKit run.

## Performance

The optimization in 16ea9d1b works for unrelated ignored elements. On a page with 8,000 other components and one empty ignored div, deleting a single nested component took 0.3 ms for the patch and 0.1 ms for confirmation on HEAD. The previous revision took 2.2 ms and 2.1 ms respectively. These are medians from headless Chromium with a stubbed channel, excluding network latency.

With 2,000 other components, I also moved a component into an ignored div and removed the whole div before measuring later deletions. HEAD and the one-line fix each took 0.1 ms for the patch and 0.1 ms for confirmation. Removing the selector check altogether took 0.6 ms and 0.6 ms.

An existing trade-off remains while a component is actually hidden in ignore. On HEAD, updating an unrelated component among 2,000 siblings took 0.05 ms before the move and 0.61 ms while the counter was hidden.

The experiment and the test patch apply to 16ea9d1b. I used scratch copies and left the tracked checkout unchanged.
