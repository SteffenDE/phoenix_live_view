# Blind review R6 (Opus): sd-view-clone-links-streams

Date: 2026-12-22. Reviewed `3ba73bb6` against `main` (`128963a8`), `assets/js/` only.
I did not read any existing file in `.workspace/`, and I changed no tracked files.

## Verdict

**One release blocker (B1).** It is a regression from `main` and has a two-line fix.
N1 is also a confirmed regression from `main`. It needs a rare timing, so I do not call it a blocker, but I recommend fixing it in the same change.

## Release blocker

### B1: A component that leaves a closing portal is replaced by a dead or empty copy

**Trigger.** One diff removes a portal and moves a LiveComponent from it into one of these places:

- a stream row
- another portal
- a sibling component, in a component-only diff

No lock or `phx-remove` is needed. Example: a card is edited in a portal modal, and "Done" closes the modal and inserts the card into a list stream.

**Result** (`portal_move_probe.js`):

| Destination | Portal re-rendered before | `main` | Branch |
| --- | --- | --- | --- |
| Stream row | no | same node, input and hook kept | new node, input lost, hook destroyed and not mounted again |
| Stream row | yes | same node, input and hook kept | **empty** `<div id="card" data-phx-skip>` |
| Sibling component | no | new node, hook mounted again | new node, hook destroyed and not mounted again |
| Sibling component | yes | new node, hook mounted again | same as above, and `data-phx-skip` stays on the element |
| Other portal | no | empty element | new node, hook destroyed and not mounted again |
| Other portal | yes | empty element | empty element |

These cases work on the branch: the portal stays open, the destination is a regular element, or an unrelated lock is active.

**Cause.** `ComponentPlaces.detach` (`component_places.ts:95` and `:106`) walks `DOM.portalRoots(el)`.
On the live page, this includes the inert content of the removed `<template data-phx-portal>`.
That content is a copy of the last portal HTML, and unchanged components in it are empty skip elements.
`detach` stores the copy in `detached`, and `existing()` prefers `detached` over the index. `take()` then returns the copy instead of the live component in the teleported wrapper.
In a `ViewClone`, the template holds the real content, so walking it is correct there.

**Fix.** Use `this.clone ? DOM.portalRoots(el) : [el]` in both loops.

## Non-blockers

### N1: Empty component after several diffs are queued behind a `phx-remove` transition (regression)

**Trigger** (`fade_queue_probe.js`, uses the real `requestDOMUpdate` queue):

1. An unrelated `phx-remove` transition is running, so the following diffs are queued.
2. Diff A removes a component that has its own `phx-remove`.
3. Diff B adds it again inside a wrapper.
4. Diff C removes the wrapper.
5. Diff D adds it again.

Diffs B to D run before the first fade of the component ends. The component is then an empty `data-phx-skip` element. `main` renders its content.

**Cause.** `classifyDeadCIDs` (`view.ts`) counts the fading element as present, so it does not call `resetRender`. `ComponentPlaces` and `DOMPatch` do not reuse fading elements, so nothing fills the skip element.

**Fix.** Call `resetRender` if the only placement of a present CID is fading. Check `fadingCounts` first. Without this guard, the test "bulk LiveComponent appends under a lock do not run per-row document.querySelector" fails.

### N2: Child LiveView stays stale after its parent rejoins (also on `main`)

If the parent locks an element inside a child LiveView, a waiting update of the child is not shown when the parent rejoins. The next diff of the child shows it. `main` behaves the same (`child_lock_rejoin_probe.js`).
`releaseExternalRefs` skips these elements because `this.el.contains(el)` is true for elements in child views.

### N3: The copy adds a fixed cost per lock cycle

Chromium, best of two medians, in ms:

| Scenario | `main` | Branch |
| --- | --- | --- |
| Unrelated text, unrelated lock and ack, 10k rows | 10.8 | 57.3 |
| 2k components, 20 updates behind a lock and ack | 1.1 | 8.1 |
| Initial stream, 5k rows | 22.4 | 30.1 |
| Append one row to 10k | 8.6 | 8.5 |
| Reset 5k rows | 61 | 52.5 |
| Unrelated text, 10k rows, no lock | 9.7 | 5.0 |
| Remove 1k of 2k components | 23.7 | 8.1 |

I found no quadratic behavior in the measured scenarios.

### N4: Behavior differences without an action

- Two stream containers that render the same row ID: the branch keeps the row in one container, `main` keeps both. Duplicate IDs are invalid.
- Two updates to a locked `phx-update="prepend"` container are now in the correct order. They were not on `main`.

## Suggested fixes

`blind-r6-opus-probes/suggested-fixes.patch` fixes B1 and N1. I tested it in a separate copy of the tree:

- All 943 Jest tests pass.
- All portal, fade and minimized fuzz cases pass.

The fuzz runs with the fixes happened before I added the `hasFading` guard. The Jest suite and the probes ran with it. I did not run lint or the type check on the patch.

The patch does not add regression tests. `portal_move_probe.js` and `fade_queue_probe.js` can be turned into tests.

## Validation

- HEAD: 943 of 943 Jest tests, `tsc`, test type check, ESLint and Prettier pass.
- New fuzzer (`fuzz.js`) with its own server model. It covers components without IDs, nested components, components in stream rows, stream transfers, `phx-remove`, two portals, hooks, replies combined with acks, late `cids_*` replies, rejoins, a child LiveView and an ignored region. It checks the HTML, unique IDs, hook lifecycle, and early or missing component destroy messages.
- HEAD: about 13,300 sessions. Seed 5609 found B1, seed 1930 found N1, and 4 rejoin sessions failed. I minimized one of those 4, and it is N2.
- With the fixes: no failures in about 5,800 further sessions with child views, rejoins and ignored regions. Seed 1930 was not run again as a full session, but its minimized form passes.
- `main` fails 77 of 300 sessions of the same fuzzer.

## Not covered

- End-to-end tests, because `priv/static` is not rebuilt.
- Fuzzing of sticky LiveViews, live navigation, uploads, form recovery and nested portals. I only read this code.
- Browsers other than Chromium (performance only). All correctness probes ran in jsdom.
