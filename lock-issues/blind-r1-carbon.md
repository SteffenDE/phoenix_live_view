# Independent Code Review: `sd-view-clone-links-streams` (`main...47b147d6`)

- **Reviewed range**: `git diff main...47b147d6 -- assets/js/` (with supporting Elixir/test context in `main...47b147d6`)
- **Verification probes**: `/Users/steffen/oss/phoenix_live_view/.workspace/lock-issues/blind-r1-carbon-probes/repro_test.ts` (11/11 Jest/jsdom reproductions passing via `npx jest --roots='<rootDir>/.workspace/lock-issues/blind-r1-carbon-probes' --testRegex='.*_test\.(js|ts)$' --collectCoverage=false`)

---

## Release Blockers

### B1. LiveViews mounted on `<body>` or `<html>` (`container: {:body, ...}`) crash with `TypeError` or destroy their DOM on join and full updates (`DOMPatch.parse`)

- **Severity**: Release Blocker (Regression against `main` — crash + DOM destruction)
- **Location**: `assets/js/phoenix_live_view/dom_patch.ts:942, 1125-1129`, `assets/js/phoenix_live_view/view.ts:1349-1357`
- **Reproduction**: `Probe 1a` & `Probe 1b` in `blind-r1-carbon-probes/repro_test.ts`

#### Trace & Root Cause
Phoenix LiveView explicitly supports and documents mounting a LiveView on `<body>` or `<html>` (`container: {:body, ...}` in `lib/phoenix_component.ex:1062`; `!this.isPhxView(body) && !this.isPhxView(document.firstElementChild)` in `assets/js/phoenix_live_view/live_socket.ts:886-887`).

`View.renderContainer` wraps rendered output in the container's tag name:
```ts
const tag = this.el.tagName; // "BODY" or "HTML"
return [`<${tag}>${html}</${tag}>`, streams];
```
On `main`, `DOMPatch` passed the `html` string directly to `morphdom(targetContainer, html)`, which has dedicated `fromNode.nodeName === 'HTML'` and `fromNode.nodeName === 'BODY'` branches (`node_modules/morphdom/src/morphdom.js:26-38`) using `document.createElement('html')`.

On `47b147d6`, `DOMPatch.perform` pre-parses `html` unconditionally via `<template>`:
```ts
// dom_patch.ts:942, 1125-1129
const source = typeof html === "string" ? this.parse(html) : html;
...
private parse(html: string): Element {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template.content.firstElementChild!;
}
```
Per the HTML5 fragment parsing rules for `<template>`, `<body>` and `<html>` start/end tags are invalid in `"in body"` insertion mode and are **silently stripped**:
1. **Empty or text-only body (`"<BODY>Hello</BODY>"`)**: `template.content.firstElementChild` is `null`. Passing `null` to `morphdom` immediately throws `TypeError: Cannot read properties of null (reading 'nodeType')`.
2. **Multiple sibling elements (`"<BODY><h1>Title</h1><p>Paragraph</p></BODY>"`)**: `template.content.firstElementChild` returns `<h1>Title</h1>` instead of a `<body>` element. `morphdom(document.body, h1, { childrenOnly: true })` then morphs `document.body`'s children against `<h1>`'s inner text, destroying `<h1>` and `<p>Paragraph</p>` and leaving `document.body.innerHTML === "Title"`.
3. **Top-level stream child (`"<BODY><ul id='s' phx-update='stream'>...</ul></BODY>"`)**: `source` becomes `<ul id="s">`, `extractStreams` peels the stream items out of `source`, `morphdom(document.body, ul, { childrenOnly: true })` wipes `<ul id="s">` from `<body>`, `applyStream` cannot find `#s`, and `discardUnmountedItem` prematurely destroys any LiveComponent CIDs inside the stream items.

#### Suggested Fix
Mirror `morphdom`'s `HTML` / `BODY` handling in `DOMPatch.parse(html)`: when `this.targetContainer.nodeName === "HTML"` or `"BODY"`, parse via `const docEl = document.createElement("html"); docEl.innerHTML = html;` and return `docEl` or `docEl.querySelector("body")!` respectively.

---

### B2. Uncaught exception (`"portal target with selector ... not found"`) in `ClonePatch.patchPortal` when a portal's target container is deferred behind an active lock

- **Severity**: Release Blocker (Uncaught exception aborting patch & leaving locks/DOM inconsistent)
- **Location**: `assets/js/phoenix_live_view/clone_patch.ts:374-383`
- **Reproduction**: `Probe 2` in `blind-r1-carbon-probes/repro_test.ts`

#### Trace & Root Cause
Suppose a single server render (or sequence of renders) places a portal target `<div id="preview-target"></div>` inside a locked element `#locked-panel` while rendering `<.portal id="preview-portal" target="#preview-target"><div id="preview-box">...</div></.portal>` in an unlocked region `#unlocked-toolbar` (or in a locked region that unlocks earlier than `#locked-panel`, or changes an existing portal's `target` attribute to a selector still deferred behind a lock).

1. `View.update` runs `this.patchClone(this.clone, diff)` (which succeeds because portals remain inside `<template>.content` in `ViewClone`) and immediately calls `this.patchFromClone()` (`view.ts:1049`).
2. `ClonePatch` skips `#locked-panel` (`DOM.isLocked(el) === true`), so `#preview-target` is present in `this.clone` (`ViewClone`) but **not yet in `document`**.
3. `ClonePatch` patches `#unlocked-toolbar`, encounters `<template id="preview-portal" data-phx-portal="#preview-target">`, and calls `this.patchPortal(template, onPage)`:
   ```ts
   const container = document.querySelector(selector); // null!
   ...
   const entry = this.view.getPortalEntry(content.id); // undefined (never teleported yet)!
   if (!container && !(entry && entry.target === selector)) {
     throw new Error("portal target with selector " + selector + " not found");
   }
   ```
4. `patchPortal` throws an uncaught `Error`, aborting `patchFromClone()` / `undoRefs()` mid-patch (leaving `clone.visited` partially consumed and skipping `dispatchUndoEvents`, so `lockComplete` / `loadingComplete` promises hang).

#### Suggested Fix
In `ClonePatch.patchPortal`, when `!container`:
- If `this.clone.all(selector).length > 0` (the target container exists in the server's latest copy and is simply waiting behind a lock on the page):
  - If no `entry` exists yet, defer teleporting by marking `this.clone.markVisited(template); return;` so the portal mounts cleanly onto connected DOM once the target's lock clears (or register a detached wrapper in `portalWrappers` so `syncOwnPortals` attaches it when the target unlocks).
  - If `entry` already exists (even if `entry.target !== selector` because the portal switched targets to a locked container), update `entry`'s wrapper detached and record the new `selector` via `this.view.pushPortalElement(el, selector, template.id)` so `syncOwnPortals` attaches it to the new target upon unlock.

---

### B3. Detached portal lifecycle broken for streams, LiveComponents moving out of portals, and nested/sticky LiveViews added while a portal target is temporarily absent

- **Severity**: Release Blocker (Lost stream updates, premature server `cids_destroyed`, blank/stuck `data-phx-skip` components, dead unjoined nested LiveViews)
- **Location**:
  - `assets/js/phoenix_live_view/dom_patch.ts:171-175, 1018-1039`
  - `assets/js/phoenix_live_view/component_places.ts:25-39`
  - `assets/js/phoenix_live_view/view.ts:1414-1427`
- **Reproduction**: `Probe 3a`, `Probe 3b`, and `Probe 3c` in `blind-r1-carbon-probes/repro_test.ts`

#### Trace & Root Cause
When a portal's target container is temporarily removed or replaced, `DOMPatch.rescuePortals` detaches the teleported wrapper (`!wrapper.isConnected`) while `this.portalWrappers` keeps it alive until `syncOwnPortals` reattaches it. Three lookups omit `detachedPortalWrappers()`:

1. **B3a — Streams inside detached portals lose updates and prematurely destroy server CIDs (`dom_patch.ts:171-175, 1018-1039`)**:
   When a diff updates a stream inside a detached portal wrapper (either via full patch `teleport` or `componentPatch` targeting `findDetachedPortalComponent`), `extractStreams` strips the incoming stream items out of `source` into `incomingStreams`. In the fixed-point drain loop:
   ```ts
   const findScopedById = (id: string): Element | null => {
     if (clone) return clone.byId(id);
     const byId = document.getElementById(id);
     return byId && view.ownsElement(byId) ? byId : null;
   };
   ```
   `document.getElementById(containerId)` returns `null` because the portal wrapper is detached. All 8 passes skip `applyStream`, dropping all inserts/deletes/resets. Immediately after the loop (`dom_patch.ts:1034-1039`), every unconsumed `itemEl` in `incomingStreams` is passed to `discardUnmountedItem`, sending `cids_will_destroy` + `cids_destroyed` to **destroy the server LiveComponents** for the lost stream rows. When the portal target returns, the rows are missing and their server CIDs are dead.

2. **B3b — Moving an unchanged LiveComponent out of a detached portal onto the page inserts an empty, permanently stuck `data-phx-skip` shell and destroys its hook (`component_places.ts:25-39`)**:
   `View.hasComponent` treats components inside `detachedPortalWrappers()` as present, so `component.reset` is not set. When a diff moves an unchanged LiveComponent out of a detached portal onto the main page, `Rendered.toString` emits an empty `<article id="card-1" data-phx-component="1" ... data-phx-skip></article>` shell. `ComponentPlaces.existing(cid)` only indexes `DOM.all(document, this.selector)` and ignores `this.view.detachedPortalWrappers()`, so `places.take` returns `null`. Morphdom inserts the **empty `data-phx-skip` shell** into the live DOM (losing all inner HTML, leaving `data-phx-skip` stuck on the live element so future removals fail `skipCIDSibling`), and `removeUnusedPortals` then destroys the real component's hooks and child views inside the old detached portal wrapper.

3. **B3c — Nested and sticky LiveViews added inside a detached portal never join when the portal target returns (`view.ts:1414-1427`)**:
   When a diff adds a child LiveView (`data-phx-session` + `data-phx-parent-id`) or sticky LiveView inside a detached portal wrapper, `joinNewChildren()` / `joinRootViews()` only query `document`, so the child cannot join while detached. When the portal target later returns, `syncOwnPortals` appends the wrapper to `container` and only calls `this.flushConnectedChildren()` (which iterates already-joined `this.root.children[this.id]`). `this.joinNewChildren()` (and `this.liveSocket.joinRootViews()`) is never called, leaving the connected child LiveView unjoined forever.

#### Suggested Fix
- In `DOMPatch.perform`'s `findScopedById`, fall back to searching `view.detachedPortalWrappers()` (matching `#${CSS.escape(id)}` or `wrapper.id === id`).
- In `ComponentPlaces.existing`, include `this.view.detachedPortalWrappers()` when indexing components when `!this.clone`.
- In `View.syncOwnPortals`, when `reattached` is `true`, also call `this.joinNewChildren()` (and `this.liveSocket.joinRootViews()` if `DOM.findPhxSticky(this.el)` or reattached portals contain `[data-phx-sticky]`).

---

### B4. Fading `phx-remove` ancestors fail to mark descendants as fading — causing blank/immortal `data-phx-skip` DOM elements (and CID leaks), mid-fade rip-outs, and dead nested LiveViews on re-insert

- **Severity**: Release Blocker (Blank UI, undeletable DOM nodes + server CID leak, broken `phx-remove` transitions, dead nested LiveViews)
- **Location**:
  - `assets/js/phoenix_live_view/dom_patch.ts:215-216, 1221-1241`
  - `assets/js/phoenix_live_view/component_places.ts:21-23`
  - `assets/js/phoenix_live_view/view_clone.ts:279, 302, 368`
  - `assets/js/phoenix_live_view/clone_patch.ts:285, 314`
  - `assets/js/phoenix_live_view/view.ts:846-848, 962-971`
- **Reproduction**: `Probe 4a` & `Probe 4c` in `blind-r1-carbon-probes/repro_test.ts`

#### Trace & Root Cause
`DOMPatch.runPendingRemoves` (`dom_patch.ts:1226`) marks only the `phx-remove` element itself with `DOM.putPrivate(el, "fading", view.id)`, while its comment explicitly assumes descendants are not reused:
> `"Mark rows as actively fading and reset change-tracking for components inside them: because already-fading elements are not reused, a re-insert before the fade ends must render full HTML rather than a data-phx-skip shell."`

However, every `isAlreadyFading` check (`ComponentPlaces`, `DOMPatch`, `ViewClone`, `ClonePatch`) only inspects `DOM.private(el, "fading") === this.view.id` on `el` itself — never checking whether an ancestor of `el` is fading! This breaks three flows whenever a diff arrives while a `phx-remove` transition is in progress (e.g. non-blocking `JS.hide(..., blocking: false)` or custom transition):

1. **B4a — Stuck `data-phx-skip` attribute in live DOM (permanent DOM/CID leak) + blank shell after `send_update`**:
   Suppose `<li id="items-1" phx-remove="...">` contains `<article id="card-1" data-phx-component="1">`, is deleted from `#items` (starts fading), and is re-inserted into `#items` before the fade ends:
   - If CID 1 received a `send_update` while `#items-1` was fading, `DOM.findExistingParentCIDs` found `#card-1` inside fading `#items-1` and patched it, **consuming `components[1].reset`**. On re-insert (without another CID 1 diff), `Rendered.toString` emits an **empty shell** `<article id="card-1" data-phx-component="1" data-phx-skip></article>`.
   - Even without an intervening `send_update`, `ComponentPlaces.prepare(source)` calls `this.existing(1)`, finds old `#card-1` inside fading `#items-1` because `isAlreadyFading(card1)` is `false`, and **sets `data-phx-skip=""` on the incoming `#card-1` in `source`**.
   - Next, `applyStream` -> `restoreStreamDescendants` calls `places.take(newCard1, liveContainer)`. Because old `#card-1` is still inside fading `#items-1` inside `liveContainer`, `liveContainer.contains(oldCard1)` is `true`, so `places.take` returns `null`!
   - `applyStream` inserts the new `itemEl` directly into `liveContainer` **with `data-phx-skip=""` still present on `#card-1` in the live DOM** (and completely blank if `send_update` ran).
   - Once `data-phx-skip=""` is on a live DOM element, **morphdom can never remove `#card-1` in any future diff** because `onBeforeNodeDiscarded` (`dom_patch.ts:544`) checks `if (this.skipCIDSibling(el)) return false`, permanently leaking both the DOM node and CID 1 on the server!

2. **B4b — Mid-fade rip-out across containers**:
   If `#card-1` (or any keyed descendant) is instead rendered in a *different* container while `#items-1` (or a fading `#panel`) is still fading, `places.take` / `takeStreamRestorable` / `ViewClone.findExisting` sees `isAlreadyFading(card1) === false` and yanks `#card-1` out of the fading element mid-transition.

3. **B4c — Nested LiveView inside a fading `phx-remove` element dies when re-inserted before the fade ends**:
   Suppose fading `<li id="items-1" phx-remove="...">` contains a child LiveView `<div id="child-lv" data-phx-session="..." data-phx-parent-id="root">`. When `items-1` is re-inserted before the fade completes, a new `<div id="child-lv">` is added to the DOM and `joinNewChildren()` calls `joinChild(newEl)`. Because `this.getChildById("child-lv")` still returns the outgoing `View` inside the fading `<li>`, `joinChild` does nothing. When the old `<li>` finishes fading, `DOMPatch.destroyChildViews(oldLi)` calls `liveSocket.destroyViewByEl(oldChildEl)` -> `root.destroyDescendent("child-lv")`, destroying the `View` and leaving the newly inserted `<div id="child-lv">` permanently dead and unbound.

#### Suggested Fix
- Provide a shared `DOM.isFading(el, viewId)` helper that walks `for (let cur: Element | null = el; cur; cur = cur.parentElement)` checking `DOM.private(cur, "fading") === viewId`, and use it in `ComponentPlaces`, `DOMPatch`, `ViewClone`, and `ClonePatch`.
- Skip components where `DOM.isFading(el, this.id)` in `DOM.findExistingParentCIDs` (or re-set `resetRender` after patching inside a fading ancestor) so `send_update` during a fade cannot consume `component.reset` and cause a subsequent re-insert to emit an empty `data-phx-skip` shell.
- Never leave `PHX_SKIP` on an element inserted as a new DOM node (or ensure `ComponentPlaces.prepare` cannot mark an element `PHX_SKIP` unless its existing counterpart is actually eligible to be reused).
- In `DOMPatch.runPendingRemoves`, eagerly destroy or detach child LiveViews inside `pendingRemoves` (or in `joinChild`, if `child && DOM.isFading(child.el, this.id)`, destroy the fading child view first so the re-inserted `#child-lv` joins cleanly, and guard `destroyViewByEl` by element identity `child.el === el` so the fading element's teardown cannot kill the newly joined instance!).

---

### B5. Tag change on a `phx-remove` element while locked (`ClonePatch.create`) triggers a spurious `phx-remove` transition and exposes duplicate IDs in `document`

- **Severity**: Release Blocker (Duplicate IDs in live document + spurious `phx-remove` execution; regression against unlocked patching)
- **Location**: `assets/js/phoenix_live_view/clone_patch.ts:307-321, 367-371`
- **Reproduction**: `Probe 5` in `blind-r1-carbon-probes/repro_test.ts`

#### Trace & Root Cause
When an element changes its HTML tag while keeping the same `id` (e.g. `<p id="badge" phx-remove="[]">v1</p>` -> `<article id="badge" phx-remove="[]">v2</article>`, or a stream item `<li id="row-1" phx-remove="[]">` -> `<div id="row-1" phx-remove="[]">`):
- Without locks, `morphdom` replaces `<p>` with `<article>` in place (`morphdom.js:488`) without calling `onBeforeNodeDiscarded` or running `phx-remove`.
- When any lock is active on the page (`ClonePatch`), `ClonePatch.create` attempts to retire the old element before publishing the new tag so the document never exposes duplicate IDs:
  ```ts
  // clone_patch.ts:307-321
  if (node.id) {
    const stale = document.getElementById(node.id);
    if (
      stale &&
      stale.localName !== node.localName &&
      this.view.ownsElement(stale) &&
      !DOM.isLocked(stale) &&
      DOM.private(stale, "fading") !== this.view.id
    ) {
      const origin = this.clone.inCopy(stale);
      if (!origin || !this.clone.isAttached(origin)) {
        this.clone.parkDescendants(stale);
        this.discard(stale);
      }
    }
  }
  ```
  However, `this.discard(stale)` calls `this.callbacks.onBeforeNodeDiscarded(stale)`. Because `this.view.clone.has(stale)` is `false` (tag mismatch in `ViewClone.typedKey`), `onBeforeNodeDiscarded` falls through to `this.maybePendingRemove(stale)` (`dom_patch.ts:541`), which returns `true` (`onBeforeNodeDiscarded` returns `false`)!
  `stale` (`<p id="badge">`) is **not removed** and begins a spurious `phx-remove` transition, while `ClonePatch.create` inserts `<article id="badge">` alongside it — leaving **two live elements with `id="badge"`** in `document`.

  *(Related detail in the same block)*: If `stale` contains unkeyed descendants (no `id` and no `data-phx-id`, such as an unkeyed custom element with `createHook` or plain elements) that `morphdom`'s `moveChildren` moved into the replacement tag in `ViewClone` (`this.clone.onPage(childInCopy) === childOnPage`), `parkDescendants(stale)` only detaches `[id], [data-phx-id]` descendants before `this.discard(stale)` calls `notifyDiscarded(stale)` recursively on all remaining children of `stale` — firing `onNodeDiscarded` on live nodes that `this.placeChildren(node, el)` immediately re-inserts on line 349 without `onNodeAdded`.

#### Suggested Fix
Retire `stale` directly without `onBeforeNodeDiscarded` / `maybePendingRemove` (matching `ClonePatch.patchPortal` lines 397-407 and unlocked `morphdom` tag replacement): rescue portals (`DOMPatch.rescuePortals`), park keyed surviving descendants (`this.clone.parkDescendants(stale)`), detach any remaining descendants whose `inCopy` origin is still attached in `this.clone` so `notifyDiscarded` only visits genuinely discarded nodes, remove `stale`, and call `this.notifyDiscarded(stale)`.

---

### B6. `ClonePatch.patchPortal` caches a shallow `targetOf(content, false)` before checking `!!this.view.getHook(el)`, skipping `beforeUpdate` and `updated` callbacks on hooked portal roots

- **Severity**: Release Blocker (Broken hook lifecycle — `beforeUpdate` and `updated` completely skipped or passed empty `toEl`)
- **Location**: `assets/js/phoenix_live_view/clone_patch.ts:386-393, 114, 414-431`
- **Reproduction**: `Probe 6` in `blind-r1-carbon-probes/repro_test.ts`

#### Trace & Root Cause
In `ClonePatch.patchPortal` (`clone_patch.ts:386-393`):
```ts
const target = this.targetOf(
  content,
  FORM_FIELDS.includes(content.localName),
);
target.setAttribute(PHX_TELEPORTED_REF, this.view.id);
target.setAttribute(PHX_TELEPORTED_SRC, template.id);
const previous = document.getElementById(content.id) || entry?.wrapper;
const el = this.place(content) as Element;
```
Unless `liveSocket` has a global `dom.onBeforeElUpdated` callback (`this.hasUpdateCallback === true`) or the portal root is `<input>`/`<select>`/`<textarea>`, `this.targetOf(content, false)` creates and caches a **shallow** clone (`content.cloneNode(false)`, with zero child nodes) in `this.targets`.

Two lines later, `this.place(content)` finds the live portal root `el` and calls `this.patch(content, el)`, which calls:
```ts
const target = this.targetOf(node, !!this.view.getHook(el));
```
Even when `el` has a `phx-hook` (`withChildren = true`), `targetOf` immediately returns the cached shallow clone (`if (existing) return existing as Element;`). Consequently:
1. When an initially empty hooked portal root (`<div id="p-root" phx-hook="PortalHook"></div>`) gains child nodes (`<span>Hello</span>`) without changing attributes on `#p-root` while any lock is active (or upon unlock), `View.triggerBeforeUpdateHook` checks `!fromEl.isEqualNode(toEl)`. Because `fromEl` is empty and `toEl` was shallow-cloned without children, `fromEl.isEqualNode(toEl)` is `true` — **both `beforeUpdate` and `updated` are completely skipped**!
2. Even when `#p-root` already had children (`<span>1</span>` -> `<span>2</span>`), `hook.beforeUpdate(toEl)` receives `toEl` with `toEl.innerHTML === ""` instead of the incoming children.

#### Suggested Fix
Look up `previous` before `this.targetOf` in `patchPortal` and pass `FORM_FIELDS.includes(content.localName) || !!(previous && this.view.getHook(previous))` — and/or in `targetOf(node, withChildren)`, if `withChildren && !this.withChildren.has(existing)`, upgrade/rebuild a deep target clone (preserving attributes already set on `existing`) instead of returning a shallow clone.

---

## Non-Blockers

### NB1. `ViewClone.keyOf` ignores `clientsideIdAttribute`, destroying elements whose `id` was changed via `JS.set_attribute` instead of parking them

- **Location**: `assets/js/phoenix_live_view/view_clone.ts:216-218` vs `assets/js/phoenix_live_view/dom_patch.ts:422-427`
- **Reproduction**: `Probe 7` in `blind-r1-carbon-probes/repro_test.ts`
- **Details**: When client code changes an element's `id` via `JS.set_attribute` / `liveSocket.js().setAttribute(el, "id", "custom-id")`, `JS` sets `DOM.putPrivate(el, "clientsideIdAttribute", true)` so `DOMPatch.getNodeKey` matches via `PHX_MAGIC_ID`. In `ViewClone`, `patchClone` strips the client-only `id` in the copy (so `ViewClone.keyOf(copyEl)` becomes `m1-root`), whereas on the live page `el.id` is still `"custom-id"` (so `ViewClone.keyOf(el)` returns `"custom-id"`). If `el` moves into a locked destination, `clone.has(el)` returns `false`, so `clone.park(el)` fails to park `el` and destroys its hook/state instead. Making `keyOf` respect `DOM.private(this.onPage(el) ?? el, "clientsideIdAttribute")` keeps it consistent with `DOMPatch.getNodeKey`.

### NB2. Colocated runtime hooks (`<script data-phx-runtime-hook>`) with CSP `nonce` lose their nonce when inserted via `ClonePatch`

- **Location**: `assets/js/phoenix_live_view/dom_patch.ts:1361-1382`
- **Details**: When a colocated runtime hook `<script data-phx-runtime-hook="..." nonce="...">` is deferred behind a lock and later inserted by `ClonePatch`, `ClonePatch.notifyAdded()` runs *after* `el` is connected to `window.document`. In real browsers (per HTML5 nonce-hiding steps), connecting an element clears `el.getAttribute("nonce")` to `""` and stores the nonce only on `el.nonce`. Because `source` in `patchFromClone` is `clone.el` (`Element`, not `string`), `handleRuntimeHook` skips `if (el.hasAttribute("nonce") && typeof source === "string")`, reads `nonce = el.getAttribute("nonce")` (`""`), sets `nonce=""` on the replacement `<script>`, and fails CSP `script-src 'nonce-...'` checks. Reading `el.nonce || el.getAttribute("nonce") || (this.view.clone?.inCopy(el) as Element | undefined)?.getAttribute("nonce")` preserves the nonce.

### NB3. `ViewClone.copyPortalsIn` deep-clones `data-phx-sticky` LiveViews inside portals, and `LiveSocket.replaceMain` misses sticky LiveViews parked in `oldMainView.clone.parked`

- **Location**: `assets/js/phoenix_live_view/view_clone.ts:47, 400`, `assets/js/phoenix_live_view/live_socket.ts:957`
- **Details**: `ViewClone` checks `DOM.findPhxSticky(view.el)` in its constructor and `DOM.isPhxSticky` in `cloneSubtree`, but `copyPortalsIn` only clears `DOM.findPhxChildren(copy, this.view.id)` and omits `DOM.findPhxSticky(copy)`, deep-cloning and linking internal DOM of sticky LiveViews inside portals. Additionally, if a sticky LiveView was parked in `oldMainView.clone.parked` when live navigation (`replaceMain`) runs, `DOM.findPhxSticky(document)` does not find it.

### NB4. In-place stream ref change on a skipped (`data-phx-skip`) LiveComponent in a multi-stream container does not mark `ViewClone` visited

- **Location**: `assets/js/phoenix_live_view/dom_patch.ts:832-842`
- **Details**: In a container shared by multiple streams, if an existing item switches `ref` via `stream_insert` into the second stream without first being deleted/reset from the first (`idSet.has(id)` in `simulateStream`, so `repositioned.has(id)` is `false`) while a lock is active and the item is an unchanged `data-phx-skip` LiveComponent, `applyStream` updates `PHX_STREAM_REF` on `existing` in `ViewClone`, `morph` exits early on `skipCIDSibling` before `clone.markVisited`, and `containerChanged` stays `false`, so `ClonePatch` does not sync the updated `data-phx-stream` attribute to the live DOM. Checking `if (existing.getAttribute(PHX_STREAM_REF) !== ref) containerChanged = true;` before `this.setStreamRef(existing, ref)` fixes this.
