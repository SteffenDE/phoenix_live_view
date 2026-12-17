# Patching the page while elements are locked

LiveView locks an element while a pushed event waits for its reply. Server updates that arrive during that time must not change the locked element, but they must show up once the lock ends.

While a lock has updates waiting, this branch applies every diff to a detached copy of the view. It then patches the page from the copy and skips locked elements. The page only receives the elements that a diff visited in the copy. Everything else on the page stays as it is.

This document explains why the copy covers the whole view and why the replay is limited to visited elements. Test results and timings are from 2026-12-17.

## Why `main` has nested clones

On `main`, each locked element stores its own clone in `DOM.private(el, PHX_REF_LOCK)`. No commit or PR that I found chose nested clones on purpose. They follow from how the clone is made.

| When | Change | Result |
| --- | --- | --- |
| Until June 2024 | Only form inputs and `phx-disable-with` elements skip patches. They store the new server element. | These elements have no locked children, so nothing nests. |
| 2024-06-04, `2785f5bb` | All elements with a ref skip patches. | Reverted in #3308. The stored containers were applied without handling streams, `phx-update` and nested LiveViews. |
| 2024-06-20, #3313 | The locked element is cloned, and patches go to the clone. | `cloneNode` copies the lock attributes of children. The same lock check runs inside the clone, so locked children get their own clones there. |
| #3324, #3690, #3942, #4513, #4547 | Undo refs recursively, copy nested clones and find components inside of them. | Later code depends on the nesting. |

## Why the copy covers the whole view

The first idea was to propagate clones upwards, so that only the outermost locked element has one. A prototype on `main` did this. The table shows how many of 500 random sessions with locks showed a wrong page at any step.

| Approach | All sessions | Without component moves |
| --- | --- | --- |
| `main` (`128963a8`) | 131 | 82 |
| One clone per outermost lock | 126 | 67 |
| The same, with stream operations applied to the clone | 76 | 0 |
| `sd-lock-clones` | 0 | 0 |
| `sd-view-clone` with `pendingUpdates` | 0 | 0 |

Removing the nesting and applying stream operations to the clone fixes every session without component moves. The remaining failures are components that move into or out of a locked element. Morphdom matches elements by ID within one tree. When the old place is on the page and the new place is in a clone, it cannot match them.

There are two ways to handle these moves:

- **Resolve them across trees.** `sd-lock-clones` does this. It needs a vendored morphdom and about 370 more lines in `dom_patch.ts` than `main`.
- **Grow the clone until it contains both places.** A component can move anywhere in its LiveView, so the clone has to cover the whole view. This is the approach of `sd-view-clone`.

## Why only visited elements are replayed

A complete copy makes moves simple, but it creates another problem. The copy contains the last HTML from the server. It does not know what happened on the page since then, such as a checked box or an opened `<details>`.

LiveView does not send unchanged content again. Stream items are only sent when they are inserted, and unchanged function components and LiveComponents are skipped. Replaying the whole copy writes old HTML over such content and resets its state.

This is not specific to a copy of the view. `main` replays the whole clone of a locked element. If a user checks a box in a stream item inside a `phx-change` form, and an unrelated diff arrives before the reply, the reply unchecks the box. This was reproduced in Chromium with simulated server messages.

The rule is therefore: **if no patch visited an element in the copy, the page keeps its own version.** This gives the same result as patching the page directly, where skipped elements are not touched either.

### Compared to `pendingUpdates`

An earlier version tracked the DOM IDs and component IDs of pending updates and used them to skip stream items. The amount of code is similar, with about 50 added lines for each version.

| | `pendingUpdates` | Visited elements |
| --- | --- | --- |
| Stream items | Skipped unless their ID is pending | Same rule for all elements |
| Other content | Replayed completely | Same rule for all elements |
| Update blocked by a lock inside an item | Retried from the nearest element with an ID | The blocked element stays marked |
| Client state in 16 tested cases | Lost in 4 | Kept in all |
| A component changes inside `phx-update="ignore"` | Update lost while anything is locked | Update applied |
| Result of a tracking bug | Mostly resets client state | Loses a server update |

The last row is the main disadvantage of this version. A missing mark hides a server update, so the random sessions described below matter more.

## How it works

1. `View` creates a `ViewClone` when a diff arrives while the view has locks. It also does so for a diff that changes a detached component, which is a removed component that waits for the server to confirm its removal.
2. `View.patchClone` applies the diff to the copy with a regular `DOMPatch`. This includes stream operations, component moves and portals. Hooks and DOM callbacks do not run for the copy.
3. During this patch, `DOMPatch` calls `markVisited` for each element that it creates or updates. It does not mark elements with `data-phx-skip`, or existing elements that only move.
4. `View.patchFromClone` calls `ViewClone.source()`. This returns a second copy, because morphdom moves elements from its source to the page. `source()` also records which elements of the second copy have updates.
5. `DOMPatch` patches the page from this source. `onBeforeElUpdated` handles each element in one of three ways:
   - **Skip it** if it is locked on the page, or if neither the element nor anything inside of it was visited.
   - **Patch it** if it was visited. `takeUpdate` then removes the mark.
   - **Only continue with its children** if just something inside of it was visited. Its attributes stay as they are, and the `updated` callback of its hook does not run.
6. An element that is skipped because of a lock keeps its mark. The next replay after the reply applies it.
7. The copy is dropped when the view has no locks and no detached components.

When you change `DOMPatch`, make sure that `markVisited` still runs for every element that a patch changes in the copy. Call `takeUpdate` only when the page receives the element.

## Comparing with a session without locks

The random sessions in `assets/test/locks` have a check named `client state`. It runs each session twice, with and without the lock steps. After each step, the client adds an attribute to every element. A patch removes these attributes from the elements that it updates. Once nothing is locked, both pages must have kept the same attributes.

One difference is allowed. If the server updated an element while the update waited for a lock, the client changed an outdated element. The later update can then remove this change.

The check is stricter than the documented guarantees, which do not protect attributes that client code adds. It shows whether a lock changes which elements a patch touches. The table shows how many of the first 1,000 sessions failed it.

| Version | Failed sessions |
| --- | --- |
| `sd-view-clone` with `pendingUpdates` | 814 |
| `main` (`128963a8`) | 618 |
| `sd-lock-clones` | 416 |
| This branch at `59d5f346` | 16 |
| This branch at `bf99669c` | 0, and 9 of the first 20,000 |

To see minimal sessions for failures, run:

```sh
FUZZ_CHECK="client state" FUZZ_RUNS=1000 npx jest assets/test/locks -t seeds
```

Runs with more than about 2,000 sessions can run out of memory. Use `FUZZ_SEED` to continue with later seeds.

## Known problems

`main` handles the first two cases correctly.

- **Some updates inside `phx-update="ignore"` are lost.** The replay stops at an ignored element that was visited itself. This affects a deleted stream item if the diff also visits the ignored element around the stream. It also affects a locked component in an ignored element, if the reply to its event changes the ignored element. Continuing with the children is not a safe fix, because it can overwrite content that belongs to the client.
- **Elements that client code adds can be removed.** To reach an update, morphdom compares the children of each element on the way to it with the copy. It removes children that the copy does not have. An ignored container protects them.
- **A component that moves into a locked element can lose client state.** The second match puts the element of the page into the source tree, which is discarded if its new parent is locked. This causes the 9 failures above.
- **A locked component can be updated before its reply.** This needs a component that leaves its parent in the same update that removes the parent. One of 24,000 sessions shows it (seed 12568).
- **Updates are slower while something is locked.** See the timings below.

`sd-view-clone-links` fixes the first four problems.

## Verification

All results are for `sd-view-clone-visited` at `bf99669c`.

| Check | Result |
| --- | --- |
| Jest | 731 passed |
| 24,000 random sessions with locks (seeds 1 to 24000) | 1 failed, seed 12568 |
| 20,000 random sessions comparing client state (seeds 1 to 20000) | 9 failed |
| 3,000 random sessions with component moves (seeds 700000 to 702999) | All passed |
| End-to-end tests in Chromium 159 | 249 passed |
| End-to-end tests in Firefox 159 | 246 passed, 2 skipped, 1 failed |

The Firefox failure is an upload test (`issues/2835.spec.js`). It also fails on `main`, in 2 of 60 repetitions. The test server needs a higher limit for open files than the default of 1,024. Without it, script downloads fail in Firefox after about 200 tests. WebKit was not tested.

### Timings

Median time in headless Chromium 154 for an update and an empty reply, measured at `59d5f346`. The page has 3,000 rows and no server. In the locked cases, only an unrelated button is locked.

| Page | `main` | `pendingUpdates` | Visited elements |
| --- | --- | --- | --- |
| Plain rows, no lock | 12.7 + 0.0 ms | 12.5 + 0.0 ms | 12.6 + 0.0 ms |
| Plain rows, button locked | 13.0 + 0.1 ms | 24.4 + 10.9 ms | 29.4 + 5.9 ms |
| Function components, no lock | 5.5 + 0.0 ms | 5.4 + 0.0 ms | 5.5 + 0.0 ms |
| Function components, button locked | 5.6 + 0.0 ms | 21.4 + 12.2 ms | 13.1 + 5.3 ms |
