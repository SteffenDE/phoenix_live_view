# Independent Code Review: `sd-view-clone-links-streams` (`main...196b6d25`)

- **Reviewed range**: `git diff main...196b6d25 -- assets/js/` (HEAD `196b6d25`)
- **Verification probes**: `/Users/steffen/oss/phoenix_live_view/.workspace/lock-issues/blind-r2-carbon-probes/repro_test.ts` (9 targeted Jest/jsdom tests; all 9 fail against `196b6d25`, reproducing every blocker below)

---

## Blockers

### Blocker 1: `ComponentPlaces.hasChanged` ignores `<template data-phx-portal>` (and `<template>`) contents, dropping nested component updates and prematurely destroying streamed server CIDs

- **Files**: `assets/js/phoenix_live_view/component_places.ts:45-52, 122-126` (interacts with `assets/js/phoenix_live_view/dom_patch.ts:618, 1024, 1126` and `assets/js/phoenix_live_view/rendered.js:422-429`)
- **Category**: Regression against `main` / permanent lost DOM updates / premature server `cids_destroyed` & subsequent render crash
- **Reproductions**: `Blocker 1A` and `Blocker 1B` in `repro_test.ts`

#### Root Cause & Trace
1. Suppose an outer LiveComponent (`CID 1`) renders a `<.portal>` (`<template data-phx-portal="#target">`) containing an inner LiveComponent (`CID 2`), and a diff updates `CID 2` alongside any root LiveView assign (`diff = { 0: "header v2", c: { 2: { 0: "2" } } }`) — or alongside an ancestor LiveComponent `CID 0` during a `componentPatch` — while `CID 1` itself has no assign changes (`1` is not in `diff.c`).
2. `Rendered.toString` / `Rendered.componentToString` renders `CID 2` (clearing `comp2.newRender = false`), increments `output.changedCIDCount`, sees `hasChangedCID === true` on `CID 1` (`rendered.js:422`), and **intentionally omits `data-phx-skip` on `CID 1`** so its `<template data-phx-portal>` and `CID 2` will be patched.
3. In `DOMPatch.perform()` (`dom_patch.ts:1024`), `this.places.prepare(source)` walks `DOM.portalRoots(source)` and checks `this.hasChanged(el)` on `CID 1`:
   ```ts
   private hasChanged(el: Element): boolean {
     return [el, ...DOM.all(el, this.selector)].some((el) =>
       this.changedCIDs.has(this.cidOf(el)!),
     );
   }
   ```
   Because `el.querySelectorAll(this.selector)` does **not** traverse into `<template>.content`, `DOM.all(comp1El, this.selector)` returns `[]`. `hasChanged(comp1El)` returns `false`, and `prepare` sets `data-phx-skip=""` on `comp1El`.
4. `morphdom` hits `if (this.skipCIDSibling(toEl)) return false;` (`dom_patch.ts:618`), completely skipping `comp1El` and its `<template data-phx-portal>`. `teleport` / `patchPortal` is never queued:
   - **Lost update (`Blocker 1A`)**: `CID 2`'s DOM inside the portal never updates, and because `Rendered` already cleared `comp2.newRender = false`, future diffs that do not touch `CID 2` also skip it — leaving the live DOM permanently out of sync with the server. (The same bug affects plain `<template>` tags inside `CID 1` wrapping a changed `CID 2`, skipping `noteIgnoredContent` and `<template>.content` updates.)
   - **Premature server CID destruction (`Blocker 1B`)**: If `CID 2`'s skipped update newly renders a stream container `<ul id="portal-stream" phx-update="stream">` inside the portal with stream items containing a new child LiveComponent `CID 3`, `extractStreams` peels the `<li>` items out of `source` (and `Rendered` clears the stream comprehension `kc: 0`). Because `#portal-stream` was never mounted into the portal, `incomingStreams` never drains `"portal-stream"`, line 1126 calls `discardUnmountedItem(itemEl)` -> `places.discardUnmounted(itemEl)`, and `View.update` sends `cids_will_destroy: [3]` -> `cids_destroyed: [3]` to the server and prunes `Rendered[c][3]`.

#### Suggested Fix
Have `ComponentPlaces.hasChanged(el)` check all portal/template fragments inside `el` (e.g., walking `DOM.portalRoots(el)` as well as nested `HTMLTemplateElement.content` fragments recursively) before concluding no descendant CID changed.

---

### Blocker 2: Moving a LiveComponent (or keyed/hooked descendant) into a newly inserted stream row in the *same* stream container leaves an empty `data-phx-skip` shell and destroys hooks / nested LiveViews

- **Files**: `assets/js/phoenix_live_view/dom_patch.ts:282-319, 328-354, 825-835, 858-908` and `assets/js/phoenix_live_view/component_places.ts:54-67`
- **Category**: Broken stream + LiveComponent + hook + nested LiveView lifecycle / blank DOM / lost client state / duplicate IDs
- **Reproductions**: `Blocker 2A` and `Blocker 2B` in `repro_test.ts`

#### Root Cause & Trace
When `applyStream` updates an *existing* row (`dom_patch.ts:879`), `morph(existing, itemEl, true)` creates callbacks with `targetContainer = existing` (the single row), so `places.take(el, existing)` can pull a moved LiveComponent out of any *other* row in the same stream container.

However, when `applyStream` inserts a *new* row (`dom_patch.ts:904`), it calls:
```ts
restoreStreamDescendants(itemEl, liveContainer, morph);
```
passing `containerEl = liveContainer` (the **entire stream container**) to `takeStreamRestorable(current, containerEl)` (`dom_patch.ts:282`), where both `this.places?.take(el, containerEl)` (`if (target.contains(existing)) return null;`) and `findScopedById(el.id)` (`!containerEl.contains(existing)`) reject any `existing` element still inside `liveContainer`. This breaks in two common cases:

1. **Move from an earlier surviving row to a newly appended/later row (`Blocker 2A` — no `phx-remove` needed)**:
   - Stream `#items` has `#items-1` containing LiveComponent `CID 1` (e.g. a singleton inline editor `<.live_component module={Editor} id="ed" />` with a hook and `<input>`).
   - Server updates `#items-1` (without `CID 1`) and appends new row `#items-2` (with unchanged `CID 1`, rendered as an empty `<div id="editor-comp" data-phx-component="1" data-phx-skip=""></div>` shell).
   - `applyStream` iterates `ids` **backwards** (`for (let i = ids.length - 1; i >= 0; i--)` at `dom_patch.ts:858`), visiting new row `#items-2` (`i = 1`) **before** morphing `#items-1` (`i = 0`).
   - At `i = 1`, the live `CID 1` element is still inside `#items-1` inside `liveContainer`, so `liveContainer.contains(existing)` is `true` and `takeStreamRestorable` returns `null`. `#items-2` mounts into the DOM with a **completely empty `<div data-phx-component="1" data-phx-skip=""></div>` shell**.
   - At `i = 0`, `morph(items1, ...)` discards the real `CID 1` element into `places.detached`, and at the end of `View.update`, `places.finish()` + `destroyElements` **destroys all hooks and nested LiveViews** on `CID 1` (losing input values and hook state, and leaving `#items-2` blank).
2. **Move from a deleted `phx-remove` row to a new row at *any* index in the same stream (`Blocker 2B`)**:
   - Step 1 of `applyStream` (`dom_patch.ts:828`) calls `this.maybePendingRemove(items1)`, which returns `true` and keeps `#items-1` (with `CID 1` still inside it) attached to `liveContainer` without detaching `CID 1` or indexing `streamRestorables`.
   - Step 2 processes `#items-2` (even at `at: 0`), sees `liveContainer.contains(existing) === true`, rejects `CID 1`, mounts an empty `data-phx-skip` shell (creating duplicate DOM IDs during the fade), and destroys `CID 1`'s hooks and nested LiveViews when `#items-1`'s transition completes.

#### Suggested Fix
In `restoreStreamDescendants`, pass `itemEl` (not `liveContainer`) as the target boundary for `this.places?.take(current, itemEl)` (since a view-owned CID has a single logical owner, an incoming placement in `itemEl` can always claim that CID from another row or `removing` row in the same stream). Also allow `takeStreamRestorable` for non-component keyed descendants to reclaim elements from `removing` rows (`DOM.private(row, "removing") === view.id`) or rows in `touched` whose incoming `items.get(rowId)` no longer contains that ID.

---

### Blocker 3: `ViewClone.portalRootsCache` is not invalidated when an ancestor of `<template data-phx-portal>` is discarded (nor cleared in `startPatch()`), breaking adoption of elements moved out of a closed portal

- **Files**: `assets/js/phoenix_live_view/dom_patch.ts:586-588` and `assets/js/phoenix_live_view/view_clone.ts:137-143, 156, 169-175, 187-209`
- **Category**: Broken `ViewClone` / portal / hook lifecycle during locked updates
- **Reproduction**: `Blocker 3` in `repro_test.ts`

#### Root Cause & Trace
1. In `DOMPatch`'s `onBeforeNodeDiscarded` (`dom_patch.ts:586`), `clone.invalidatePortals()` is only called when `DOM.isPortalTemplate(el)` is true on the discarded node `el` itself. When morphdom discards a wrapper element containing a portal (e.g. `<div id="modal-wrap"><template id="p-ed" data-phx-portal="...">...</template></div>`), morphdom's `removeNode` calls `onBeforeNodeDiscarded` only on `#modal-wrap`, never calling `clone.invalidatePortals()`.
2. `ViewClone.startPatch()` (`view_clone.ts:169-171`) resets `this.liveMagicIndex = null` but does **not** reset `this.portalRootsCache = null`.
3. Whenever `this.portalRootsCache` was warmed earlier in the update (for example by `clone.byId(...)` in `DOMPostMorphRestorer` / stream resolution, or `clone.isAttached(...)` in an earlier sibling component patch), the discarded `<template>.content` `DocumentFragment` remains in `this.portalRootsCache`.
4. When an element (such as `<div id="editor" phx-hook="Editor">`) moves out of that closed portal into an inline slot on the page while any lock is active, `ClonePatch` calls `this.clone.adopt(node)` (`view_clone.ts:149-159`), which checks:
   ```ts
   if (origin && this.isAttached(origin)) return null;
   ```
   Because `origin.getRootNode()` is the removed portal's `DocumentFragment` still present in `this.portalRootsCache`, `isAttached(origin)` returns `true`. `adopt` fails and returns `null`, so `ClonePatch.create` creates a fresh `#editor` node instead of adopting the live one — destroying the existing `Editor` hook instance and its state when `removeUnusedPortals` tears down the old portal wrapper (and similarly allowing `clone.byId` to match stale elements inside the discarded fragment).

#### Suggested Fix
Reset `this.portalRootsCache = null` in `ViewClone.startPatch()`, and in `DOMPatch` when `clone` is active, invalidate `clone.invalidatePortals()` whenever a discarded element is a portal template **or** contains one (`DOM.isPortalTemplate(el) || (el.firstElementChild !== null && el.querySelector(\`template[\${PHX_PORTAL}]\`) !== null)`).

---

### Blocker 4: Parked off-DOM Child LiveViews (`!childView.el.isConnected`) and parked portal templates break portal survival, event routing (`DOM.closestViewEl` / `closestComponentID`), and internal lock CID liveness

- **Files**:
  - **4A**: `assets/js/phoenix_live_view/view.ts:1443-1475` (`syncOwnPortals`)
  - **4B**: `assets/js/phoenix_live_view/dom.ts:563-579` (`DOM.closestViewEl`), `assets/js/phoenix_live_view/view.ts:2299` (`closestComponentID`), `assets/js/phoenix_live_view/live_socket.ts:1525-1527` (`dispatchClickAway`)
  - **4C**: `assets/js/phoenix_live_view/view.ts:3307-3317` (`placements`), `assets/js/phoenix_live_view/view.ts:3365-3376` (`hasComponent`), `assets/js/phoenix_live_view/view.ts:1180-1189` (`hasLocks`)
- **Category**: Premature portal/hook/server-CID destruction, cross-LiveView event misrouting, and internal `dom.element-not-found` errors
- **Reproductions**: `Blocker 4A`, `Blocker 4B`, and `Blocker 4C` in `repro_test.ts`

#### Root Cause & Traces
When a parent LiveView moves a child LiveView `#child-lv` (or a LiveComponent) into a locked container, `#child-lv` is parked off-DOM (`!childView.el.isConnected`) in `parentView.clone.parked` while its teleported portal wrappers remain live in the document:

1. **4A — `syncOwnPortals` permanently destroys a parked child LiveView's rescued portal and server CIDs**:
   - If `#child-lv` is parked off-DOM and the parent view replaces/morphs the portal's target container on the page (e.g. changing `<div id="modal-host">` to `<section id="modal-host">`), `DOMPatch.rescuePortals` detaches `#child-modal` and `parentView.removeUnusedPortals(true)` calls `childView.syncOwnPortals(true)`.
   - `syncOwnPortals` (`view.ts:1444-1450`) collects templates only from `DOM.all(document, selector)`, `this.parkedElements(selector)`, and `this.detachedPortalElements(selector)` — forgetting `!this.el.isConnected ? DOM.all(this.el, selector) : []` (and `this.clone?.all(selector)`).
   - It fails to find `<template id="child-portal">` inside `childView.el`, assumes the portal source was removed, and calls `this.destroyElements([el], true)` — **destroying `#child-modal`, its hooks, any nested views, and sending `cids_will_destroy` / `cids_destroyed` to the server for LiveComponents inside the portal**.
2. **4B — `DOM.byId` fails for portals owned by a parked child LiveView or parked LiveComponent, logging internal errors and misrouting events**:
   - While `#child-lv` is parked off-DOM, `#child-modal` in `#portal-target` still has `data-phx-teleported="child-lv"` and is connected and interactive. Any event / `liveSocket.owner(el)` lookup inside `#child-modal` calls `DOM.closestViewEl(el)` -> `DOM.byId("child-lv")` (`dom.ts:573`). Because `#child-lv` is off-DOM, `document.getElementById("child-lv")` is `null`, logging an internal `dom.element-not-found` diagnostic error and returning `undefined`. Because `el.isConnected` is `true`, `liveSocket.owner` (`live_socket.ts:1090`) **falls back to `this.main!` and dispatches the child LiveView's event to the main LiveView**.
   - Similarly, in a single LiveView, when a LiveComponent containing `<template id="card-portal" data-phx-portal="...">` is parked off-DOM behind a lock while its teleported portal remains live on the page, `View.closestComponentID` (`view.ts:2299`, used for selector `phx-target` / `pushEventTo`) and `LiveSocket.dispatchClickAway` (`live_socket.ts:1527`) call `DOM.byId("card-portal")`, logging `dom.element-not-found` and dropping the component's `cid`.
3. **4C — `hasComponent`, `placements`, and `hasLocks` omit `this.el` when `!this.el.isConnected && this.clone !== null`, prematurely destroying locked CIDs on the server**:
   - When `this.el.isConnected` is `true`, `DOM.all(document, selector)` and `DOM.findComponent(this.id, cid)` search `this.el` even when `this.clone` is non-null.
   - When `childView.el` is parked off-DOM (`!this.el.isConnected`) **and** `childView` has an internal lock (`#child-locked-box` holding `CID 1`), a diff on `childView` that removes `CID 1` creates `childView.clone`. Because `placements` (`view.ts:3311-3316`) only appends `DOM.all(this.el, selector)` in the `else` branch (`!this.clone`), and `hasComponent` (`view.ts:3370`) guards `DOM.findComponent(this.id, cid, this.el)` with `!this.clone`, `classifyDeadCIDs` misses `CID 1` inside locked `#child-locked-box` on `childView.el` and **prematurely pushes `cids_will_destroy: [1]` -> `cids_destroyed: [1]`** while `CID 1` is still preserved behind `#child-locked-box` (and reappears on the page when the parent unlocks). Likewise, `hasLocks()` (`view.ts:1180`) misses locks on `this.el` while `!this.el.isConnected`.

#### Suggested Fix
- Include `(!this.el.isConnected ? this.elementsInRoots([this.el], selector) : [])` in `placements(selector)`, `syncOwnPortals` (along with `this.clone?.all(selector)` if needed), `hasComponent(cid)` (removing the `!this.clone` guard), and `hasLocks()`.
- Resolve `PHX_TELEPORTED_REF` view elements via `liveSocket` view registry (`views()` / `roots` / `children`) when `document.getElementById(viewId)` is `null`, and resolve `PHX_TELEPORTED_SRC` portal templates across `document` **and** `view.parkedElements` / `view.detachedPortalElements` / detached `view.el` without calling `DOM.byId` when off-DOM.

---

### Blocker 5: `ViewClone.findExisting` steals DOM elements with matching `id` from inside a parked nested LiveView

- **Files**: `assets/js/phoenix_live_view/view_clone.ts:344-358, 431-438`
- **Category**: Cross-LiveView DOM corruption during locked updates
- **Reproduction**: `Blocker 5` in `repro_test.ts`

#### Root Cause & Trace
1. When a parent LiveView parks an element `#wrap-box` containing a nested LiveView `#child-lv` behind a lock, `#wrap-box` and `#child-lv` are detached (`isConnected === false`).
2. `ViewClone.findParkedDescendant` (`view_clone.ts:348`) indexes all `[id], [data-phx-id]` descendants of `this.parked.values()`, descending into `#child-lv`'s internal DOM (e.g., `<div id="badge">Child Badge</div>`).
3. When the parent LiveView later renders its own `<div id="badge">Parent Badge</div>`, `ClonePatch` calls `clone.adopt` -> `findExisting` (`view_clone.ts:435`), which checks:
   ```ts
   (existing.isConnected && !this.view.ownsElement(existing))
   ```
   Because `existing.isConnected` is `false` while `#wrap-box` is parked, the ownership guard is bypassed. The parent `ViewClone` adopts and yanks `#badge` directly out of `#child-lv`'s DOM and mutates it with `"Parent Badge"`, leaving `#child-lv` missing its child element once unlocked.

#### Suggested Fix
Apply the same detached-aware ownership guard already used in `ViewClone.parkDescendants` (`view_clone.ts:315`): reject `existing` in `findExisting` (and skip indexing in `findParkedDescendant`) unless `this.view.ownsElement(existing) || !DOM.closestViewEl(existing)`.

---

## Non-blockers

1. **`ClonePatch.patchPortal` fires `notifyDiscarded(previous)` twice and appends instead of replacing in place when a connected portal root changes tag** (`assets/js/phoenix_live_view/clone_patch.ts:275-315, 413-433`):
   - When a connected portal wrapper switches HTML tags while keeping the same ID (e.g., `<div id="p-root">` -> `<section id="p-root">`), `this.place(content)` calls `this.create(content)`, which finds `stale = document.getElementById(content.id)` (`=== previous`), removes `stale` from the DOM, and calls `this.notifyDiscarded(stale)`. Back in `patchPortal` (lines 417-426), `previous !== el` still holds, `previous.isConnected` is now `false` (skipping `previous.replaceWith(el)` so `container.appendChild(el)` moves it to the end of `container`), and `this.notifyDiscarded(previous)` runs a second time.
2. **Rejoin (`isJoinPatch`) does not clear pre-disconnect stream items inside portals teleported outside `view.el`** (`assets/js/phoenix_live_view/dom_patch.ts:1045-1068`):
   - On rejoin, `DOM.all(this.container, "[phx-update=stream]")` only scans `this.container` (`view.el`), missing stream containers inside `this.view.allPortalWrappers()` outside `view.el` (and `nonStreamIds` at line 1048 does not scan portal templates in `source`). Because `LiveStream.new` mounts with `reset?: false`, items deleted while disconnected remain in teleported stream containers on rejoin (pre-existing limitation shared with `main`).
3. **`ClonePatch.patchStream` fragment anchor when mixing newly created trailing non-stream nodes and stream items in front of client-appended nodes** (`assets/js/phoenix_live_view/clone_patch.ts:221-229`):
   - If a stream container has a client-appended trailing element without `data-phx-stream` and a locked update inserts both a new non-stream child (`isItem = false`) and a new stream item (`isItem = true`), the backward loop opens `frag` on the non-stream child (`fragAnchor = null`) and prepends the stream item into the same `frag` without flushing when `isItem` changes, placing both after the client-appended node.
