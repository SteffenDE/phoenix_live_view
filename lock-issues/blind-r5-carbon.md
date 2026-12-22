# Independent Blind Review (R5 — Carbon): `sd-view-clone-links-streams` (`c53319a2`) vs `main`

- **Branch / Commit Reviewed:** `sd-view-clone-links-streams` at `c53319a2` (`git diff main...HEAD -- assets/js/`)
- **Probe Suite Directory:** `/Users/steffen/oss/phoenix_live_view/.workspace/lock-issues/blind-r5-carbon-probes/`
- **Run All Reproduction Probes:**
  ```sh
  npx jest --collectCoverage=false --roots .workspace/lock-issues/blind-r5-carbon-probes
  ```
  *(Note: Probe files are placed under `.workspace/lock-issues/blind-r5-carbon-probes/assets/test/*_test.ts` so they match `jest.config.js`'s `testRegex` `/assets/test/.*_test\.(js|ts)$` directly without extra flags. Currently **7 suites / 15 tests fail**, reproducing all 7 confirmed release-blocker groups below.)*

---

## Executive Summary

The overall architecture of `sd-view-clone-links-streams` (`ViewClone` + `ClonePatch` link-based replay, pure ID-array stream simulation in `stream.ts`, `ComponentPlaces` cross-patch reuse, and batched CID reachability in `classifyDeadCIDs`) is clean, coherent, and avoids O(N²) DOM scans on hot paths.

However, **7 confirmed release-blocker groups** (15 failing Jest reproduction tests) remain across `<select>` stream/lock patching, `ComponentPlaces` vs `phx-update="ignore"`, detached portal hook mounting and reattach ordering, locked portal reconciliation/cloning, ignored/stream CID leaks, fading `phx-remove` parent CID filtering, and cross-view `loading` lock cleanup.

---

## Confirmed Release Blockers

### Blocker 1: `ClonePatch.patchField` breaks `<select phx-update="stream">` and parked `<option>` adoption whenever any lock is active (Regression vs `main`)

- **Files:**
  - `assets/js/phoenix_live_view/clone_patch.ts` (`patch` lines 127–131, `patchField` lines 147–166)
  - `assets/js/phoenix_live_view/dom_patch.ts` (`skipFromChildren` lines 625–627)
- **Probe File & Repro Command:**
  ```sh
  npx jest --collectCoverage=false select_stream_and_locks_test.ts --roots .workspace/lock-issues/blind-r5-carbon-probes
  ```
- **Root Cause:**
  1. **`<select phx-update="stream">` broken under any active lock:** When *any* element in the view is locked, updates run through `ViewClone` + `ClonePatch`. In `ClonePatch.patch`, `FORM_FIELDS = ["input", "select", "textarea"]` routes `<select>` to `patchField`, bypassing `ClonePatch.patchChildren` -> `ClonePatch.patchStream` and instead invoking `morphdom(el, target, { ...this.callbacks, ... })`.
     In `DOMPatch.callbacksFor`, `skipFromChildren: (from) => from.getAttribute(phxUpdate) === PHX_STREAM` is **not** gated on `!isFromClone`. When `morphdom` runs on `<select phx-update="stream">` with `skipFrom = true`:
     - `morphChildren` skips walking `fromEl` children (`curFromNodeChild` becomes `undefined` on the first `toEl` child iteration), so **deleted stream `<option>`s are never queued in `keyedRemovalList` and never removed from the DOM**. Because `this.clone.visited.delete(node)` already cleared `<select>` from `visited`, unlocking `#hold` later does not clean them up either — deleted options stay permanently in the `<select>`.
     - New stream `<option>`s inserted with `at: 0` (or `at: k`) are appended via `addChild` (`parent.appendChild`) at the end of `<select>` instead of at index `0`/`k`, and repositioned options are never reordered (`if (!skipFrom) addChild(...)` is skipped).
     - Newly inserted `<option>` elements are taken directly from `target` without `this.clone.link(...)` or `PHX_STREAM_REF` sticky syncing.
  2. **Parked `<option>` / `<optgroup>` descendants inside `<select>` are never adopted on unlock:** When a keyed/hooked `<option id="opt-a">` moves from an unlocked `<optgroup>` into a locked `<optgroup id="g2">`, `onBeforeNodeDiscarded` parks `#opt-a` in `clone.parked`. When `#g2` unlocks, `patchField` runs raw `morphdom` with `isFromClone === true`, where `findExisting` returns `null` (never consulting `clone.parked` / `clone.adopt`). A fresh duplicate `<option>` is mounted while `destroyUnusedParked` destroys the original parked `<option>` and its hook.
  3. **Unvisited `<select>` re-morphed:** `else if (FORM_FIELDS.includes(node.localName))` is checked *before* `else if (!isVisited)` in `ClonePatch.patch`, re-morphing the entire `<select>` even when `<select>` itself was not visited (e.g. only a nested component child updated).
- **Observed vs Expected in Probe:**
  - `select_stream_and_locks_test.ts`:
    - Test 1 (`stream_delete("opt-1")` + `stream_insert("opt-0", at: 0)` while unrelated `#hold` is locked, then unlocked): Expected `["opt-0", "opt-2"]`; Actual `["opt-1", "opt-2", "opt-0"]`.
    - Test 2 (moving hooked `#opt-a` into locked `<optgroup id="g2">`, then unlocking): Expected original `HTMLOptionElement` and hook preserved; Actual new `HTMLOptionElement` created and original hook destroyed.
- **Suggested Fix Direction:**
  - Check `!isVisited` before `patchField` (or handle `<select>` children via `ClonePatch.patchChildren` / `patchStream` + option `.selected` / `select.selectedIndex` property sync + focused-select check, rather than delegating `<select>` child reconciliation to raw `morphdom`). At minimum, gate `skipFromChildren` on `!isFromClone` and reconcile `<select>` children through `ClonePatch.placeChildren` / `patchStream`.

---

### Blocker 2: `ComponentPlaces` indexes, steals out of `phx-update="ignore"`, and `PHX_SKIP`s stale LiveComponents from ignored containers (Regression vs `main`)

- **Files:**
  - `assets/js/phoenix_live_view/component_places.ts` (`existing` lines 25–43, `prepare` lines 45–52, `take` lines 54–68, `detach` lines 74–96)
  - `assets/js/phoenix_live_view/view.ts` (`noteIgnoredContent` lines 3563–3593)
- **Probe File & Repro Command:**
  ```sh
  npx jest --collectCoverage=false ignored_component_places_test.ts --roots .workspace/lock-issues/blind-r5-carbon-probes
  ```
- **Root Cause:**
  - When a LiveComponent `CID 1` is mounted inside a `phx-update="ignore"` container `#ign` (initially rendering `"V1"`) and a full view diff updates `CID 1` to `"V2"`, `Rendered` merges `"V2"` into `this.rendered.c[1]` and clears `newRender = false`, while `#ign`'s live DOM remains frozen at `"V1"` (because `DOMPatch` stops at `DOM.isIgnored(fromEl)`).
  - Neither `noteIgnoredContent` nor `trackIgnoredCIDs` calls `this.rendered.resetRender(1)` when `this.hasComponent(1)` is true (which it is, because the frozen `"V1"` element is in `#ign`).
  - Furthermore, `ComponentPlaces.existing()` indexes *all* `[data-phx-view][data-phx-component]` elements in `document` (and `clone`), **including frozen elements inside `[phx-update="ignore"], [data-phx-update="ignore"]`**, and `ComponentPlaces.detach()` detaches them when an ignored container is removed:
    1. **Stale DOM rendered after removing `#ign` (Regression vs `main`):** If a subsequent diff removes `#ign` (e.g. in `CID 10`) and renders `CID 1` in `CID 20` without changing `CID 1`'s assigns (`diff = { c: { 10: { 0: "" }, 20: { 0: 1 } } }`), `ComponentPlaces.prepare()` sees `!hasChanged(c1)` and `existing(1)` (the detached frozen `"V1"` node), adds `data-phx-skip`, and `ComponentPlaces.take()` places the **stale `"V1"` DOM** into `#comp-20` instead of `"V2"`. (On `main`, `CID 20` rendered fresh `"V2"`.) The same stale `"V1"` bug also occurs on a full diff removing `#ign` and placing `CID 1` outside because `resetRender(1)` was never set when `noteIgnoredContent` skipped patching `CID 1`.
    2. **DOM stolen directly out of still-mounted `phx-update="ignore"` (Regression vs `main`):** If `#ign` remains mounted on the page while the server stops rendering `CID 1` inside `#ign` and renders `CID 1` in `CID 20` (or in a stream row or portal), `ComponentPlaces.take()` **physically rips the `.widget` element out of the live `phx-update="ignore"` container** (mutating ignored DOM!) and inserts its stale `"V1"` DOM into `#comp-20`.
- **Observed vs Expected in Probe:**
  - `ignored_component_places_test.ts`:
    - Test 1 (`#ign` removed from `CID 10`, `CID 1` rendered in `CID 20`): Expected `"V2"`; Actual `"V1"`.
    - Test 2 (`#ign` stays mounted in `CID 10`, `CID 1` rendered in `CID 20`): Expected `#ign .widget` untouched (`"V1"`) and `#comp-20 .widget` showing `"V2"`; Actual `#ign .widget` is `null` (stolen out of `#ign`) and `#comp-20 .widget` shows stale `"V1"`.
- **Suggested Fix Direction:**
  - Exclude elements inside `[${phxUpdate}="ignore"], [data-phx-update="ignore"]` from `ComponentPlaces.existing()` and `ComponentPlaces.detach()` so ignored subtrees are never raided or reused as live component placements, and call `this.rendered?.resetRender(cid)` in `noteIgnoredContent` for CIDs skipped inside ignored subtrees so they render in full (no `data-phx-skip`) when subsequently rendered outside ignore.

---

### Blocker 3: Updating a temporarily detached portal crashes `Phoenix.InfiniteScroll` (`TypeError`) and mounts hooks off-DOM; `onPortalReattached` flushes removed child LiveViews before patching

- **Files:**
  - `assets/js/phoenix_live_view/dom_patch.ts` (`teleport` lines 1808–1838)
  - `assets/js/phoenix_live_view/clone_patch.ts` (`patchPortal` lines 441, 469–475; `perform` lines 78–82)
  - `assets/js/phoenix_live_view/hooks.ts` (`findScrollContainer` lines 15–22)
- **Probe File & Repro Command:**
  ```sh
  npx jest --collectCoverage=false detached_portal_hooks_and_reattach_test.ts --roots .workspace/lock-issues/blind-r5-carbon-probes
  ```
- **Root Cause:**
  1. **Uncaught `TypeError` in `Phoenix.InfiniteScroll` & off-DOM hook `mounted()`:** When a portal's target container (`#modal`) is temporarily removed, `rescuePortals` detaches the portal wrapper (`wrapper.isConnected === false`) while keeping it in `view.portalWrappers` so subsequent diffs continue updating it (`DOMPatch.teleport` / `ClonePatch.patchPortal`).
     If a diff adds a `phx-viewport-top` / `phx-viewport-bottom` element (or user `phx-hook`) inside that detached portal wrapper, `afterAdded` immediately invokes `maybeAddNewHook(el)` -> `hook.__mounted()` while `el.isConnected === false`. In `InfiniteScroll.mounted()`, `findScrollContainer(this.el)` recurses on `el.parentElement` assuming an ancestor is `HTML` or `BODY`, hits `null` at the detached portal wrapper root, and throws `TypeError: Cannot read properties of null (reading 'nodeName')`! User hooks also receive `mounted()` while detached from `document`.
  2. **Premature `onPortalReattached` before morphing/patching:** When `#modal` returns in the *same* diff that removes a parked/pending-join child LiveView `#child-lv` from the portal:
     - In `DOMPatch.teleport` (lines 1810–1814), `portalContainer.appendChild(existing)` and `this.view.onPortalReattached(existing)` run **before** `morph(portalTarget, ...)` (line 1835).
     - In `ClonePatch.patchPortal` (lines 441 & 469–474), `this.place(content)` queues `[content, el]` in `this.returning` (because `el` is not connected yet at line 441), and then lines 471–473 run `container.appendChild(el)` and `this.view.onPortalReattached(el)` **before** line 81 `this.notifyAdded()` patches `this.returning` and line 97 discards `this.unused`.
     In both paths, `onPortalReattached` calls `flushConnectedChildren()` on the **stale, unpatched** portal DOM, executing `#child-lv`'s `pendingParkedJoin` (mounting hooks and dispatching server events) right before `#child-lv` is discarded and destroyed!
- **Observed vs Expected in Probe:**
  - `detached_portal_hooks_and_reattach_test.ts`:
    - Test 1: Throws `TypeError: Cannot read properties of null (reading 'nodeName')` at `hooks.ts:18`, and mounts `CheckConnected` with `this.el.isConnected === false`.
    - Test 2: Removed `#child-lv`'s deferred join executes (`["child-hook-mounted", "child-event-dispatched"]`) right before `#child-lv` is destroyed; Expected `[]`.
- **Suggested Fix Direction:**
  - Guard `findScrollContainer` against `!el` (`if (!el || ["HTML", "BODY"]...) return null;`) and defer `maybeAddNewHook` / `maybeMounted` on elements inside detached portal wrappers until `onPortalsReattached` runs `execNewMounted` on the reattached wrapper.
  - Run `this.view.onPortalReattached(updated)` **after** `morph(...)` in `DOMPatch.teleport` and **after** `this.notifyAdded()` + `this.unused` cleanup in `ClonePatch.perform()`.

---

### Blocker 4: Locked portal lifecycle bugs in `View.syncOwnPortals`, `ComponentPlaces.detach`, and `ViewClone.copyPortalsIn`

- **Files:**
  - `assets/js/phoenix_live_view/view.ts` (`syncOwnPortals` lines 1550–1586)
  - `assets/js/phoenix_live_view/component_places.ts` (`detach` lines 74–96)
  - `assets/js/phoenix_live_view/view_clone.ts` (`copyPortalsIn` lines 555–575)
- **Probe File & Repro Command:**
  ```sh
  npx jest --collectCoverage=false locked_portal_teardown_and_clone_test.ts --roots .workspace/lock-issues/blind-r5-carbon-probes
  ```
- **Root Cause:**
  1. **`View.syncOwnPortals` prematurely destroys a live portal whose `<template>` is behind an active lock:**
     In `syncOwnPortals` (lines 1550–1560), `this.clone.all("template[data-phx-portal]")` is iterated *last*, overwriting the live locked `<template id="p1">` in `document` (`p1OnPage`, which still points to `#old-box`) with `clone`'s `<template id="p1">`. If `#locked-box` is locked and `<template id="p1">` inside `#locked-box` is removed in Diff 1 and re-added in Diff 2 with a new root ID `"new-box"` (or moved across components in `patchClone`), the new `<template id="p1">` in `clone` is added via `onNodeAdded` rather than `onBeforeElUpdated`, so `this.clone.visited.has(source)` is `false`. `syncOwnPortals` evaluates `supersededByNewId = true` and **destroys `#old-box` (and its hooks/child views/CIDs) while `#locked-box` is still locked** and before `#new-box` can mount, leaving `#modal` empty until unlock.
  2. **`ComponentPlaces.detach` ignores `<template data-phx-portal>.content` in `patchClone`, wiping stream items:**
     Unlike `ComponentPlaces.prepare` (which uses `DOM.portalRoots`) and `ComponentPlaces.hasChanged` (which walks `<template>.content`), `ComponentPlaces.detach(el)` checks `if (el.firstElementChild)` and `DOM.all(el, this.selector)`. Because `HTMLTemplateElement.firstElementChild` is always `null`, detaching a `<template data-phx-portal>` (or an element wrapping one) in `patchClone` returns `false` without detaching components inside `template.content`. When a `componentOnly` diff moves a LiveComponent `CID 1` (containing a stream with live items) out of `CID 10`'s portal into `CID 20` while an unrelated lock is active (`CID 10` renders 0 components so `places.index` is still `null`), `CID 1` is not detached from the removed portal template and is re-rendered from `Rendered` with 0 stream items — **wiping all existing stream rows on the live page**.
  3. **`ViewClone.copyPortalsIn` lacks `getPortalEntryByTemplate` fallback when `modifyRoot` stripped `id` on a skipped multi-line portal root:**
     When a portal's root component has a newline or tab before `id=` (e.g. `<div\nid="portal-root">`), `modifyRoot(..., true)` omits `id` from the `data-phx-skip` shell, and an unlocked diff stores that ID-less shell in `fromEl.content` on the page (`dom_patch.ts:922`). `DOMPatch.teleport` was updated in `c53319a2` to fall back to `this.view.getPortalEntryByTemplate(el.id)`, **but `ViewClone.copyPortalsIn` (`view_clone.ts:558-561`) still only checks `const id = template.content.firstElementChild?.id` (`""`)**. When any lock later activates, `ViewClone` fails to copy the live teleported subtree into `clone`, silently dropping subsequent `send_update`s and stream ops inside the portal!
- **Observed vs Expected in Probe:**
  - `locked_portal_teardown_and_clone_test.ts`:
    - Test 1: `#modal #old-box` becomes `null` (and its hook is destroyed) while `#locked-box` is still locked.
    - Test 2: `#comp-20 #c1-stream` loses all stream items (`[]` instead of `["item-1", "item-2"]`).
    - Test 3: `send_update` to `CID 2` inside the portal is silently dropped (`"Initial Inner"` instead of `"Updated Inner"`).
- **Suggested Fix Direction:**
  - In `syncOwnPortals`: do not let `clone`'s `<template>` mark a live `id` as `supersededByNewId` while the live page/parked tree still holds a `<template>` with the same `templateId` whose `.content.firstElementChild?.id === id` (or mark newly added portal templates visited in `DOMPatch.patchPortal` when `this.clone` is active AND preserve live locked template entries in `templates`).
  - In `ComponentPlaces.detach`: walk `DOM.portalRoots(el)` (matching `prepare`) so components inside removed `<template data-phx-portal>.content` fragments in `clone` are detached into `this.detached`.
  - In `ViewClone.copyPortalsIn`: fall back to `template.id ? this.view.getPortalEntryByTemplate(template.id)?.wrapper : null` when `id` is missing (and consider fixing `modifyRoot` to accept any ASCII whitespace `/[\s]/` before `id=`).

---

### Blocker 5: Permanent LiveComponent CID leaks in `phx-update="ignore"` (`noteIgnoredContent` `[data-phx-skip]` false positive & `ignoredStreamCIDs` updates/resets/limits)

- **Files:**
  - `assets/js/phoenix_live_view/view.ts` (`noteIgnoredContent` lines 3574–3593, `addIgnoredStreamRow` / `removeIgnoredStreamRow` lines 3595–3645, `walkRenderedCIDs` lines 3512–3552)
  - `assets/js/phoenix_live_view/dom_patch.ts` (`applyStream` ignored branch lines 1004–1025)
- **Probe File & Repro Command:**
  ```sh
  npx jest --collectCoverage=false ignored_cid_lifecycle_test.ts --roots .workspace/lock-issues/blind-r5-carbon-probes
  ```
- **Root Cause:**
  1. **Any unchanged function component (`r: 1`) inside `phx-update="ignore"` permanently leaks removed sibling LiveComponents:**
     In `noteIgnoredContent` (lines 3574–3586), when `cids.size === 0`, `if (root.firstElementChild && root.querySelector("[data-phx-skip]"))` preserves the previous `ignoredCIDs` array verbatim. Whenever an ignored container contains *any* unchanged HEEx function component (such as `<.icon name="hero-sparkles" />`, which has `r: 1` and renders `<i data-phx-id="..." data-phx-skip></i>`) alongside a conditional `<.live_component :if={@show} ... />` (`CID 1`), setting `@show = false` causes `root.querySelector("[data-phx-skip]")` to match `<.icon />`! `ignoredCIDs = [1]` is never cleared, and because `walkRenderedCIDs(roots, true)` unconditionally marks every CID in `roots` (`ignored`) as `reached` whenever `components[cid]` exists in `this.rendered.c`, `cids_will_destroy` is **never** sent for `CID 1`.
  2. **`ignoredStreamCIDs` leaks CIDs on row update-without-CID, `reset: true`, and `limit` eviction:**
     When a stream container sits inside a `phx-update="ignore"` ancestor, `DOMPatch` anchors blocked stream row CIDs in `ignoredStreamCIDs` (`byRow: Map<string, number[]>`):
     - **Row updated without CID:** If `"row-1"` previously rendered `CID 1` and is updated via `stream_insert` to plain HTML (`cids.size === 0`), `addIgnoredStreamRow` hits `if (!cids.size) return;` instead of deleting `"row-1"` from `byRow` and scheduling its previous CIDs for `pendingRemovalCIDs`.
     - **Stream `reset: true`:** `applyStream` only iterates `op.deleteIds` (`[]` on reset) and ignores `op.reset`, never removing prior rows belonging to `op.ref` (or all rows for `op.ref === ""`) from `byRow`.
     - **Stream `limit`:** `applyStream` never tracks row order/refs or runs `simulateStream` for the ignored stream, so rows evicted on the server by positive or negative `limit` remain in `byRow` forever, leaking their LiveComponents on the server and client.
- **Observed vs Expected in Probe:**
  - `ignored_cid_lifecycle_test.ts`: All 3 tests show `willDestroyCalls === []` after the server drops/resets/evicts the LiveComponents (Expected `cids_will_destroy` sent for the dropped/reset/evicted CIDs).
- **Suggested Fix Direction:**
  - For non-stream `ignoredCIDs`: `this.rendered` *already* retains the full non-stream component reference graph from the view root and placed components (including components hidden inside skipped function components `r: 1`)! Only **retained stream rows** clear their entries from `this.rendered` (`KEYED = { kc: 0 }`). Separating stream-row anchors (or running `simulateStream` per ignored stream container to maintain the exact active row set `[rowId, ref]` and deleting/queuing `prev` CIDs when `cids.size === 0`, on `reset`, and on `limit` eviction) avoids anchoring non-stream root references that override `Rendered` reachability when `[data-phx-skip]` siblings exist.

---

### Blocker 6: `DOM.findExistingParentCIDs` scans actively fading `phx-remove` subtrees, dropping `send_update` patches to live sibling LiveComponents

- **Files:**
  - `assets/js/phoenix_live_view/dom.ts` (`findExistingParentCIDs` lines 250–279, `findComponent` lines 110–119)
  - `assets/js/phoenix_live_view/view.ts` (`update` line 1180)
  - `assets/js/phoenix_live_view/dom_patch.ts` (`constructor` line 118)
- **Probe File & Repro Command:**
  ```sh
  npx jest --collectCoverage=false fading_parent_cids_test.ts --roots .workspace/lock-issues/blind-r5-carbon-probes
  ```
- **Root Cause:**
  - Every other component lookup (`DOM.findComponent`, `ComponentPlaces.existing`, `ViewClone.findLiveComponent`) was updated to skip elements where `DOM.isFading(el, viewId)` is true, **except `DOM.findExistingParentCIDs`**.
  - When a container with a `phx-remove` transition begins fading out while holding parent `CID 1` wrapping child `CID 2`, and before the fade ends `CID 1` and `CID 2` are re-rendered on the live page as **siblings** (no longer nested), `DOM.findExistingParentCIDs` visits *both* the fading `[data-phx-component="1"]` and the live `[data-phx-component="1"]`. Walking the fading `CID 1` finds the stale fading `CID 2` inside it, adds `2` to `childrenCids`, and deletes `2` from `parentCids`!
  - Consequently, a `componentOnly` diff (`send_update`) targeting both `CID 1` and `CID 2` patches only `#live-c1` and completely skips `#live-c2`, leaving `#live-c2` with stale DOM.
  - *(Related)* Because `DOM.findComponent` ends with `|| first` (returning a fading element when all matches in `document` are fading), `DOM.findComponent(this.id, cid) || this.findDetachedPortalComponent(cid)` in `view.ts:1180` and `dom_patch.ts:118` will also short-circuit onto a fading element in `document` instead of patching a live non-fading component inside a detached portal wrapper.
- **Observed vs Expected in Probe:**
  - `fading_parent_cids_test.ts`: `#live-c1` updates to `"Solo Parent V2"`, while `#live-c2` remains stuck at `"Solo Child V1"` (Expected `"Solo Child V2"`).
- **Suggested Fix Direction:**
  - In `DOM.findExistingParentCIDs`, skip `parent` elements (and descendant elements) where `this.isFading(el, viewId)` is true (falling back to fading elements only if a CID has *no* non-fading placement anywhere in `roots`). And prefer non-fading `findDetachedPortalComponent(cid)` over a fading `DOM.findComponent` match.

---

### Blocker 7: Cross-view locks (`JS.push(..., loading: selector)`) permanently deadlock surviving views on `view.destroy()` and leave `ViewClone` unflushed on rejoin `dropPendingRefs()`

- **Files:**
  - `assets/js/phoenix_live_view/view.ts` (`destroy` lines 291–345, `dropPendingRefs` lines 566–580, `undoRefs` lines 2221–2253)
- **Probe File & Repro Command:**
  ```sh
  npx jest --collectCoverage=false cross_view_locks_cleanup_test.ts --roots .workspace/lock-issues/blind-r5-carbon-probes
  ```
- **Root Cause:**
  - This branch introduced cross-view `ViewClone` coordination in `undoRefs` (`viewsWithClone = views.filter((view) => view.clone)` at `view.ts:2229`) so `JS.push("ev", loading: "#badge")` in View A (e.g. `main` or a child LiveView) holds back updates to `#badge` in View B (e.g. a sticky LiveView or parent LiveView) via `viewB.clone`.
  - However, two lifecycle exits bypass `undoRefs`:
    1. **View destroy / live navigation permanent deadlock:** When View A is destroyed while a push with `loading: "#badge"` is in flight (e.g., `replaceMain` destroys `oldMainView` while `stickyView` survives across navigation, or a parent removes a child LiveView), `wrapPush` suppresses all channel callbacks once `this.isDestroyed()` is true, and `viewA.destroy()` **never releases `[data-phx-ref-src="${this.refSrc()}"]` elements**. `#badge` in the surviving `stickyView` retains `data-phx-ref-lock` permanently and can never be updated again for the rest of the session.
    2. **Rejoin `dropPendingRefs()` leaves other views' `ViewClone`s unflushed:** When View A crashes and rejoins (`onJoin` -> `dropPendingRefs()`), `dropPendingRefs()` strips `PHX_REF_LOADING`, `PHX_REF_SRC`, and `PHX_REF_LOCK` from `#badge`, **without** flushing `patchFromClone()` on other views holding a `ViewClone` (and without restoring loading classes / `PHX_DISABLED` / `PHX_READONLY` / `PHX_DISABLE_WITH_RESTORE` via `ElementRef`). Any diff `stickyView` already received while `#badge` was locked remains stranded in `stickyView.clone` (`needsPatch === false`).
- **Observed vs Expected in Probe:**
  - `cross_view_locks_cleanup_test.ts`:
    - Test 1 (`rootView` rejoins after `stickyView` received `{ 0: "1" }`): `#badge` is unlocked (`data-phx-ref-lock` removed) yet stuck showing `"0"` instead of `"1"`.
    - Test 2 (`rootView` destroyed before reply, then `stickyView` receives `{ 0: "1" }`): `#badge` still has `data-phx-ref-lock` (`true`) and stays permanently stuck at `"0"`.
- **Suggested Fix Direction:**
  - Release all `[data-phx-ref-src="${this.refSrc()}"]` elements via `ElementRef.release(Infinity)` (or `this.ref`) in both `dropPendingRefs()` and `destroy()`, and flush any connected views in `this.liveSocket.views()` whose `view.clone` was waiting on those released locks.

---

## Non-Blockers & Minor Edge-Case Observations

1. **Dynamic removal of `data-phx-update="ignore"` in `ClonePatch.patch` skips `DOM.copyIgnoredCIDs` (`assets/js/phoenix_live_view/clone_patch.ts` lines 134–144):**
   - If an element uses `data-phx-update="ignore"` (which `DOM.mergeAttrs(..., { isIgnored: true })` is allowed to remove, unlike `phx-update="ignore"`) and a diff removes `data-phx-update="ignore"`, `onBeforeElUpdated` removes the attribute from `el` and returns `false`. Line 141 `else if (DOM.isIgnored(el, ...))` then evaluates to `false` and skips `DOM.copyIgnoredCIDs(el, node)` / `patchInside(node)`. Checking `const wasIgnored = DOM.isIgnored(el, ...)` before `onBeforeElUpdated` avoids this.
2. **Attribute sync ordering in `ClonePatch.patch` during regular-list -> `phx-update="stream"` mode switch (`assets/js/phoenix_live_view/clone_patch.ts` lines 138–140):**
   - `syncAttributes(el, target)` sets `phx-update="stream"` on `el` before `this.patchChildren(node, el, target)` runs. Server-rendered children from before the mode switch still have `this.clone.inCopy(child)` and are discarded cleanly by `patchStream`, so normal mode switches work; only client-injected DOM nodes added to the regular list *after* `ViewClone` was already created (having no `inCopy` link) would survive the mode switch under locks whereas unlocked `enteredStreamContainers` discards them.
3. **Stale `isLocked` snapshot in `View.patchFromClone` (`assets/js/phoenix_live_view/view.ts` lines 1481–1513):**
   - `const isLocked = this.hasLocks()` is computed at line 1481 *before* `removeUnusedPortals` and `destroyUnusedParked`. If the last remaining `data-phx-ref-lock` in the view lived on an obsolete parked element or unused portal wrapper destroyed by lines 1495–1509, `if (!isLocked) { this.clone = null; }` sees stale `isLocked === true` and retains `this.clone` until the next update or `undoRefs` call. Re-checking `!this.hasLocks()` at line 1511 releases `this.clone` immediately.
4. **Unscoped `document` portal `<template>` query in `View.syncOwnPortals` (`assets/js/phoenix_live_view/view.ts` line 1551):**
   - `DOM.all(document, 'template[data-phx-portal]')` is not filtered by `this.ownsElement(tpl)`. Valid HTML requires unique template IDs across `document`, so this does not affect compliant apps, though filtering `document` matches by `this.ownsElement(tpl)` prevents cross-view template ID collisions.
5. **Pre-existing `modifyRoot` whitespace check before `id=` (`assets/js/phoenix_live_view/rendered/modify_root.ts` line 55):**
   - `const isId = html.slice(i - 3, i) === " id"` (unchanged from `main`) misses `\nid=` and `\tid=` on multi-line formatted root tags when `clearInnerHTML` is `true` (`data-phx-skip`). While Blocker 4C should be fixed in `ViewClone.copyPortalsIn` regardless, broadening `modifyRoot` to check ASCII whitespace before `id=` (`/\s/.test(html.charAt(i - 3)) && html.slice(i - 2, i) === "id"`) prevents stripping root IDs on skipped multi-line elements altogether.
