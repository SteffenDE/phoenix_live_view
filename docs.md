# Patching the page while elements are locked

LiveView locks an element while a pushed event waits for its reply. Server updates that arrive during that time must not change the locked element, but they must show up once the lock ends.

While a lock has updates waiting, this branch applies every diff to a detached copy of the view. Each node in the copy refers to its node on the page. The page only receives the elements that a diff visited in the copy, and a locked element receives them when its lock ends. Everything else on the page stays as it is.

This document explains why the copy covers the whole view, why the replay is limited to visited elements, and why the copy is linked to the page. Test results and timings are from 2026-12-17 and 2026-12-18.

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

## Why the copy is linked to the page

`sd-view-clone-visited` patches the page from the copy with a second morphdom run. Morphdom has to match the two trees again, and it can only match elements by ID. This causes four problems:

- Morphdom removes children that the copy does not have. Elements that client code added on the way to an update are lost.
- The run stops at a visited element with `phx-update="ignore"`. Some updates inside of it never reach the page.
- Morphdom moves matched elements from the page into its source tree. A component that moves into a locked element can lose client state this way.
- Each replay copies the copy and compares the whole view. An empty reply takes about 6 ms on a page with 3,000 rows.

On this branch, the copy records which node on the page each of its nodes belongs to. `ViewClone` creates these links when it copies the view. `ClonePatch` adds a link for each node that it creates on the page. With the links, the replay goes straight to the visited elements. It does not compare children that no diff touched, so it cannot remove or reset them.

The cost is a second implementation of patching. `ClonePatch` has about 280 lines, and the branch adds about 300 lines to `sd-view-clone-visited` in total. `ClonePatch` updates attributes, places children and calls the same callbacks as the morphdom run. It has to stay consistent with `DOMPatch`. Form fields still go through morphdom, which handles their properties.

## How it works

1. `View` creates a `ViewClone` when a diff arrives while the view has locks. It also does so for a diff that changes a detached component, which is a removed component that waits for the server to confirm its removal. `ViewClone` links every node of the copy to its node on the page.
2. `View.patchClone` applies the diff to the copy with a regular `DOMPatch`. This includes stream operations, component moves and portals. Hooks and DOM callbacks do not run for the copy.
3. During this patch, `DOMPatch` calls `markVisited` for each element that it creates or updates. It does not mark elements with `data-phx-skip`, or existing elements that only move. It also records the stream items that the patch inserts or moves.
4. `View.patchFromClone` starts a `DOMPatch` that runs `ClonePatch` in place of morphdom. `ClonePatch` collects the visited elements and the elements around them. It walks the copy from the root and only enters these elements.
5. `ClonePatch` handles each element in one of four ways:
   - **Skip it** if it is locked on the page. The marks on it and inside of it stay.
   - **Only continue with its children** if it was not visited itself. Its attributes stay as they are, and the `updated` callback of its hook does not run.
   - **Patch it** if it was visited. `ClonePatch` calls `onBeforeElUpdated`, updates the attributes and places the children. For each child in the copy, it uses the linked node, an element with the same ID that is still on the page, or a new node.
   - **Pass it to morphdom** if it is an `input`, `select` or `textarea`.
6. In a stream, `ClonePatch` only places the items that the server inserted or moved. The other items keep their order on the page, and elements that client code added to the stream stay.
7. At the end, `ClonePatch` removes the nodes that are no longer in the copy. Until then, another place can take an element out of a removed one.
8. An element that is skipped because of a lock keeps its mark. The next replay after the reply applies it.
9. The copy is dropped when the view has no locks and no detached components.

When you change `DOMPatch`, make sure that `markVisited` still runs for every element that a patch changes in the copy. If a patch replaces a node on the page while a copy exists, call `replaceLink`.

## Comparing with a session without locks

The random sessions in `assets/test/locks` have a check named `client state`. It runs each session twice, with and without the lock steps. After each step, the client adds an attribute to every element. A patch removes these attributes from the elements that it updates. Once nothing is locked, both pages must have kept the same attributes.

One difference is allowed. If the server updated an element while the update waited for a lock, the client changed an outdated element. The later update can then remove this change.

The check is stricter than the documented guarantees, which do not protect attributes that client code adds. It shows whether a lock changes which elements a patch touches. The table shows how many of the first 1,000 sessions failed it.

| Version | Failed sessions |
| --- | --- |
| `sd-view-clone` with `pendingUpdates` | 814 |
| `main` (`128963a8`) | 618 |
| `sd-lock-clones` | 416 |
| `sd-view-clone-visited` at `59d5f346` | 16 |
| `sd-view-clone-visited` at `bf99669c` | 0, and 9 of the first 20,000 |
| This branch at `cae06de4` | 0, and 0 of the first 20,000 |

To see minimal sessions for failures, run:

```sh
FUZZ_CHECK="client state" FUZZ_RUNS=1000 npx jest assets/test/locks -t seeds
```

Runs with more than about 2,000 sessions can run out of memory. Use `FUZZ_SEED` to continue with later seeds.

## Known problems

- **Updates are slower while something is locked.** Each diff is applied to the copy and then to the page. See the timings below.
- **`ClonePatch` and morphdom can behave differently.** The same update then gives a different page depending on whether something was locked. The random sessions compare both paths for regular elements, components, streams and form fields. They do not contain hooks, portals, `phx-update="ignore"` or nested LiveViews. Only the Jest and end-to-end tests cover these.
- **A custom `onBeforeElUpdated` callback makes the replay copy more.** If the `dom` option sets this callback, `ClonePatch` passes a deep copy of each visited element to it. The cost was not measured.
- **A missing mark still hides a server update**, as described above.

`sd-view-clone-visited` lists four more problems in its `docs.md`. They do not occur on this branch: lost updates inside `phx-update="ignore"`, removed client elements, lost client state after a move into a locked element, and a locked component that is updated before its reply (seed 12568).

## Verification

All results are for `sd-view-clone-links` at `cae06de4`.

| Check | Result |
| --- | --- |
| Jest | 738 passed |
| 24,000 random sessions with locks (seeds 1 to 24000) | All passed |
| 20,000 random sessions comparing client state (seeds 1 to 20000) | All passed |
| 6,000 random sessions for each of the other four checks (seeds 1 to 6000) | All passed |
| 3,000 random sessions with component moves (seeds 700000 to 702999) | All passed |
| End-to-end tests in Chromium 159, three repetitions | 747 passed |
| End-to-end tests in Firefox 159, three repetitions | 740 passed, 6 skipped, 1 failed |

The Firefox failure is an upload test (`issues/2835.spec.js`). It also fails on `main`, in 2 of 60 repetitions in Firefox and in 1 of 100 in Chromium. A second test (`issues/3530.spec.js`) failed once in an earlier Chromium run of this branch. In 100 repetitions, it fails 2 times on this branch, 7 times on `sd-view-clone-visited` and 4 times on `main`.

The test server needs a higher limit for open files than the default of 1,024. Without it, script downloads fail in Firefox after about 200 tests. WebKit was not tested.

### Timings

Median time in headless Chromium 154 for an update and an empty reply. The page has 3,000 rows and no server. In the locked cases, only an unrelated button is locked. The first three columns were measured at `59d5f346`, the last one at `cae06de4`.

| Page | `main` | `pendingUpdates` | Visited elements | Links |
| --- | --- | --- | --- | --- |
| Plain rows, no lock | 12.7 + 0.0 ms | 12.5 + 0.0 ms | 12.6 + 0.0 ms | 12.3 + 0.0 ms |
| Plain rows, button locked | 13.0 + 0.1 ms | 24.4 + 10.9 ms | 29.4 + 5.9 ms | 32.5 + 0.1 ms |
| Function components, no lock | 5.5 + 0.0 ms | 5.4 + 0.0 ms | 5.5 + 0.0 ms | 5.4 + 0.0 ms |
| Function components, button locked | 5.6 + 0.0 ms | 21.4 + 12.2 ms | 13.1 + 5.3 ms | 11.3 + 0.1 ms |

With links, the reply costs the same as on `main`. While something is locked, the update itself takes 2 to 2.5 times as long as on `main`, because the diff is applied to the copy first.
