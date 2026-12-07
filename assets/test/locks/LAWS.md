# Laws for locked elements

Status: proposal. `main` does not satisfy all of these laws.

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
11. **User input.** Releasing a lock doesn't reset text, focus or selection, unless the same
    diffs would have reset them without the lock.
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

## Decisions to confirm

| Question                                      | Proposal                             | `main`                                                                                             |
| --------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| An element moves out of a lock                | It moves immediately (laws 1, 3)     | Can be shown twice                                                                                 |
| An element moves into a lock                  | Hidden until the release (laws 3, 4) | Same                                                                                               |
| A stream item in a lock is deleted            | Stays until the release (law 4)      | Removed immediately, can come back if an update was already pending                                |
| An inner lock is released before an outer one | Content stays frozen (law 5)         | Same                                                                                               |
| A focused input is locked                     | Frozen like everything else (law 4)  | The patch still goes to the visible input, which keeps its value unless `phx-patch-focused` is set |
