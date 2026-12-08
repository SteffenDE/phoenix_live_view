# Laws for locked elements

Status: implemented on this branch. See the end of this document for what is proven and tested.

An element is locked while it waits for the server to acknowledge an event. This
document defines what the client must guarantee while elements are locked. The laws
are the specification for the random tests and for the proofs.

## Terms

- **Server page**: the page after applying all received diffs in order, as if nothing
  was ever locked. It includes stream items.
- **Page**: the DOM that the user sees.
- **Lock**: a mark on an element with the ref of its latest unacknowledged event. An
  ack for ref `n` releases all locks with a ref up to `n`.
- **Frozen**: an element is frozen if it, or any element around it in the same
  LiveView, is locked.

## Assumptions

- The server page never contains the same ID twice.
- Diffs and acks arrive in order. An ack is handled before the diff of its reply.
- IDs created by client code, for example in `phx-update="ignore"`, are not covered.

## Page content

If laws conflict, the one with the lower number wins.

1. **Unique IDs.** The page never contains the same ID twice. This holds after every
   patch and whenever user code runs, such as hook callbacks.
2. **Convergence.** When nothing is locked, the page equals the server page, except for
   client state (laws 10 to 12). The order and timing of locks don't matter.
3. **Current outside of locks.** Everything that is not frozen equals the server page. If
   the server removes or moves a locked element and its parent is not frozen, this
   happens immediately.
4. **Frozen inside of locks.** The server doesn't change the attributes, content or order
   of frozen elements. This includes stream inserts, deletes, resets and limits.
   Only law 1 allows an exception: if an ID is needed outside of the lock, that element
   leaves the lock. Nothing else inside of the lock changes.

## Locks

5. **Nested locks.** An element stays frozen until all locks around it are released, in
   any order. Releasing an outer lock updates everything except elements that are still
   locked.
6. **Release.** Releasing the last lock around an element shows its latest server state in
   one step. Intermediate states are never shown.
7. **No lost locks.** A lock survives patches and moves. Every lock is released by its ack,
   even if its element is not on the page at that time.
8. **Isolation.** Locks of one LiveView don't delay updates of its parent or child
   LiveViews.

## Change tracking

9. **Skipping is invisible.** Skipping unchanged content (`data-phx-skip`) gives the same
   page as rendering everything. Content is only skipped if the client has it.

## Client state

10. **Identity.** An element that stays in the server page with the same ID and tag keeps
    its DOM node, also if it moves into or out of a lock.
11. **User input.** A patch never changes the value of a focused input, locked or not. The
    existing exceptions are `phx-patch-focused` and a focused select whose options
    changed, and they wait for the release if the input is frozen. Releasing a lock
    doesn't reset text, focus or selection, unless the same diffs would have reset them
    without the lock.
12. **Client changes.** Sticky changes by `Phoenix.LiveView.JS` and the content of
    `phx-update="ignore"` survive locking and unlocking.

## Lifecycle

13. **Hooks.** `mounted` runs once when an element first appears on the page, and
    `destroyed` runs once when it is removed for good. Content that is never shown
    runs no callbacks.
14. **Components are not removed early.** The client never reports a component as
    destroyed while it is part of the server page.
15. **Components don't leak.** The client reports every component that leaves the server
    page, even if it was never shown.

## Cost

16. **No locks, no cost.** Without locks, the client does no extra work that grows with the
    size of the page and keeps no second copy of it.

## Decisions

- An element that moves out of a lock moves immediately (laws 1 and 3). `main` can show it
  twice.
- A stream item that is deleted inside of a lock stays until the release (law 4). `main`
  removes it immediately.
- A focused input is frozen like everything else (laws 4 and 11). `main` merges attributes
  into it if the input itself is locked. This was added in 1.0.0-rc.4, because an ack could
  overwrite the focused input.
- A locked element that the server moves into another locked element is hidden, and keeps
  its old content until its own ack (law 7). The client keeps it aside in the meantime.
- A lock ends if the element is not part of the server page after a diff or an ack. If the
  server adds the element back later, it is a new element.

## Proofs

`Locks.lean` models the page as a tree of elements with IDs. It uses one shadow copy of the
server page and a list of hidden locked elements, but no nested copies. Check it with Lean
4.36.0: `lean Locks.lean`.

| Law     | Theorem                              |
| ------- | ------------------------------------ |
| 1       | `unique_ids`, `session_unique_ids`   |
| 2       | `convergence`, `session_convergence` |
| 3       | `current_outside`                    |
| 4       | `frozen`, `frozen_exactly`           |
| 5 and 7 | `locked_kept`, `session_locked`      |

`session_locked` is about the tag, attributes and text of the locked element. Its children
can still leave because of law 1.

The proofs are about the model, not about the JavaScript code. Laws 6 and 8 to 16 have no
theorem.

## Implementation and tests

Outside of locks, the page already equals the server page. The client therefore only copies
locked parts, and not the whole page like the model:

- `shadow.ts` contains a copy without locks for each outermost locked element that the
  server updated. Locks inside of it are part of the same copy.
- `dom_patch.ts` applies HTML from the server to the page. At a locked element, it calls
  `shadow_patch.ts`, which updates the copy instead. This file also handles elements that
  move into or out of a lock.
- `shadow_source.ts` updates the page from a copy when a lock is released, or when the
  server moves an element out of a lock.

The proofs say that the result of the model is correct. The random tests check that the
client shows the same result.

The tests are:

- `model.ts` is the algorithm from `Locks.lean` in TypeScript, translated by hand.
- `locks_test.ts` runs random sessions and compares the page with the model after each step.
  It also checks unique IDs, typed text in an unfocused input, and which components are
  reported as removed.
- `shadow_test.ts` tests single cases for elements without an ID, focused inputs, hooks,
  hidden elements, `phx-update` with `ignore`, `append` and `prepend`, portals, nested LiveViews and pages without locks.

## Limits

- An element without an ID is matched by its position, as without locks. If the server inserts
  an element before it, it can be replaced, and then its lock ends.
- An element without a lock that moves into a locked element is removed, and added again at
  the release. Its hook is destroyed and mounted again.
