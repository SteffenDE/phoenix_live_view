# LiveView DOM patching guarantees

Use this guide to compare patching implementations during a connected LiveView session. It covers ordinary updates, events in flight, component moves, streams and portals. Navigation to a new LiveView, reconnect recovery and the deprecated append and prepend modes are outside this review.

**Judge what the application can observe.** Compare against the same sequence of server updates and acknowledgements. Check the page and callbacks at each step, then check again after replies, transitions and component cleanup settle. A final screenshot can hide an earlier duplicate, a hook seeing stale content or a component that lost its state.

| How to classify a finding | What establishes it |
| --- | --- |
| Public guarantee | The guides or API docs below describe the behavior. A failure on `main` can still be a bug. |
| Review requirement | An agreed rule or an expectation in the lock model and regression tests. Apply it to every candidate and identify the basis for the finding. |
| Branch goal | A stronger behavior to evaluate separately, such as preserving a hook across a real gap between placements. |
| Unsupported input or incidental behavior | Explain the invalid state or missing protection. Record a compatibility or performance cost separately if it matters. |

The public references use `main` (`128963a8`). Client code and test links refer to `sd-view-clone-links` at `a078a9ad` on 2026-12-18. These expectations apply when evaluating other implementations too. See [current results](bugs.md#current-results) for known failures and [the historical results](bugs.md#historical-results) for earlier comparisons.

## What the public API promises

### Rendering and identity

- **A server update describes a change.** LiveView renders assign changes and sends diffs. A component event can send only that component's diff. This describes what goes over the wire. It gives no guarantee about how much of the page the client visits or which branches it skips. See [change tracking](guides/server/assigns-eex.md#change-tracking) and [component events](lib/phoenix_live_component.ex#L149-L152).
- **A LiveComponent has server state.** Its module and component ID identify it within one LiveView. Moving it within that LiveView preserves the instance and its assigns. This includes moves between the LiveView template and a component, as well as between two components. Its ID does not automatically become an HTML `id`. A component renders a single root tag. See [mount and update](lib/phoenix_live_component.ex#L58-L108) and [root requirements](lib/phoenix_live_component.ex#L558-L562).
- **DOM identity is separate.** Use unique DOM IDs for hooks, `phx-update` containers and their stream children. An ordinary unkeyed wrapper is valid. Two indistinguishable unkeyed siblings have no promise of retaining individual DOM objects through a reorder. A server component can retain its state even when a changed root tag requires replacing its DOM node. See [DOM patching](guides/client/bindings.md#dom-patching) and [hooks](guides/client/js-interop.md#client-hooks-via-phx-hook).
- **A nested LiveView has its own process and ID.** A portal displays its source content at a unique target elsewhere in the DOM. Inspect the rendered target in a browser. The portal template alone cannot establish what the user sees. See [nested views](lib/phoenix_component.ex#L1012-L1021), [LiveComponents and LiveViews](lib/phoenix_component.ex#L2176-L2186) and [portals](lib/phoenix_component.ex#L3572-L3622).

### Events, forms and client state

| Situation | Expected behavior |
| --- | --- |
| Repeated pushes | Keep the relevant loading state until the outstanding events resolve. An older reply cannot clear a newer push. LiveView [ignores clicks on elements awaiting acknowledgement](guides/client/form-bindings.md#L358-L360). `JS.push` with `loading:` also locks the selected elements against server updates until acknowledgement. |
| Form change | The user can keep typing while validation is pending. The input and form carry change-loading state. An earlier validation must not roll back a later in-flight edit. |
| Form submit | Make applicable inputs read-only, disable submit buttons and apply `phx-submit-loading`. Restore the form and temporary `phx-disable-with` text on completion, respecting server changes, pre-existing restrictions and newer pending events. Restore prior focus unless another input received it. |
| Native submission | When `phx-trigger-action` becomes true, LiveView disconnects and submits the form through the browser. See [submitting the form action over HTTP](guides/client/form-bindings.md#submitting-the-form-action-over-http). |
| Focused input | Preserve the current value of a surviving focused text input by default. `phx-patch-focused` opts into normal patching. Focus does not make the element immune to actual removal or replacement. |
| Unfocused input | A patch can overwrite unsynchronized text. Use `phx-change` and render the updated value, or explicitly manage the field on the client. A value surviving an unrelated patch once gives no guarantee for later patches. |
| Ignored region | With `phx-update="ignore"`, leave the element's content and ordinary attributes alone. Merge changes, additions and removals to its `data-*` attributes. Its parent can still remove the whole region. |
| Client-side changes | Patch-aware JS commands such as `JS.set_attribute` preserve their effects on surviving elements. `JS.ignore_attributes` protects selected attributes against subsequent patches. Arbitrary DOM writes have no such protection. An input's live `value` property is distinct from its HTML attribute. |

The [syncing guide](guides/client/syncing-changes.md#the-problem-in-a-nutshell) describes the client as the source of truth for current input values. Read this alongside [focused input and submit behavior](guides/client/form-bindings.md#javascript-client-specifics) and the [form documentation](lib/phoenix_component.ex#L2343-L2348), which explicitly warns that unrelated updates can clear unsynchronized values. A debounce timer by itself is not a push in flight.

See also [loading classes](guides/client/syncing-changes.md#optimistic-uis-via-loading-classes), [JS.push](lib/phoenix_live_view/js.ex#L355-L362), [DOM patching](guides/client/bindings.md#dom-patching), [JS commands](lib/phoenix_live_view/js.ex#L3-L11), [attributes and properties](lib/phoenix_live_view/js.ex#L923-L935) and [ignored attributes](lib/phoenix_live_view/js.ex#L1052-L1076).

A normal render can close a plain `<details>`. To require it to stay open, set `phx-mounted={JS.ignore_attributes("open")}`. Losing `open` on that same protected element is a bug. Likewise, a hook that writes a canvas into an ignored container should find its canvas intact after unlock. [Compare client state with and without locks](#compare-client-state-with-and-without-locks) to catch unnecessary changes during replay.

### Hooks, events and removal

- A hook mounts when its element joins the live DOM. Its synchronous `beforeUpdate(toEl)` sees the existing element and the incoming detached element. `updated()` runs after the update. `destroyed()` applies to removal, including removal with a parent. The global `onBeforeElUpdated` callback covers elements about to be patched. The hook's `beforeUpdate` is narrower and, on ignored elements, only applies to changed data attributes. See [hook lifecycle](guides/client/js-interop.md#client-hooks-via-phx-hook) and [callback distinctions](guides/client/js-interop.md#L257-L264).
- `phx-mounted` inside a LiveView waits for the connected mount. For ordinary patch removal, `phx-remove` runs on the removed parent and does not cascade to every descendant. Descendant hook cleanup still matters. See [mount and removal bindings](guides/client/bindings.md#L359-L378).
- Server-pushed events dispatch after the patch by default. `dispatch: :before` explicitly requests earlier delivery. A before-patch handler can therefore legitimately see the old DOM. See [push_event](lib/phoenix_live_view.ex#L864-L874).

### Streams

The client retains streamed items. The server frees the individual items after rendering. An omitted row in a later diff can still be present. Reconstruct the expected list from the operations in order.

| Operation | Expected result |
| --- | --- |
| Insert | Use the generated DOM ID unchanged on an immediate child of a uniquely identified `phx-update="stream"` container. Append at `-1`, prepend at `0`, or insert at the specified index. Inserting 2 then 3 at zero into `[1]` yields `[3, 2, 1]`. |
| Update | Inserting an existing item updates it in place. To reposition it, delete and reinsert it. With `update_only: true`, an absent item stays absent. |
| Delete or reset | Delete the intended row with normal removal behavior. A reset replaces the stream's membership. An empty reset clears all stream items. |
| Limit | A positive limit prunes from the end, a negative limit from the beginning. Pass the limit on each insert that needs it. The initial disconnected render is exempt. |
| Non-stream children | A uniquely identified empty-state row can be added and updated. Once added, omitting it or resetting the stream does not remove it. Stream items precede non-stream children after patching. |

See [stream operations and limits](lib/phoenix_live_view.ex#L1847-L1935), [required markup](lib/phoenix_live_view.ex#L1936-L1952), [non-stream children](lib/phoenix_live_view.ex#L2004-L2028), [stream_insert](lib/phoenix_live_view.ex#L2110-L2170) and [stream_delete](lib/phoenix_live_view.ex#L2187-L2194).

## Review requirements across branches

The following rules resolve interactions the public docs do not fully specify. They describe observable results. A candidate may use copies, deferred diffs, re-rendering or another strategy.

### Decide whether the server state is valid first

Check **each completed server update**. Include unchanged parents, stream rows retained from earlier updates and the LiveView's own template. Ignore the order in which the client happens to patch siblings within one update.

- Within a LiveView, allow at most one placement of a given LiveComponent module and ID. Check DOM ID uniqueness separately. Giving two rows different DOM IDs cannot make two placements of the same LiveComponent valid.
- The server [rejects duplicate component IDs it encounters together](lib/phoenix_live_view/diff.ex#L854-L871). It may never traverse an unchanged parent in that render. A server that raised no exception can still have produced an invalid overlap.
- Two [`send_update` calls](lib/phoenix_live_view.ex#L1508-L1535) enqueue [separate messages](lib/phoenix_live_view/channel.ex#L32-L34), each [handled independently](lib/phoenix_live_view/channel.ex#L341-L351). Calling both in one callback gives no atomicity. Conversely, one diff can change several components. Record the actual messages.

| Server placement of one card | Judgment |
| --- | --- |
| A → B in one update | Valid continuous move. Both client patch orders must work, including a move between the LiveView template and a column. |
| A → B, with A still visible because of a lock | Valid. The browser may lag behind the server. Any duplicate created by patching is a client problem. |
| A → absent → B | Valid removal and subsequent insertion. Score continuity across the gap separately as described below. |
| A → both A and B → B | Unsupported. A destination-first `send_update` that creates this overlap stays invalid even if the next message deletes A's copy. |

Use the same distinction for moving a stream item between lists. A single update can transfer an item or switch it between mutually exclusive filters. Count each resulting row once, in the correct list, with its component content intact. A client-only drag reorder has no general persistence guarantee. Persist it or reconcile it in an `updated` hook. Test the order produced by server stream operations independently.

### LiveComponents inside ignored content

**Review decision (2026-12-21).** The client owns the contents of an existing `phx-update="ignore"` container. If a later diff introduces a LiveComponent exclusively inside that content, the browser may never mount it. Preserving that component's server state is outside the guarantee. A fresh CID or default assigns when it later appears in a visible slot are insufficient grounds to block a merge. This also applies when the ignored container first exists in a locked stream row in the copy.

**Rendering must still succeed.** After cleanup, exercise a later render that reuses the parent or moves the component into view. If the client pruned a CID that `Rendered` still needs and throws `Cannot continue render due to missing component`, report a correctness bug. Compare the [state-loss example](6ed1bc5e-review.md) with the [rendering crash](16ea9d1b-review.md).

Keep checking the ignored DOM itself, eventual cleanup, and continuity for ordinary moves where only a lock hides the component. Plain `<template>` elements have no such exception. We can simplify ignored-CID tracking if these checks still pass.

### Compare client state with and without locks

Run the same valid sequence twice, once with locks and once without. Where the ordinary patch leaves a subtree untouched, check that replay alone does not reset its controls, close a disclosure or trigger its hook. Examples include an unchanged function component, a wrapper around a changed LiveComponent and an up-to-date stream row. Also test an edit made after the copy was created. See the [client-state cases](assets/test/integration/view_clone_test.ts#L157-L239) and [randomized comparison](assets/test/locks/session.ts#L336-L356).

Treat a difference on an unprotected field as a compatibility finding. A render that actually updates the field may overwrite unsynchronized state. Check the stronger rules for focused fields, pending events, ignored content, JS commands and stream rows separately.

For `JS.set_attribute`, start with a span without a server ID. Assign an ID on the client, lock a different element and update the span's text. The same span should receive the new text and retain its ID. [The regression test](assets/test/integration/linked_reply_test.ts#L213-L222) checks both node identity and content.

### Leave current stream rows alone

Once a stream row's latest update is visible, an unrelated diff or acknowledgement should leave its contents alone. This applies even when the row first appeared or was reinserted while another element was locked.

A pending update to a descendant, including a LiveComponent or portal, must still reach it when its lock clears. Test a checkbox beside a locked version label. Check the box after its update becomes visible. Unlocking the label should leave the box checked. If the checkbox itself was locked during a reinsertion, the pending server value must reach it on unlock. Check the affected controls directly, including unkeyed siblings.

In [S9](bugs.md#s9-replaying-a-stream-row-clears-a-selection), check a box and let the server update the selection count without reinserting the row. The count and check should survive an unrelated patch and an empty reply. A later `stream_insert` can set or clear the check. Changing an assign alone does not send new HTML for an existing row. See the [checkbox tests](assets/test/integration/locked_elements_test.ts#L596) and [portal test](assets/test/integration/view_clone_test.ts#L133).

### Follow the lock through the move

Use stable identities and compatible markup to test continuity. A lock defers server changes to the protected content. An unlocked parent can still remove or move the element. A lock on a column and a lock on the card are independent. The [lock model](assets/test/locks/model.ts) gives the following expectations for a move without a gap.

| During a continuous move from A to B | What to check |
| --- | --- |
| A is locked, B is free | The model moves the card to B immediately. Remove the stale placement in A even though other content in A is still deferred. |
| B is locked | The card may temporarily disappear. Keep its state and present it once at the latest destination when the relevant locks clear. |
| The card itself is locked | Its location can change while its content stays protected. A column's acknowledgement cannot release a newer lock on the card. |
| A and B unlock in either order | Never expose two active copies. Once all relevant locks clear, show one up-to-date card at the last valid placement, or none if the server removed it. |

An element's lock ends when its push is acknowledged or the element has disappeared from **both** the page and the server's rendered state. In [E7](assets/test/locks/locks_test.ts#L209-L218), a locked column keeps a removed card visible. The user can still act on it. If the card gets its own lock and reappears elsewhere, keep that lock until its own acknowledgement. An unrelated update cannot expire it.

For continuous moves, check the component's assigns, the existing hook on a compatible keyed root, nested LiveViews and the contents of streams inside the card. A lock alone must not trigger destruction, a second mount or loss of streamed history. For portals, test both a lock surrounding the source and a lock on the teleported element, including confirming that stream rows inside teleported content survive unlocking an element that contains the portal's `<template>` (both for an existing portal and for a portal created behind the lock that receives multiple diffs before unlock).

A child LiveView can update itself while a parent region is locked. Also move its card into a locked destination and send updates while the card is off the page. After unlock, check that a component-only edit reached the child and that a row it deleted is gone. Keeping the same child root establishes identity alone. Test the child contents separately. See [N20](bugs.md#current-results).

### Observe replies and cleanup

- **A reply can be empty.** It still resolves its pending event and can expose deferred work. With nested locks, releasing the inner lock must not reveal changes through an outer lock. Unlocked siblings can catch up while another region remains locked.
- **Check the event handler's view of the page.** A reply containing only a default `push_event` must expose the updates its acknowledgement releases before the handler runs. Repeat with a parent using `JS.push(..., loading: "#locked")` to lock a paragraph in a child LiveView. The child's update arrives first. The parent's event must see the new paragraph. Respect other outstanding locks and explicit `dispatch: :before`. See [both cases](assets/test/integration/linked_reply_test.ts#L58-L80).
- **Inspect what hooks see.** If the page shows 0, the locked update says 1 and the unlocking reply says 2, the [reply test](assets/test/integration/locked_elements_test.ts#L159-L173) expects one visible update from 0 to 2. Internal patches on a detached copy must not run application hooks or DOM callbacks.
- **Exercise reentrancy.** A [push from `updated()`](assets/test/integration/linked_reply_test.ts#L130-L154) must keep its own lock, loading state and source ref after the earlier reply finishes. Unlock listeners should see the updated page.
- **Verify the form at the moment it is used.** A default reply event should see the restored submit button. A browser submission triggered by `phx-trigger-action` should include the selected file even if its function component was skipped. Check the native `formdata` event during submission. A later enabled input cannot prove that the file went out. Preserve restrictions required by a newer push or by the rendered form. See [the form regressions](assets/test/integration/linked_reply_test.ts#L82-L128).
- **Separate loading from locking.** The current client [locks both the changed control and its form](assets/js/phoenix_live_view/view.ts#L2303-L2311). A [submit](assets/js/phoenix_live_view/view.ts#L2513-L2526) can keep the form loading while individual controls remain locked. A validation reply can therefore update a list inside the form before the submit completes.
- **Respect the effects of earlier stream operations.** A locked list defers visible inserts, deletes, resets and limits. With `[a, b]`, append `c` with limit `-2` in one update, then delete `c` in another. Unlocking must reveal `[b]`. Applying only the final deletion would incorrectly bring back `a`. An empty-state row must not consume the limit.
- **Check transition boundaries.** A fading modal should retain its LiveComponents and rows until removal finishes. Another patch during the fade must not run `phx-remove` a second time. A fading flash before an unkeyed wrapper must not prevent a button in that wrapper from catching up. Cleanup must finish once, including for rows evicted by limits. See the [modal](assets/test/integration/linked_reply_test.ts#L156-L189) and [flash](assets/test/integration/view_clone_test.ts#L91-L108) tests.
- **Verify server cleanup.** A removed component must eventually be released, including a child that only existed in deferred work. A stale report must never destroy a component still in use, including one inside a plain `<template>` or a root dropped by the HTML parser. Apply the [ignored-content decision](#livecomponents-inside-ignored-content) to components introduced exclusively inside ignored content. Check the [initial report](lib/phoenix_live_view/channel.ex#L175-L188), [deletion response](lib/phoenix_live_view/channel.ex#L235-L244) and [server deletion check](lib/phoenix_live_view/diff.ex#L340-L368). A provisional `cids_will_destroy` alone does not establish state loss. If another render clears the deletion mark but the component remains absent, check for eventual deletion of every affected CID, including children. See [C6](bugs.md#current-results). Because the server only revives children of a marked parent (`diff.ex:871-878`), check that a parent visible behind a lock or fade can still render its referenced children. Reporting them together when the parent leaves the page avoids premature deletion.
- **Verify portal cleanup for parked elements.** Content teleported by a parked element must leave the page (destroying its hooks, nested LiveViews, and component CIDs) as soon as the server removes that parked element — both while the destination is still locked and when the removal arrives in the unlocking reply. Direct `<template data-phx-portal>` removal and `phx-remove` transition completion must also tear down nested LiveViews and hooks inside teleported content. Non-stream content (including unchanged `data-phx-skip` components) of a portal created behind a lock must survive further diffs before unlock, and components removed from a surviving deferred portal must still be reported.

## Genuine gap between placements (`A → absent → B`) — deliberately excluded for DOM reuse

If A removes the card in one message and B adds it in another, the server has rendered a state without the card. The public move guarantee does not require the browser to retain the old DOM through that gap.

**Decision (2026-12-21):** Retaining detached DOM across an unlocked genuine gap (`pendingRemoval` / `patchWaiting` before `cids_will_destroy` resolves) was explored on the earlier `sd-view-clone-links` branch and is **deliberately excluded** on `sd-view-clone-links-streams` (from `8e8dfe18` onward) to eliminate the detached-patching state machine and keep `ViewClone`'s lifetime strictly tied to active locks or parked child views (`hasLocks() || !el.isConnected`).

**For reviews and fuzzers:**
- **Do NOT require or fuzz for** DOM node identity, kept hooks, or pre-gap stream rows surviving an unlocked `A → absent → B` removal gap across separate diffs. Immediate `destroyed()` on removal and a fresh mount on return is the intended behavior (matching `main`).
- **Multiple separate stream diffs while absent (inherited `main` behavior):** `Rendered.mergeKeyed` overwrites the stored stream op on each merge, so if multiple separate stream-only diffs arrive for an absent component before it returns, only the **latest** stream diff per stream is retained in `Rendered` (matching `main` and `sd-stream-fixes`).
- **DO still check** for `A → absent → B` gaps:
  - No crashes, no duplicate IDs, and no stale `cids_destroyed` destroying a component that returned before confirmation (note: the inherited `main` `phx-remove` root-reuse edge case without a lock is tracked separately).
  - Non-stream server edits made during the gap (and a single stream diff retained in `Rendered`) render on return.
  - If the component never returns (even after an edit while absent, C6, including when a lock or fade delayed the initial report), every affected CID is eventually destroyed on the server without leaking.
  - If an active **lock** kept the element visible on the page during the gap (locked source `A`, remove from `A`, insert in `B`), the live element, its hook, and any lock on it are still reused via `ViewClone.adopt`; existing stream rows and portal content inside the adopted card re-render from server state.
- **DO continue to require full continuity** (same DOM node, mounted hook, nested LiveViews, and existing stream rows) for every **single-diff move** (`A → B` in one update), including moves into a locked destination (`clone.parked`), out of a locked source, or out of a portal into a locked destination.

See [return and cleanup tests](assets/test/integration/component_parking_test.ts), [nested moves](assets/test/integration/parked_column_test.ts), and [portal/detach tests](assets/test/integration/portal_detach_test.ts).

## Reporting a finding

Record the branch and commit, the smallest valid markup, the server placement after each message, which elements are locked and the exact reply order. State the expected observation and its classification. Include the first wrong observation, the settled result and a comparison with `main`. Distinguish a real server trace from a synthetic client diff. Confirm message boundaries and hook timing in a browser when they affect the verdict. Report performance, code size and unfinished branch goals separately from correctness failures.
