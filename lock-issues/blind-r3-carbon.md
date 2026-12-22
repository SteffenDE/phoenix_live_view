# Independent Code Review: `sd-view-clone-links-streams` (`0f6797d5`) vs `main`

**Scope**: `git diff main...0f6797d5 -- assets/js/` (12 files in `assets/js/phoenix_live_view/`)  
**Reproduction Suite**: `/Users/steffen/oss/phoenix_live_view/.workspace/lock-issues/blind-r3-carbon-probes/repros_test.ts`  
Run with:
```sh
npx jest --collectCoverage=false --roots .workspace/lock-issues/blind-r3-carbon-probes --testRegex "repros_test\\.ts$"
```

---

## Executive Summary

**8 Release Blockers** (covered by 11 failing Jest/jsdom reproductions) and **4 Non-Blockers** were found:

1. **Blocker 1 (DOM Corruption / Cross-View Theft, regressed in `0f6797d5`)**: `ViewClone.ownsDetachedOrLive` returns `true` for every connected element outside `[data-phx-session]` (the static host page layout) and for live portals owned by a parked child LiveView, causing `ClonePatch` to rip external elements out of the host page or sibling/child portals and overwrite them.
2. **Blocker 2 (Regression vs `main` — Broken Hook & Nested LiveView Lifecycles in Streams)**: Extracting stream rows before `morphdom` and morphing surviving rows in isolated per-row `morph()` calls destroys and remounts non-LiveComponent keyed `[id]` elements (`phx-hook`, `live_render` child LiveViews, sticky LiveViews, focused inputs) when they move across surviving stream rows or between regular DOM and an updated stream row, destroying live hooks and child LiveView channels (and wiping `data-phx-static` `conn` session tokens).
3. **Blocker 3 (Premature Server CID Destruction & Client Crash)**: `DOMPatch` `notifyAddedEl` anchors `noteIgnoredContent` on newly added `<template>` elements but omits newly added `phx-update="ignore"` elements. When a dynamically added `phx-update="ignore"` widget inside a stream row replaces its `innerHTML` in `mounted()`, `classifyDeadCIDs` immediately destroys its LiveComponent CIDs on the server and prunes them from `Rendered`, crashing subsequent static-sharing (`s: -cid`) renders with `TypeError: Cannot read properties of undefined (reading 's')`.
4. **Blocker 4 (Permanently Wedged Child LiveView Lifecycle, introduced in `0f6797d5`)**: A connected-only child LiveView whose host container is locked on the parent during initial join/rejoin stores `pendingParkedJoin` before `attachTrueDocEl()`, leaving `child.el` pointing at a detached template fragment. On unlock, `flushConnectedChildren()` checks `child.el.isConnected` (always `false`), leaving the child LiveView permanently blank and stuck in `joinPending = true`.
5. **Blocker 5 (Server CID Leak & Zombie Portal Resurrection)**: `ViewClone.copyPortalsIn` deep-clones live outer portals without stripping nested `[data-phx-teleported]` wrappers inside them (and `DOMPatch.onBeforeNodeDiscarded` refuses to discard `[data-phx-teleported]`). Closing or updating nested portals while any lock is active leaves an immortal ghost copy inside the outer portal's `<template>`, leaking CIDs on the server and corrupting `inCopy` / `byId` / `findComponent` lookups.
6. **Blocker 6 (Permanently Dropped Portal DOM)**: `ClonePatch.perform()` patches `this.portals` in a single pass instead of a fixed-point loop. When an earlier sibling portal targets a container rendered by a later sibling portal and the patch runs on unlock (`this.clone = null`), the earlier portal marks itself visited on the discarded `ViewClone`, returns before `pushPortalElement`, and is permanently lost from the page.
7. **Blocker 7 (Duplicate DOM IDs & Duplicate `[data-phx-component]` Placements)**: `ClonePatch.create` retires stale tag-changed elements leaving a locked ancestor only via `if (node.id)` + `!DOM.isLocked(stale)`. LiveComponents without a DOM `id` (matched by `data-phx-id`) leave duplicate `[data-phx-component="<cid>"]` roots on the page (breaking `DOM.findComponent` / `withinTargets`), and locked elements inside a locked ancestor moving to an unlocked parent while changing tags expose duplicate `id` attributes in `document`.
8. **Blocker 8 (Lost Updates on Parked `data-phx-sticky` LiveViews)**: When a `data-phx-sticky` root LiveView is parked off-DOM behind a lock, updates buffer in `stickyView.clone` (`needsPatch = true`). Reconnecting it via a subsequent parent diff or `replaceMain` live navigation only runs `flushConnectedChildren()` (which skips sticky root views), leaving the sticky LiveView stuck showing stale DOM.

---

## Release Blockers

### Blocker 1: `ViewClone.ownsDetachedOrLive` steals connected DOM elements from the host layout and from parked child LiveViews' live portals

- **Location**: `assets/js/phoenix_live_view/view_clone.ts:306-310`, `323`, `359`, `448` (with `assets/js/phoenix_live_view/dom.ts:575-579`)
- **Reproductions**: `Blocker 1a` and `Blocker 1b` in `repros_test.ts`

#### Code Trace
In `0f6797d5`, `ViewClone.findExisting` replaced `(existing.isConnected && !this.view.ownsElement(existing))` with `!this.ownsDetachedOrLive(existing)`:

```ts
// assets/js/phoenix_live_view/view_clone.ts:306-310
private ownsDetachedOrLive(el: Element): boolean {
  // A detached parked wrapper has no enclosing view (`closestViewEl` is
  // null). Still skip internals of nested LiveViews, which have their own.
  return this.view.ownsElement(el) || !DOM.closestViewEl(el);
}
```

`DOM.closestViewEl(el)` (`dom.ts:561-583`) returns `null` in two common **connected** cases where `this.view` does **not** own `el`:
1. **Any element in the static host HTML document outside `[data-phx-session]`** (e.g. `<header>`, `<nav>`, `<footer>`, modals, or layout chrome in `root.html.heex` when the LiveView is mounted on a `<div data-phx-main>` rather than `<body>`).
2. **Any element inside a live teleported portal (`[data-phx-teleported="child-lv"]`) owned by a child LiveView whose host element `#child-lv` is currently parked off-DOM**, because `0f6797d5` also changed `DOM.closestViewEl` to return `document.getElementById(refId)`, which returns `null` while `#child-lv` is parked.

When any lock is active in `this.view` and `ClonePatch.place` calls `this.clone.adopt(node)` -> `findExisting(node)` -> `document.getElementById(el.id)`:
- `this.view.ownsElement(existing)` is `false`,
- `!DOM.closestViewEl(existing)` is `true`, so `ownsDetachedOrLive(existing)` returns `true`.
- `ClonePatch` yanks the external element out of `<header>` (or out of the child LiveView's live portal), mutates its attributes/children to match `node`, and inserts it into `this.view`.

#### Suggested Fix
Require `this.view.ownsElement(el)` whenever `el.isConnected` is `true`, and exclude `[data-phx-teleported]` subtrees owned by other views when detached:
```ts
private ownsDetachedOrLive(el: Element): boolean {
  if (el.isConnected) return this.view.ownsElement(el);
  return (
    this.view.ownsElement(el) ||
    (!DOM.closestViewEl(el) && !el.closest(`[${PHX_TELEPORTED_REF}]`))
  );
}
```

---

### Blocker 2: Regression vs `main` — Keyed non-component elements (`phx-hook`, nested `live_render` LiveViews, sticky views, stateful inputs) are destroyed when moving across surviving stream rows or between regular DOM and an updated stream row

- **Location**: `assets/js/phoenix_live_view/dom_patch.ts:292-344`, `440`, `868-951`, `1016`, `1084`
- **Reproductions**: `Blocker 2a` (hook destroyed & remounted) and `Blocker 2b` (nested LiveView destroyed & `data-phx-static` lost) in `repros_test.ts`

#### Code Trace
On `main`, stream items remained inside `html` during a single `morphdom(targetContainer, html)` pass. `morphdom`'s initial `indexTree` populated `fromNodesLookup[key]` across the entire container (including children of `[phx-update="stream"]`), so a keyed `[id]` element moving:
- between two surviving stream rows updated via `stream_insert` (e.g. a shared inline editor hook, media player, or `live_render` inspector moving from `#row-1` to `#row-2`),
- from a surviving stream row into a newly inserted stream row in the same container, or
- from regular DOM into an existing stream row updated via `stream_insert`

was matched via `fromNodesLookup`, preserving the exact DOM element, `ViewHook` instance (`updated` rather than `destroyed` + `mounted`), input focus/selection, and child `View` channel.

On `0f6797d5`:
1. `extractStreams(source, this.streams)` strips all incoming stream row elements out of `source` before `morph(targetContainer, source)` runs (`dom_patch.ts:1016, 1084`). Any `[id]` element moving from regular DOM into an *existing* updated stream row is missing from `source` during `morph(targetContainer, source)` and is immediately discarded (`destroyHook` / `destroyViewByEl`) before `applyStream` runs.
2. In `applyStream` (`dom_patch.ts:875-895`), surviving rows are morphed via isolated `morph(existing, itemEl, true)` calls where `findExisting` (`dom_patch.ts:440`) only queries `this.places?.take(...)` (`[data-phx-component]`). Non-component `[id]` elements moving from `#row-1` to `#row-2` are created as duplicates in `#row-2` (`i = 1` runs before `i = 0`) and then the original in `#row-1` is discarded — calling `destroyHook` / `liveSocket.destroyViewByEl(originalChildLv)`.
3. For a nested `live_render` LiveView, `Static.connected_nested_render` (`lib/phoenix_live_view/static.ex:282`) always emits `data-phx-static=""` on connected diffs (relying on `DOMPatch` preserving `fromEl`'s `PHX_STATIC` attribute in `onBeforeElUpdated`). Destroying the original child element and mounting the newly inserted element not only kills and restarts the child LiveView process on the server, it permanently loses the child's `data-phx-static` token.
4. Even when moving from a surviving row `#row-1` into a *newly inserted* row `#row-2` in the same container, `takeStreamRestorable` (`dom_patch.ts:325`) rejects `existing` when `#row-2` is after `#row-1` because `(!containerEl.contains(existing) || isRemovingOrFading(existing))` is `false` while `#row-1` has not been morphed yet, and when `#row-2` is prepended (`at: 0`), `#row-1` (`i = 1`) morphs first and immediately destroys `#inline-editor` / `#inspector-lv`.

#### Suggested Fix
Stage/detach keyed `[id]` / `[data-phx-id]` elements (or extend `streamRestorables` / a keyed-element pool analogous to `ComponentPlaces`) across `morph(targetContainer, source)` and per-row `applyStream` `morph()` calls within the same update, and allow `takeStreamRestorable` / `findExisting` to claim a keyed element from another row in `containerEl` (not `!targetEl.contains(existing)` blocked by `containerEl.contains(existing)`) when that other row's incoming `items.get(otherId)` no longer contains that ID (or detach unclaimed keyed elements before final discard).

---

### Blocker 3: Dynamically added `phx-update="ignore"` elements in stream rows omit `noteIgnoredContent`, prematurely destroying server CIDs and crashing static-sharing renders

- **Location**: `assets/js/phoenix_live_view/dom_patch.ts:365-367` (compare `675-678` and `733-735`), `assets/js/phoenix_live_view/view.ts:1189`, `3480-3510`, `assets/js/phoenix_live_view/rendered.js:177`
- **Reproduction**: `Blocker 3` in `repros_test.ts`

#### Code Trace
On this branch, `view.update` passes `diffCIDs` into `withRemovalBatch(..., diffCIDs)` (`view.ts:1100, 1189`), so at the end of every update `classifyDeadCIDs` checks every CID present in `diff` and destroys any CID that lacks a DOM placement, a `Rendered` tree path, or an `ignoredCIDs` anchor on an ignored/template element.

In `DOMPatch`:
- `onBeforeElUpdated` (`dom_patch.ts:675-678`) calls `this.view.noteIgnoredContent(fromEl, toEl, isJoinPatch)` when an existing `phx-update="ignore"` element is updated.
- `notifyAddedEl` (`dom_patch.ts:365-367`) calls `this.view.noteIgnoredContent(el, el, isJoinPatch)` **only** for `el instanceof HTMLTemplateElement`, **omitting `DOM.isIgnored(el, phxUpdate)`**:
  ```ts
  } else if (!isFromClone && el instanceof HTMLTemplateElement) {
    this.view.noteIgnoredContent(el, el, isJoinPatch);
  }
  ```

When a stream row dynamically mounts a `phx-update="ignore"` element containing a LiveComponent (`CID 1`) and a `phx-hook` whose `mounted()` callback replaces `this.el.innerHTML` (standard third-party JS widget initialization, which runs synchronously inside `patch.perform()` via `trackAfterAdded` before `withRemovalBatch` exits):
1. `Rendered.comprehensionToBuffer` clears the stream's `KEYED` entries (`rendered[KEYED] = { kc: 0 }`), so `CID 1` is not reachable by `walkRenderedCIDs` from the view root.
2. `Widget.mounted()` replaces `#w1.innerHTML`, so `CID 1` has no `[data-phx-component="1"]` node in the DOM.
3. Because `notifyAddedEl` never called `noteIgnoredContent` on `#w1`, `DOM.private(#w1, "ignoredCIDs")` is `undefined` and `this.skippedComponents` is `false`.
4. `withRemovalBatch` immediately classifies `CID 1` as dead and pushes `cids_will_destroy` -> `cids_destroyed`, pruning `this.rendered.c[1]`.
5. Because `row-1` was never deleted on the server, the server still considers `CID 1` alive (or if `cids_destroyed` is still in flight / races with an already-computed diff, or before pruning if another render shares statics `s: -1` after prune): as soon as the server sends a new component sharing statics from `CID 1` (`s: -1`) or an update to `CID 1`, `Rendered.cachedFindComponent` (`rendered.js:177`) crashes with `TypeError: Cannot read properties of undefined (reading 's')`. (On `main`, `maybePushComponentsDestroyed` only ran on morphdom-discarded elements, so `CID 1` was never destroyed.)

#### Suggested Fix
In `notifyAddedEl` (`dom_patch.ts:365`), anchor ignored content on newly added `phx-update="ignore"` elements as well (both on live patches and `clone` patches so `ClonePatch.create` copies `ignoredCIDs` via `DOM.copyIgnoredCIDs`):
```ts
} else if (
  !isFromClone &&
  (el instanceof HTMLTemplateElement || DOM.isIgnored(el, phxUpdate))
) {
  this.view.noteIgnoredContent(el, el, isJoinPatch);
}
```

---

### Blocker 4: Connected-only child LiveView mounted behind a locked parent element during join/rejoin is permanently wedged after unlock

- **Location**: `assets/js/phoenix_live_view/view.ts:575-590`, `671-685`, `1390-1403`
- **Reproduction**: `Blocker 4` in `repros_test.ts`

#### Code Trace
1. During `parent.onJoinComplete` (`view.ts:575`), `DOM.findPhxChildrenInFragment(html, this.id)` parses `html` in a temporary `<template>` and calls `parent.joinChild(toEl)`. The new child `View` is constructed with `child.el = toEl` (an element inside that throwaway `<template>` fragment, so `child.el.isConnected` is `false` and will never become `true` until `child.attachTrueDocEl()` runs).
2. If the child LiveView was rendered only on connected mount (`if connected?(socket), do: live_render(...)`) inside an ancestor in `parent` (such as `<form id="f">`) that becomes locked before the join patches apply:
   - `parent.applyJoinPatch` (`view.ts:686`) applies the join HTML to `parent.clone` and runs `parent.patchFromClone(false)`, which skips locked `#f` — so `#child-lv` is not in `document` yet.
   - `child.applyJoinPatch` (`view.ts:671`) hits:
     ```ts
     if (this.parent && !document.getElementById(this.id)) {
       this.pendingParkedJoin = () =>
         this.applyJoinPatch(live_patch, html, streams, events);
       return;
     }
     ```
     This returns **before** `this.attachTrueDocEl()` (`view.ts:685`), leaving `child.el` bound to the detached fragment `toEl`.
3. When `#f` unlocks (`parent.undoRefs`), `ClonePatch` creates `<div id="child-lv">` in `document` and calls `parent.flushConnectedChildren()` (`view.ts:1390-1403`):
   ```ts
   private flushConnectedChildren() {
     this.eachChild((child) => {
       if (child.pendingParkedJoin && child.el.isConnected) {
   ```
   Because `child.el` is still `toEl`, `child.el.isConnected` is `false` even though `document.getElementById(child.id)` is now connected! `pendingParkedJoin` never runs, and `parent.joinNewChildren()` -> `joinChild()` sees `this.getChildById("child-lv")` already exists and returns early. `child` stays permanently wedged with `joinPending === true` and an empty container.

#### Suggested Fix
In `flushConnectedChildren()` (`view.ts:1392`), check `Boolean(document.getElementById(child.id))` (matching line 671's `!document.getElementById(this.id)`) rather than `child.el.isConnected` before `pendingParkedJoin` has run `attachTrueDocEl()`.

---

### Blocker 5: `ViewClone.copyPortalsIn` deep-clones nested `[data-phx-teleported]` portal wrappers into outer portal templates, leaking server CIDs and corrupting portal state

- **Location**: `assets/js/phoenix_live_view/view_clone.ts:460-484`, `assets/js/phoenix_live_view/dom_patch.ts:570`
- **Reproduction**: `Blocker 5` in `repros_test.ts`

#### Code Trace
When Portal B (`#p-inner`) teleports into a target container `#inner-slot` located inside Portal A (`#p-outer`), on the live page `#p-outer` physically contains `<div id="p-inner" data-phx-teleported="..." data-phx-teleported-src="tpl-inner">...</div>`.

When any lock activates and `new ViewClone(view)` runs `copyPortals()` (`view_clone.ts:460-484`):
1. Line 461 (`this.all("[data-phx-teleported]").forEach(el => el.remove())`) runs **before** `copyPortalsIn(this.el)` imports any live teleported wrappers.
2. In `copyPortalsIn`, for `tpl-outer`:
   ```ts
   const copy = this.el.ownerDocument.importNode(teleported, true);
   this.linkAll(copy, teleported);
   ```
   `importNode(teleportedOuter, true)` deep-clones `#p-inner` (with its `data-phx-teleported` attribute, IDs, stream containers, and `data-phx-component` descendants) inside `tpl-outer.content`, and `linkAll` links all of `#p-inner`'s live nodes to that nested ghost copy (overwriting `this.origins` if `tpl-inner` preceded `tpl-outer` in DOM order).
3. `copy.removeAttribute(PHX_TELEPORTED_REF)` only strips `PHX_TELEPORTED_REF` from `copy` itself (`#p-outer`), leaving `data-phx-teleported` on the nested ghost `#p-inner` inside `#inner-slot`.
4. Because `DOMPatch.onBeforeNodeDiscarded` (`dom_patch.ts:570`) returns `false` whenever `el.getAttribute(PHX_TELEPORTED_REF)` is truthy, subsequent patches to `tpl-outer` in `patchClone` **can never remove the ghost `#p-inner` from `tpl-outer.content`**.
5. When `tpl-inner` is closed/unmounted while a lock remains active:
   - `this.clone.all(componentSelector)` (`collectPresentCIDs`) still finds all `data-phx-component` CIDs inside the ghost `#p-inner` in `tpl-outer.content`, so `cids_will_destroy` is never sent while locked (server CID leak).
   - `clone.byId(...)` and `clone.findComponent(...)` scan `tpl-outer.content` before `tpl-inner.content`, returning the ghost subtree inside `tpl-outer.content`.

#### Suggested Fix
Clone portal subtrees in `copyPortalsIn` without importing nested `[data-phx-teleported]` elements (mirroring `cloneSubtree`, skipping any descendant where `el !== teleported && el.hasAttribute(PHX_TELEPORTED_REF)` before/during cloning and linking so `childNodes` indices stay aligned and `origins` is never overwritten).

---

### Blocker 6: `ClonePatch.patchPortal` permanently drops newly added sibling portals whose target container is rendered by a later portal

- **Location**: `assets/js/phoenix_live_view/clone_patch.ts:73-76`, `417-429`, `assets/js/phoenix_live_view/view.ts:1380-1382`
- **Reproduction**: `Blocker 6` in `repros_test.ts`

#### Code Trace
`DOMPatch.perform()` drains portals in a multi-pass fixed-point loop (`while (progressed && pass < 8)`), deferring any portal whose target selector is not yet in `document` while later portals or streams can still mount that target.

By contrast, `ClonePatch.perform()` (`clone_patch.ts:73-76`) runs a single pass:
```ts
for (const [template, onPage] of this.portals) {
  this.patchPortal(template, onPage);
  this.notifyAdded();
}
```
When two portals are rendered in template order `[tpl-inner (target="#inner-slot"), tpl-outer (target="#modal-root", containing #inner-slot)]`:
1. `patchPortal(tpl-inner)` sees `document.querySelector("#inner-slot") === null`.
2. `this.clone.all("#inner-slot").length > 0` is `true` (it exists inside `tpl-outer.content`), so `patchPortal` calls `this.clone.markVisited(tpl-inner)` and hits `if (!entry) return;` (`clone_patch.ts:423`) — returning before `this.view.pushPortalElement(...)`.
3. `patchPortal(tpl-outer)` mounts `#p-outer` (and `#inner-slot`) into `document`.
4. `ClonePatch.perform()` finishes without retrying `tpl-inner`. Because `pushPortalElement` was never called, `removeUnusedPortals()` does not know `#p-inner` exists. And if this `ClonePatch` ran as part of unlocking the last lock (`undoRefs`), `patchFromClone()` (`view.ts:1380`) sets `this.clone = null`, permanently discarding `this.clone.visited` and dropping `#p-inner` forever.

#### Suggested Fix
Drain `this.portals` in `ClonePatch.perform()` in a fixed-point loop (retrying deferred `!container` portals whenever another portal mounted/progressed in the same pass), only leaving a portal deferred in `this.clone.visited` after no further portals in the pass make progress.

---

### Blocker 7: `ClonePatch.create` leaves duplicate `[data-phx-component]` placements and duplicate DOM IDs when tag-changed elements leave a locked ancestor

- **Location**: `assets/js/phoenix_live_view/clone_patch.ts:327-363`
- **Reproductions**: `Blocker 7a` and `Blocker 7b` in `repros_test.ts`

#### Code Trace
`ClonePatch.create` (`clone_patch.ts:327-363`) retires obsolete tag-changed placements inside locked ancestors before creating the replacement element:
```ts
if (node.id) {
  const stale = document.getElementById(node.id);
  if (
    stale &&
    stale.localName !== node.localName &&
    !stale.hasAttribute(PHX_TELEPORTED_REF) &&
    this.view.ownsElement(stale) &&
    !DOM.isLocked(stale) &&
    !DOM.isFading(stale, this.view.id)
  ) { ... }
}
```
Two cases break here:
1. **LiveComponents / magic-ID elements without a DOM `id` (`Blocker 7a`)**: LiveComponents do not require a DOM `id` attribute on their root element (they carry `data-phx-component="<cid>"` and `data-phx-id="c<cid>-<viewId>"`). When such a LiveComponent moves out of a locked container `#col-a` into an unlocked container `#col-b` while switching its root tag (`<div>` -> `<span>`), `if (node.id)` is `false` (this also affects elements whose `id` was changed client-side via `clientsideIdAttribute`). The stale `<div data-phx-component="1">` remains mounted inside `#col-a` while `<span data-phx-component="1">` is mounted into `#col-b`, exposing two `[data-phx-component="1"]` elements in `document` simultaneously; `DOM.findComponent(view.id, 1)` (`withinTargets(1)`, `uploadTo(1)`) matches the dead shell in `#col-a` first.
2. **Locked element inside a locked ancestor moving to an unlocked container while changing tag (`Blocker 7b`)**: When `<div id="item-x" data-phx-ref-lock="1">` sits inside locked `#col-a` (`data-phx-ref-lock="0"`) and the server moves `#item-x` to unlocked `#col-b` as `<span id="item-x">`, `!DOM.isLocked(stale)` prevents retiring `<div id="item-x">` from `#col-a`, **yet `ClonePatch.create` still creates and inserts `<span id="item-x">` into `#col-b`**, producing two `#item-x` elements in `document` simultaneously (violating both ID uniqueness and `#item-x`'s own lock). By contrast, if `#col-a` was unlocked, `<div id="item-x" data-phx-ref-lock="1">` would have been discarded immediately because an element's own lock does not prevent parent tag replacement.

#### Suggested Fix
- Resolve `stale` using `ViewClone`'s key/magic-ID lookup (including `findLiveByMagicId` when `!node.id` or `clientsideIdAttribute` is set) rather than only `if (node.id) document.getElementById(node.id)`.
- Handle `DOM.isLocked(stale)` consistently without publishing duplicate IDs: either move the still-locked `stale` element itself to the new unlocked position until its own lock releases (matching `assets/test/locks/model.ts`, and keeping `node` marked visited so the tag replacement applies on unlock), or retire `stale` as in the unlocked-parent tag-replacement case.

---

### Blocker 8: Parked `data-phx-sticky` LiveView updated while off-DOM never flushes its `ViewClone` when reconnected by a parent diff or `replaceMain`

- **Location**: `assets/js/phoenix_live_view/view.ts:1090-1102`, `1386`, `1390-1403`, `1553`, `assets/js/phoenix_live_view/live_socket.ts:972-1010`
- **Reproduction**: `Blocker 8` in `repros_test.ts`

#### Code Trace
1. A `data-phx-sticky` LiveView has no `data-phx-parent-id`; `joinRootViews()` registers it as a root view in `liveSocket.roots[stickyId]` (`stickyView.parent === null`), **not** under `mainView.children`.
2. When `mainView` parks `#sticky-lv` behind a lock (`stickyView.el.isConnected === false`) and `stickyView` receives a diff while parked, `stickyView.update` (`view.ts:1090`) creates `stickyView.clone = new ViewClone(stickyView)`, applies the diff to `stickyView.clone` (`needsPatch = true`), and `stickyView.patchFromClone()` returns early because `!this.el.isConnected`.
3. When `#sticky-lv` is reconnected to `document` **without** `undoRefs` running on `stickyView`:
   - either because a subsequent diff on `mainView` moves `#sticky-lv` to an unlocked container while the old lock remains active (`mainView.patchFromClone()` only calls `this.flushConnectedChildren()`, which iterates `this.eachChild(...)` and misses sticky root views),
   - or because `liveSocket.replaceMain()` (`live_socket.ts:972, 1003`) rescues `mainView.parkedStickyElements()`, destroys `oldMainView`, and appends `#sticky-lv` onto `newMainEl`,
   - or because `onPortalsReattached` (`view.ts:1553`) reattaches a portal containing `#sticky-lv`,

   nothing flushes `stickyView.patchFromClone()`. `stickyView` remains connected on the page displaying stale pre-park DOM with `stickyView.clone.needsPatch === true`.

#### Suggested Fix
When flushing connected views (in `flushConnectedChildren` / `onPortalsReattached` / `replaceMain`), also flush any root view in `this.liveSocket.roots` (such as sticky views) where `rootView.el.isConnected` and `rootView.clone?.needsPatch` (or `rootView.pendingParkedJoin`) is set.

---

## Non-Blockers

### Non-Blocker 1: Hand-rolled `<template data-phx-portal>` with an unchanged LiveComponent directly as `firstElementChild` skips initial teleport and destroys the CID
- **Location**: `assets/js/phoenix_live_view/dom_patch.ts:1407`, `1435`, `assets/js/phoenix_live_view/component_places.ts:46-52`
- **Details**: Phoenix's built-in `<.portal>` component (`lib/phoenix_component.ex:3637`) always wraps its slot in `<div id={"_lv_portal_wrap_" <> @id}>`, so `<.portal>` is unaffected. However, if raw `<template id="p1" data-phx-portal="#modal"><.live_component .../></template>` is written without a wrapper element and an unchanged LiveComponent moves from inline DOM into that newly added `<template>`, `Rendered` / `ComponentPlaces.prepare` marks the LiveComponent root with `data-phx-skip`. `DOMPatch.teleport` (`if (this.skipCIDSibling(toTeleport)) return true;`) and `DOMPatch.patchPortal` then return early even though no teleported element exists yet (and before updating target placement on retargeting), leaving the detached component unclaimed in `places.finish()` so it is destroyed. Checking `if (this.skipCIDSibling(toTeleport) && existing && portalContainer?.contains(existing))` before short-circuiting avoids dropping/failing to retarget skipped portal roots.

### Non-Blocker 2: `isJoinPatch` strips stream items inside `phx-update="ignore"` while `applyStream` blocks re-inserting them
- **Location**: `assets/js/phoenix_live_view/dom_patch.ts:787-799`, `1033-1077`
- **Details**: `applyStream` explicitly checks `isInsideIgnored(liveContainer)` to preserve stream subtrees inside `phx-update="ignore"` across updates, but `if (isJoinPatch)` runs before `morph()` populates `ignoredContainers` and strips all children of `[phx-update=stream]` even when inside `[phx-update=ignore]`. `applyStream` then sees `isInsideIgnored(liveContainer) === true` and blocks re-inserting the stream items, leaving the stream container empty after initial join or rejoin. (`main` also stripped them on join before morphdom skipped the ignored ancestor, so this is not a regression vs `main`, just an internal inconsistency with the new `isInsideIgnored` stream support.)

### Non-Blocker 3: Spurious `dom.onNodeAdded` callback on reused LiveComponent roots in `DOMPatch`
- **Location**: `assets/js/phoenix_live_view/dom_patch.ts:523-544`
- **Details**: When `onBeforeNodeAdded` reuses an existing LiveComponent via `ComponentPlaces.take`, `onNodeAdded` morphs `existing`, adds `existing` to `reusedSubtrees`, and then still calls `notifyAddedEl(existing)` -> `added.push(existing)` because line 523 checks `if (el.parentNode && reusedSubtrees.has(el.parentNode))` instead of also checking `reusedSubtrees.has(el)`. Built-in hooks and `phx-mounted` are idempotent, so they do not double-fire, but user-configured `LiveSocket` `dom.onNodeAdded` callbacks fire spuriously on the moved component root (unlike `ClonePatch`, which only fires `onNodeAdded` on newly created nodes).

### Non-Blocker 4: `ClonePatch.placeChildren` only pushes top-level nodes injected into `toEl` by `dom.onBeforeElUpdated`
- **Location**: `assets/js/phoenix_live_view/clone_patch.ts:281-285`
- **Details**: If a user `dom.onBeforeElUpdated(fromEl, toEl)` callback injects a new multi-element subtree directly into `toEl`, `placeChildren` pushes only the top-level child (`!source -> this.added.push(child)`) rather than walking descendants like `morphdom`'s `handleNodeAdded`.
