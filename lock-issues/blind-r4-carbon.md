# Independent Code Review: `sd-view-clone-links-streams` (`baa40b42`) vs `main`

- **Branch / Commit Reviewed**: `sd-view-clone-links-streams` at `baa40b42b3b98212f36465a0f5a8d46c584b04c2`
- **Diff Scope**: `git diff main...HEAD -- assets/js/` (12 files across `assets/js/phoenix_live_view/`)
- **Reproduction Probes Root**: `/Users/steffen/oss/phoenix_live_view/.workspace/lock-issues/blind-r4-carbon-probes`
- **Run All Probes**:
  ```bash
  npx jest --collectCoverage=false --roots .workspace/lock-issues/blind-r4-carbon-probes
  ```
  *(Current status on `baa40b42`: **6 failed suites / 15 failed tests out of 15**, confirming every reported blocker.)*

---

## Executive Summary

The overall architecture of `ViewClone` + `ClonePatch`, `ComponentPlaces`, pure ID-array stream simulation (`stream.ts`), and unified CID reachability (`classifyDeadCIDs` / `withRemovalBatch`) is clean, well-structured, and eliminates several longstanding locking and stream reconciliation bugs from `main`. No severe algorithmic (`O(N^2)`) performance regressions were found.

However, **6 confirmed release blockers** (spanning **15 failing probe tests**) remain on `baa40b42`:

1. **Blocker 1 — `PHX_SKIP` short-circuit on `<.portal>` root element drops & destroys unchanged LiveComponents moved into portals and breaks `<.portal target={@target}>` retargeting** (`dom_patch.ts:1629`, `dom_patch.ts:1658-1660`, `component_places.ts:44-51`).
2. **Blocker 2 — Direct regression vs `main`: `phx-hook` on an empty `phx-update="stream"` container misses `beforeUpdate()` and `updated()` when stream items are inserted** (`dom_patch.ts:1205`, `view.ts:749`).
3. **Blocker 3 — Streams inside `phx-update="ignore"` and plain `<template>` corrupt CID lifecycle (premature `cids_destroyed` + subsequent render crash, OR permanent CID leak on rejoin) and leak internal `<template data-phx-stream-id>` markers; `PHX_SKIP` inside `phx-update="ignore"` wipes `ignoredCIDs`** (`dom_patch.ts:1205`, `dom_patch.ts:962-974`, `view.ts:3595-3626`, `stream.ts:29-46`).
4. **Blocker 4 — Moving a hooked element or nested child LiveView out of a deleted/evicted `phx-remove` stream row into an existing updated row fails to reclaim the element, causing duplicate DOM IDs (`dom.duplicate-id`), destroyed hook state, and child LiveView teardown/remount** (`dom_patch.ts:386-409`, `dom_patch.ts:552-571`, `dom_patch.ts:1015-1029`).
5. **Blocker 5 — Changing the root element `id` inside a `<.portal>` permanently leaks the old teleported wrapper in the DOM alongside the new one, leaks hooks and LiveComponent CIDs, and actively rescues/re-attaches the zombie wrapper across target replacements** (`view.ts:1510-1554`, `dom_patch.ts:1632-1648`, `dom_patch.ts:1651-1714`, `clone_patch.ts:415-476`).
6. **Blocker 6 — Off-DOM sticky LiveViews (parked behind a lock during superseded live navigation `A -> B -> C`, or inside a temporarily detached portal wrapper during `replaceMain`) are permanently orphaned off-DOM while staying alive as zombie root views in `liveSocket.roots`** (`live_socket.ts:972-1006`, `view.ts:1248-1250`).

---

## Confirmed Release Blockers

### Blocker 1: `PHX_SKIP` Short-Circuit on `<.portal>` Root Element Destroys Moved LiveComponents and Breaks Portal Retargeting

- **Severity**: Critical (Silent DOM loss, hook destruction, unintended server LiveComponent destruction, broken dynamic `target` retargeting)
- **Files / Lines**:
  - `assets/js/phoenix_live_view/dom_patch.ts:1658-1660` (`teleport`)
  - `assets/js/phoenix_live_view/dom_patch.ts:1629` (`patchPortal`)
  - `assets/js/phoenix_live_view/component_places.ts:44-51` (`ComponentPlaces.prepare`)
- **Probe File**: `.workspace/lock-issues/blind-r4-carbon-probes/assets/test/blocker_1_portal_skip_test.ts`
- **Repro Command**:
  ```bash
  npx jest --collectCoverage=false --roots .workspace/lock-issues/blind-r4-carbon-probes -- blocker_1_portal_skip_test.ts
  ```
- **Root Cause**:
  1. Both `Rendered.toString(onlyCids)` (in full diffs) and `ComponentPlaces.prepare(source)` (even in `componentOnly` diffs where `Rendered` emitted full HTML!) annotate any unchanged LiveComponent that already exists elsewhere in the view with `data-phx-skip`. Unchanged HEEx function components (`r: 1`) also emit `data-phx-skip`.
  2. When such a LiveComponent is moved into `<.portal>` as the portal's single root element (from inline DOM or from another portal), `morphdom` first detaches the existing element from its old container via `ComponentPlaces.detach(el)`.
  3. Next, `DOMPatch.teleport` runs on the `<template data-phx-portal>` and immediately hits:
     ```ts
     const toTeleport = el.content.firstElementChild;
     if (this.skipCIDSibling(toTeleport)) {
       return true;
     }
     ```
     (And when a lock is active, `DOMPatch.patchPortal` on `ViewClone` similarly hits `if (!source || this.skipCIDSibling(source)) return;` before updating an existing `<template>`'s content or reclaiming the detached component from `ComponentPlaces`.)
  4. Because `teleport` / `patchPortal` returns early:
     - `places.take(...)` is never called to place the existing component into `portalContainer`.
     - `this.view.pushPortalElement(...)` is never called.
     - `#portal-target` is left completely empty (or retains stale previous content when locked).
     - `places.finish()` treats the detached component as unused, **destroys all its hooks and nested LiveViews**, and **pushes `cids_will_destroy` -> `cids_destroyed` to destroy the LiveComponent on the server**.
  5. Additionally, when `<.portal id="p1" target={@target}>` changes `target` (e.g., `"#target-a"` -> `"#target-b"`) while its root element is an unchanged function component (`r: 1`) or LiveComponent (`data-phx-skip`), `teleport` returns at line 1659 *before* reaching `if (portalContainer && !portalContainer.contains(existing)) portalContainer.appendChild(existing)` (line 1673) and *before* updating `pushPortalElement(updated, targetSelector, el.id)` (line 1712). Because `existing.isConnected` is still `true` inside `#target-a`, `syncOwnPortals` (`else if (!el.isConnected)`) does not move it either — leaving the portal permanently stuck in `#target-a`.
- **Suggested Fix**:
  - In `DOMPatch.teleport`: do not return before resolving `existing` (falling back to `this.places?.take(toTeleport, portalContainer)` when `!existing` and `toTeleport` is a view-owned component), checking `portalContainer` existence, moving `existing` into `portalContainer` if `!portalContainer.contains(existing)`, ensuring `PHX_TELEPORTED_REF` / `PHX_TELEPORTED_SRC` are set on `existing`, and calling `this.view.pushPortalElement(existing, targetSelector, el.id)`. Only skip the recursive `morph(...)` when `this.skipCIDSibling(toTeleport)` and `existing` is already placed.
  - In `DOMPatch.patchPortal`: when `this.skipCIDSibling(source)` is true, only return early if `target` already exists with `target.id === source.id && target.localName === source.localName`; otherwise reclaim via `this.places?.take(source, template)` (or morph) and replace `template.content` so `ViewClone` has the real component subtree rather than stale content or an empty skip shell.

---

### Blocker 2: `phx-hook` on Empty `phx-update="stream"` Container Never Fires `beforeUpdate` or `updated` When Items Are Inserted (Regression vs `main`)

- **Severity**: High (Direct regression vs `main`; breaks common `ChatScroll`, `Sortable`, drag-and-drop, and list hooks attached to stream containers)
- **Files / Lines**:
  - `assets/js/phoenix_live_view/dom_patch.ts:1205` (`extractStreams` called before `morph`)
  - `assets/js/phoenix_live_view/view.ts:743-755` (`triggerBeforeUpdateHook`: `!fromEl.isEqualNode(toEl)`)
- **Probe File**: `.workspace/lock-issues/blind-r4-carbon-probes/assets/test/blocker_2_empty_stream_hook_test.ts`
- **Repro Command**:
  ```bash
  npx jest --collectCoverage=false --roots .workspace/lock-issues/blind-r4-carbon-probes -- blocker_2_empty_stream_hook_test.ts
  ```
- **Root Cause**:
  1. On `main`, incoming stream items remained children of `<ul id="messages" phx-update="stream" phx-hook="ChatScroll">` in `toEl` during `morphdom`. When inserting into an empty stream container (`fromEl` has 0 children, `toEl` has `>= 1` `<li>` children), `!fromEl.isEqualNode(toEl)` evaluated to `true`, firing `hook.beforeUpdate(toEl)` and recording `updatedHookIds.add(fromEl.id)` so `hook.updated()` fired once the items were inserted.
  2. On `HEAD`, `extractStreams(source, this.streams)` runs *before* `morph(targetContainer, source)` and removes both `<template data-phx-stream-id>` and all stream item children from `toEl`.
  3. Whenever `fromEl` currently has 0 children (either on initial empty mount or after all items were deleted/reset), `fromEl` (`<ul ...></ul>`) and stripped `toEl` (`<ul ...></ul>`) have `fromEl.isEqualNode(toEl) === true`!
  4. `View.triggerBeforeUpdateHook` returns `undefined`, suppressing both `beforeUpdate` and `updated` even though `applyStream` inserts new stream items into `#messages` moments later. (Notably, when a lock is active, `ClonePatch` compares `liveUl` against `copyUl` *after* `applyStream` populated `copyUl`, so hooks fire when locked and silently fail when unlocked.)
- **Suggested Fix**:
  - When a hooked stream container has pending operations in `incomingStreams` (or when `applyStream` mutates `liveContainer` / updates touched items even if `morph` did not see structural differences on the stripped `toEl`), ensure `triggerBeforeUpdateHook` / `updated` lifecycle callbacks fire rather than treating the stripped empty `toEl` as equal to an empty `fromEl`.

---

### Blocker 3: Streams and `PHX_SKIP` Inside `phx-update="ignore"` / Plain `<template>` Corrupt CID Lifecycle (Premature Destroy + Crash, Rejoin CID Leak, and Marker Leak)

- **Severity**: High (Client render crash `Cannot continue render due to missing component`, premature server stateful component destruction, permanent server/client CID memory leaks, and leaked internal `<template data-phx-stream-id>` DOM nodes)
- **Files / Lines**:
  - `assets/js/phoenix_live_view/dom_patch.ts:1205` (`extractStreams` strips stream items before `noteIgnoredContent`)
  - `assets/js/phoenix_live_view/dom_patch.ts:962-974` (`applyStream` early return on `isInsideIgnored`)
  - `assets/js/phoenix_live_view/dom_patch.ts:1368-1372` (`incomingStreams` unconsumed items passed to `discardUnmountedItem`)
  - `assets/js/phoenix_live_view/view.ts:3595-3626` (`noteIgnoredContent` deleting `ignoredCIDs` when `cids.size === 0` even if `toEl` contains `[data-phx-skip]`)
  - `assets/js/phoenix_live_view/stream.ts:29-46` (`allWithPortals` skipping non-portal `<template>` fragments)
- **Probe File**: `.workspace/lock-issues/blind-r4-carbon-probes/assets/test/blocker_3_ignored_stream_cid_lifecycle_test.ts`
- **Repro Command**:
  ```bash
  npx jest --collectCoverage=false --roots .workspace/lock-issues/blind-r4-carbon-probes -- blocker_3_ignored_stream_cid_lifecycle_test.ts
  ```
- **Root Cause (4 Verified Failure Modes)**:
  - **3A — Premature CID destruction & subsequent render crash**:
    When a server diff inserts a stream row containing a LiveComponent (`cid = 1`) inside an existing `phx-update="ignore"` subtree, `extractStreams` removes the row from `source` *before* `morphdom` hits `onBeforeElUpdated` and calls `noteIgnoredContent(fromEl, toEl)`. Thus `ignoredCIDs` on `fromEl` never records `cid = 1`, `Rendered.comprehensionToBuffer` has already cleared the stream's `rendered[KEYED]` to `{ kc: 0 }`, and `applyStream` drops the insert (`isInsideIgnored`). At the end of `withRemovalBatch`, `classifyDeadCIDs` sees `cid = 1` in `diffCIDs` with no DOM placement, no `ignoredCIDs` anchor, and no `Rendered` reference — so it **destroys `cid = 1` (`cids_will_destroy` -> `cids_destroyed`) and prunes `rendered.c[1]`**! If the server subsequently moves `cid = 1` into visible DOM (or sends a diff referencing `cid = 1`), `Rendered` crashes with `Error: Cannot continue render due to missing component: 1`.
  - **3B — Permanent CID leak on rejoin**:
    When a view rejoins (`onJoin`) and renders a stream row containing `cid = 1` inside an existing `<div id="ig" phx-update="ignore"><section id="rows" phx-update="stream"></section></div>`, `extractStreams` strips the row before `noteIgnoredContent`, `applyStream` returns early at `isInsideIgnored` without recording `unmountedDiscarded`, and `onJoin` runs outside `withRemovalBatch`. Neither `ignoredCIDs` nor `unmountedAlive` tracks `cid = 1`. When `#ig` is later removed (`update({ 0: "" })`), `cid = 1` is never reported as destroyed.
  - **3C — Internal `<template data-phx-stream-id>` marker leaked into plain `<template>.content`**:
    `allWithPortals` in `stream.ts` only descends into `template[data-phx-portal]`, so any stream rendered inside a plain `<template>` leaves `<template data-phx-stream-id="...">` inside `template.content` in the live DOM.
  - **3D — `PHX_SKIP` on an unchanged function component inside `phx-update="ignore"` wipes `ignoredCIDs`**:
    When `<div id="ig" phx-update="ignore" data-tick={@tick}>` contains an unchanged function component (`r: 1`) wrapping a LiveComponent `cid = 1`: after an initial update while `#c1` is still in `#ig` (consuming `component[1].reset`), if client-side JS replaces `#ig.innerHTML` (the standard `phx-update="ignore"` widget pattern) and a subsequent update touches `data-tick`, `Rendered` emits the function component as `<div data-phx-id="..." data-phx-skip></div>`. `noteIgnoredContent(fromIg, toIg)` scans `toIg`, finds `cids.size === 0`, and executes `DOM.deletePrivate(fromEl, "ignoredCIDs")` — leaking `cid = 1` forever when `#ig` is later removed!
- **Suggested Fix**:
  - Strip `<template data-phx-stream-id>` markers inside plain `<template>.content` as well (without extracting plain-template stream items into `incomingStreams` for live DOM application), OR record `noteIgnoredContent` *before* `extractStreams` peels stream items out of ignored subtrees (and merge CIDs from ignored stream inserts into the enclosing ignored element's `ignoredCIDs`, deleting removed IDs on `stream_delete` / `reset` if tracked).
  - In `noteIgnoredContent`: if `toEl` (or any nested `<template>.content`) contains `[data-phx-skip]` shells, preserve previously anchored `ignoredCIDs` that are still reachable (or resolve magicId/component skip shells) rather than unconditionally deleting `ignoredCIDs` when `cids.size === 0`.

---

### Blocker 4: Moving a Hooked Element or Child LiveView from a Deleted `phx-remove` Stream Row into an Existing Updated Row Causes Duplicate IDs, Hook Reset, and Child LiveView Destruction

- **Severity**: High (Duplicate DOM IDs + `dom.duplicate-id` errors, hook state loss & out-of-order `destroyed()`, child LiveView session destruction and remount)
- **Files / Lines**:
  - `assets/js/phoenix_live_view/dom_patch.ts:1015-1029` (`applyStream` Step 1 skips `indexStreamRestorable` when `maybePendingRemove(child)` is true)
  - `assets/js/phoenix_live_view/dom_patch.ts:368-409` (`canReclaimFromStream`)
  - `assets/js/phoenix_live_view/dom_patch.ts:552-571` (`callbacksFor` -> `findExisting`)
  - `assets/js/phoenix_live_view/dom_patch.ts:1339` (`incomingStreams.delete(containerId)` before sibling stream/component morphs)
- **Probe File**: `.workspace/lock-issues/blind-r4-carbon-probes/assets/test/blocker_4_phx_remove_stream_reclaim_test.ts`
- **Repro Command**:
  ```bash
  npx jest --collectCoverage=false --roots .workspace/lock-issues/blind-r4-carbon-probes -- blocker_4_phx_remove_stream_reclaim_test.ts
  ```
- **Root Cause**:
  1. When a stream row `#rows-1` has `phx-remove` and is deleted (or limit-evicted) in `applyStream` Step 1 (`dom_patch.ts:1018`), `this.maybePendingRemove(child)` marks `#rows-1` with `DOM.putPrivate(node, "removing", view.id)` and returns `true`, leaving `#rows-1` in `liveContainer` to fade and skipping `indexStreamRestorable(child)`.
  2. In the same diff, a keyed descendant inside `#rows-1` — such as `<div id="editor" phx-hook="Editor">` or `<div id="child-lv" data-phx-session="..." data-phx-parent-id="root">` — moves into an **existing updated** row `#rows-2` (`morph(existingRow2, itemEl2, true)` at `dom_patch.ts:1080`).
  3. Inside `morph(existingRow2, itemEl2, true)`, `onBeforeNodeAdded` calls `findExisting(el)` -> `canReclaimFromStream(existing, targetContainer)`:
     - Because `activeStream.container === srcContainer`, `canReclaimFromStream` checks `if (!activeStream.touched.has(srcRow.id)) return false;` (`dom_patch.ts:390`).
     - Because `#rows-1` was *deleted* (not inserted/updated), `activeStream.touched.has("rows-1")` is **`false`**! (And if `#rows-2` is in a second stream container patched after `#rows-1`'s stream container, `incomingStreams.delete(srcContainer.id)` at line 1339 already deleted `srcContainer`'s ops, so `pendingOps` is `undefined` and `canReclaimFromStream` also returns `false`!)
     - Note the inconsistency with *newly inserted* stream rows: `takeStreamRestorable` (`dom_patch.ts:459`) explicitly checks `isRemovingOrFading(existing) && !isAlreadyFading(existing)`, which succeeds for new rows, whereas `canReclaimFromStream` (used by `findExisting` for updated rows and regular DOM) misses rows marked `"removing"` in the current diff!
  4. As a result, `findExisting` returns `null`:
     - A **second** `#editor` / `#child-lv` element is inserted into `#rows-2` while the original still sits inside fading `#rows-1`, producing **duplicate DOM IDs** in `document` (and firing `dom.duplicate-id` errors).
     - For hooks: a new hook mounts from scratch (losing client state), and when `#rows-1`'s `phx-remove` transition completes, `destroyed()` fires on the old hook.
     - For child LiveViews: `runPendingRemoves` marks `#rows-1` as `"fading"`, and `joinNewChildren` -> `joinChild` (`view.ts:1016`) sees `child.el !== el && DOM.isFading(child.el, this.id)` and calls **`child.destroy()`**, tearing down the live child channel and joining a brand-new child LiveView session!
- **Suggested Fix**:
  - In `canReclaimFromStream(existing, targetEl)`: when `!isAlreadyFading(existing)` (i.e., `fading` has not started yet from an *earlier* diff), if `isRemovingOrFading(srcRow)` is `true` (meaning `srcRow` was queued into `pendingRemoves` with `removing === view.id` in *this* diff!), allow reclaiming `existing` from `srcRow`! (Also handle the case where `srcContainer` already ran `applyStream` earlier in the same diff.)

---

### Blocker 5: Changing the Root Element `id` Inside a `<.portal>` Permanently Leaks the Old Teleported Wrapper, Hooks, and LiveComponent CIDs (and Actively Rescues Zombies)

- **Severity**: High (Permanent DOM element duplication/leak in portal target, leaked hooks & child views, leaked server/client LiveComponent CIDs, and zombie portal rescue across target replacements)
- **Files / Lines**:
  - `assets/js/phoenix_live_view/view.ts:1510-1554` (`syncOwnPortals`)
  - `assets/js/phoenix_live_view/dom_patch.ts:1651-1714` (`teleport`)
  - `assets/js/phoenix_live_view/dom_patch.ts:1632-1648` (`patchPortal` in `ViewClone`)
  - `assets/js/phoenix_live_view/clone_patch.ts:415-476` (`ClonePatch.patchPortal`)
- **Probe File**: `.workspace/lock-issues/blind-r4-carbon-probes/assets/test/blocker_5_portal_dynamic_root_id_test.ts`
- **Repro Command**:
  ```bash
  npx jest --collectCoverage=false --roots .workspace/lock-issues/blind-r4-carbon-probes -- blocker_5_portal_dynamic_root_id_test.ts
  ```
- **Root Cause**:
  1. A `<.portal>` template (`<template id="active-modal" data-phx-portal="#modal-root">`) requires a single root element with an `id`, which is frequently dynamic (e.g., `<div id={"modal-#{@item.id}"}>` or `<.live_component module={ItemModal} id={"modal-#{@item.id}"} />`). Indeed, `DOMPatch.patchPortal` (`dom_patch.ts:1635`) explicitly checks `target.id !== source.id` to replace the root element inside `ViewClone`'s template fragment.
  2. However, when the portal's content root changes from `id="modal-1"` to `id="modal-2"`:
     - `teleport` (and `ClonePatch.patchPortal`) looks up `document.getElementById("modal-2")`, finds nothing, mounts `<div id="modal-2">` into `#modal-root`, and adds `"modal-2"` to `portalElementIds` / `portalWrappers` *without* retiring `"modal-1"` (which shares `templateId: "active-modal"`).
     - `syncOwnPortals` (`view.ts:1525-1532`) iterates `this.portalElementIds` (`["modal-1", "modal-2"]`), reads `templateId = "active-modal"`, checks `const source = templates.get("active-modal")`, sees `<template id="active-modal">` still exists, and **keeps `"modal-1"` alive** without checking whether `source.content.firstElementChild?.id === id`!
     - Furthermore, in `ViewClone` (`dom_patch.ts:1635`), `patchPortal` overwrites `previous` (`id="modal-1"`) via `template.content.replaceChildren(target)` without detaching/discarding `previous`, so `patchClone` never records `previous`'s CIDs in `removed` either!
  3. Worse than `main`: because `"modal-1"` remains in `portalElementIds` and `portalWrappers`, `DOMPatch.rescuePortals` and `syncOwnPortals` **actively rescue the zombie `#modal-1` and re-attach it** even if `#modal-root` itself is replaced (`<div>` -> `<section>`)!
- **Suggested Fix**:
  - A `<template id="..." data-phx-portal>` owns at most one root element ID at a time. In `syncOwnPortals`, treat a portal wrapper `id` as orphaned not only when `!source`, but also when `(source as HTMLTemplateElement).content.firstElementChild?.id !== id` (taking care when `source` in `document` has `ClonePatch` / `DOMPatch` updated content).
  - In `teleport` and `ClonePatch.patchPortal`: if an existing wrapper is already registered for `template.id` with a *different* wrapper `id`, replace it in place (`previous.replaceWith(...)` after rescuing nested portals / parking surviving descendants) and discard it cleanly; and in `DOMPatch.patchPortal` (`ViewClone`), when `previous && previous.id !== source.id`, detach/discard `previous` (`this.places?.detach(previous)` / `this.onNodeDiscarded(previous)`) so its CIDs are tracked.

---

### Blocker 6: Off-DOM Sticky LiveViews (Parked Behind Lock During Superseded Navigation or in Detached Portal) Are Permanently Orphaned as Zombies Across `replaceMain`

- **Severity**: Medium-High (Sticky LiveView permanently disappears from the page across live navigation while its Phoenix channel and state continue running off-DOM forever)
- **Files / Lines**:
  - `assets/js/phoenix_live_view/live_socket.ts:972-1006` (`replaceMain`)
  - `assets/js/phoenix_live_view/view.ts:1248-1250` (`parkedStickyElements`)
  - `assets/js/phoenix_live_view/view.ts:3833-3849` (`destroyPortalElements`)
- **Probe File**: `.workspace/lock-issues/blind-r4-carbon-probes/assets/test/blocker_6_sticky_navigation_parked_test.ts`
- **Repro Command**:
  ```bash
  npx jest --collectCoverage=false --roots .workspace/lock-issues/blind-r4-carbon-probes -- blocker_6_sticky_navigation_parked_test.ts
  ```
- **Root Cause**:
  1. **6A — Superseded navigation (`A -> B -> C`) with a parked sticky LiveView**:
     In `LiveSocket.replaceMain` (`live_socket.ts:972-984`), `parkedStickies` are collected from `this.main.parkedStickyElements()` into a local `const stickies` array, and `oldMainView.destroy()` immediately clears `oldMainView.clone = null` while `stickyEl` remains detached from `document`. `stickyEl` is only re-attached inside `this.main.join(...)` once `B`'s join reply arrives (`stickies.forEach((el) => newMainEl.appendChild(el))`). If the user clicks another link (or presses Back) before `B`'s join finishes, the second `replaceMain` (`B -> C`) queries `DOM.findPhxSticky(document)` (which misses detached `stickyEl`) and `this.main.parkedStickyElements()` (which is empty on `B`), cancelling `B`'s join callback via `linkRef`. When `C` commits, `stickyEl` is never appended to `newMainEl`, leaving `liveSocket.roots[stickyId]` running forever on an off-DOM element!
  2. **6B — Sticky LiveView inside a temporarily detached portal wrapper**:
     `replaceMain` only collects `DOM.findPhxSticky(document)` and `this.main.parkedStickyElements()`, omitting `this.main.detachedPortalElements("[data-phx-sticky]")` (and any sticky views registered in `this.roots`). When `oldMainView.destroy()` runs `destroyPortalElements()`, the detached portal wrapper is dropped without either preserving the sticky element into `newMainEl` or destroying the sticky root view — leaving `liveSocket.roots[stickyId]` alive off-DOM forever.
- **Suggested Fix**:
  - In `LiveSocket.replaceMain`, collect active sticky elements directly from `Object.values(this.roots)` (e.g., every non-destroyed root `View` where `DOM.isPhxSticky(root.el)` whose `root.el` was inside `outgoingMainEl` or parked/detached from `this.main`, plus `DOM.findPhxSticky(document)`). Because `this.roots[stickyId].el` persists across `oldMainView.destroy()` and superseded `replaceMain` calls, `B -> C` will always find and preserve `root.el`!

---

## Non-Blockers & Minor Observations

1. **`ComponentPlaces.isPlaced(el)` vs detached portal wrappers (`component_places.ts:95-97`)**:
   - `isPlaced(el)` checks `this.clone ? this.clone.isAttached(el) : el.isConnected`, whereas `finish()` (`component_places.ts:107`) checks `!el.parentElement && !el.isConnected`. If a component is taken into a temporarily detached portal wrapper (`el.parentElement !== null`, `el.isConnected === false`) and a parent morphdom call subsequently invokes `detach(el)`, `isPlaced(el)` would return `false` and detach `el` from its new detached-portal parent. Difficult to trigger in practice because `places.take` rejects `target.contains(existing)`, so an outer morphdom `keyedRemovalList` does not span into a separate detached portal morph, but checking `Boolean(el.parentElement || el.isConnected)` (or checking reachability from a detached portal root) would make the invariant airtight.
2. **Sticky `data-phx-stream` attribute retained if a stream row ID is reused outside any stream (`dom_patch.ts:1530-1534`)**:
   - `setStreamRef` uses `DOM.putSticky(el, PHX_STREAM_REF, ...)`. If an element with `id="item-1"` is deleted from a `phx-update="stream"` container and simultaneously rendered in regular non-stream DOM with the same `id="item-1"`, `morphdom` reuses the DOM node and re-applies the sticky `data-phx-stream` attribute. Harmless in regular DOM; would only matter if that element were later moved into another `phx-update="stream"` container as a non-stream child.
3. **`ClonePatch.patchField` unlinked `<option>` / `<optgroup>` nodes (`clone_patch.ts:146-167`)**:
   - `patchField` delegates `<select>` patching to `morphdom(el, target, ...)`, which inserts cloned `<option>` / `<optgroup>` nodes from `target` without linking them via `this.clone.link(copyChild, liveChild)`. Because any descendant change inside `<select>` bubbles up to the `<select>` in `collectChanges()` and re-runs `patchField` on the linked `<select>`, updates and locked `<option>` retries still work properly.
4. **Performance Audit Summary (No Blockers Found)**:
   - Verified `simulateStream` (`stream.ts`) achieves `O(N)` time for bulk appends and bulk `at: 0` prepends via `idSet` and the reversed `front` buffer.
   - Verified both `DOMPatch.applyStream` and `ClonePatch.patchStream` batch consecutive detached insertions into a single `DocumentFragment` (`insertBefore`), avoiding `O(N)` layout thrashing on large stream bursts or lock releases.
   - Verified `ViewClone` caches `portalRootsCache`, `keys`, `parkedIndex`, and `liveMagicIndex` per update/patch pass, and `DOMPatch.findScopedById` avoids full-tree fallback scans when `document.getElementById(id)` returns `null` for a connected view.
   - Verified `classifyDeadCIDs` uses its fast path whenever no clone, skipped/ignored components, or diff-only unmounted CIDs are active.
