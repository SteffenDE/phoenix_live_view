import {
  CHECKS,
  type Check,
  type Step,
  failedChecks,
  findFailure,
  generate,
  run,
} from "./session";

/**
 * Runs random sessions in which elements are locked while the server sends
 * updates. After each step, the page is compared with the page of the model.
 *
 * The seeds are fixed, so the number of failures only changes if the code changes. If a
 * change fixes failures, lower the number in KNOWN_FAILURES.
 *
 * To see minimal sessions for the first failures of a check, or to search with other seeds:
 *
 *     FUZZ_CHECK="unique ids" npx jest assets/test/locks
 *     FUZZ_CHECK="unique ids" FUZZ_RUNS=20000 FUZZ_SEED=1000 npx jest assets/test/locks
 */
const KNOWN_FAILURES: Record<Check, number> = {
  "unique ids": 0,
  "page without locks": 0,
  "page with locks": 0,
  "typed text": 0,
  components: 0,
  "client state": 0,
};
const LENGTH = 15;

const only = process.env.FUZZ_CHECK as Check | undefined;
if (only && !CHECKS.includes(only)) {
  throw new Error(`FUZZ_CHECK must be one of: ${CHECKS.join(", ")}`);
}
const RUNS = Number(process.env.FUZZ_RUNS || 500);
const SEED = Number(process.env.FUZZ_SEED || 1);

if (only) {
  test(`${only} (seeds ${SEED} to ${SEED + RUNS - 1})`, async () => {
    const failures: string[] = [];
    for (let seed = SEED; seed < SEED + RUNS && failures.length < 5; seed++) {
      const failure = await findFailure(generate(seed, LENGTH), [only]);
      if (failure) {
        const steps = failure.steps.map((step) => `  ${JSON.stringify(step)}`);
        failures.push(
          `Seed ${seed}:\n${steps.join("\n")}\n${failure.error.message}`,
        );
      }
    }
    if (failures.length > 0) throw new Error(failures.join("\n\n"));
  }, 3_600_000);
} else {
  test("random sessions with locked elements", async () => {
    const failures = Object.fromEntries(CHECKS.map((check) => [check, 0]));
    for (let seed = 1; seed <= 500; seed++) {
      const failed = await failedChecks(generate(seed, LENGTH));
      failed.forEach((check) => failures[check]++);
    }
    expect(failures).toEqual(KNOWN_FAILURES);
  }, 60_000);
}

// Minimal regression sessions capturing rare DOM + lock interleavings that
// random fuzzing can take thousands of seeds to hit.
//
// In this test model, the page has zones (`before`, `outer` -> `middle` ->
// `inner`, `after`, `other`) and movable LiveComponents (`parent` containing
// child `b`, `a`, and stream component `list`). Each case below spells out the
// concrete sequence of events and why it is a trap for lock implementations.
const lock = (id: string): Step => ({ step: "lock", id });
const view = (...changes: any[]): Step => ({
  step: "view",
  all: false,
  changes,
});
const component = (name: string, ...changes: any[]): Step => ({
  step: "component",
  name,
  changes,
});
const ack: Step = { step: "ack" };
// without a place, the component is removed
const move = (name: string, place?: string, index = 0) => ({
  change: "move",
  name,
  place,
  index,
});
const assign = (name: string, key: string) => ({ change: "assign", name, key });

test.each<[string, Step[]]>([
  // Imagine `#inner` and `#parent` (which contains component `b`) are both
  // locked.
  //   1. Diff 1 moves `#parent` into unlocked `#middle` (so `#parent` stays
  //      locked, now living in `#middle`).
  //   2. Diff 2 removes `b` from `#parent` (held on locked `#parent`).
  //   3. Diff 3 moves `#parent` into locked `#inner`.
  // `#parent` is detached from `#middle` and parked because `#inner`'s pending
  // patch references it — and `#parent`'s own pending patch (which removed `b`)
  // must stay reachable via fixed-point reachability until both unlock.
  [
    "a locked element keeps a removed component while it is in another lock",
    [
      lock("inner"),
      lock("parent"),
      view(move("parent", "middle")),
      view(move("b")),
      view(move("parent", "inner")),
    ],
  ],
  // Imagine `#outer` is locked while containing `#parent -> #b`:
  //   1. Diff 1 removes `#b` and changes `#b`'s assigns.
  //   2. Diff 2 puts `#b` directly inside `#outer` (no longer inside `#parent`).
  //   3. User locks `#b` itself while `#outer` is still locked.
  //   4. Diff 3 moves `#parent` out to unlocked `#before` (without `#b`).
  // `#parent` must leave `#outer` immediately without dragging `#b` out of the
  // lock, while `#b` stays parked/held for `#outer` + `#b`.
  [
    "the old parent of a locked element leaves the lock",
    [
      lock("outer"),
      view(move("b"), assign("b", "inner")),
      view(move("b", "outer", 1)),
      lock("b"),
      view(move("parent", "before", 2)),
    ],
  ],
  // Imagine `#b` starts in `#after` and `#parent` is locked:
  //   1. Diff 1 moves `#b` into locked `#parent` (`#b` is parked, never shown
  //      inside `#parent` on the live DOM).
  //   2. Diff 2 removes `#parent` altogether (while `#parent` is still locked).
  // Both `#parent` and the never-shown `#b` must be reported as destroyed so
  // the server can free their LiveComponent state.
  [
    "a locked element is removed with a component that was never shown",
    [
      view(move("b", "after")),
      lock("parent"),
      view(move("b", "parent")),
      view(move("parent")),
    ],
  ],
  // Imagine `#inner` is locked while containing `#parent` (and `#a` is outside):
  //   1. One diff moves `#parent` out of `#inner` into unlocked `#other` AND
  //      moves `#a` into `#parent` at the same time.
  // Because `#parent` moved onto an unlocked branch, `#a` must end up inside
  // `#parent` immediately without duplicating IDs or getting stuck in `#inner`.
  [
    "an element moves into an element that leaves a lock",
    [lock("inner"), view(move("parent", "other", 1), move("a", "parent", 2))],
  ],
  // Imagine `#outer` is locked and `#parent` (containing `#b`) starts in it:
  //   1. Diff 1 moves `#parent` (with `#b`) out to unlocked `#after`.
  //   2. Diff 2 moves `#b` into `#outer` AND `#parent` into `#inner` in the
  //      same diff — both are removed from `#after` and referenced by `#outer`'s
  //      pending tree separately.
  // Neither `#parent` nor `#b` may be destroyed prematurely; both are parked
  // and reassembled cleanly when `#outer` unlocks.
  [
    "a component and its parent move into a lock separately",
    [
      lock("outer"),
      view(move("parent", "after", 1)),
      view(move("b", "outer", 2), move("parent", "inner", 2)),
    ],
  ],
  // Imagine `#outer` contains a form input and is locked:
  //   1. A diff updates text inside `#outer` (held while locked).
  //   2. The user types into the focused input inside `#outer`.
  // When `#outer` unlocks and replays the held diff, the user's typed input
  // value must be preserved.
  [
    "the user types into a locked form after an update",
    [lock("outer"), view({ change: "text" }), { step: "type" }],
  ],
  // Imagine `#inner` (containing `#parent`) is locked first:
  //   1. Diff 1 removes `#parent` from `#inner` (held on `#inner`).
  //   2. User now locks `#outer` (which wraps `#inner`).
  //   3. A targeted component-only diff arrives for `#parent`.
  // Because `#inner`'s held patch already removed `#parent`, the component diff
  // must NOT mutate the frozen live `#parent` (and must reset change tracking).
  [
    "an element around a lock is locked later",
    [
      lock("inner"),
      view(move("parent")),
      lock("outer"),
      component("parent", assign("parent", "text")),
    ],
  ],
  // Imagine `#outer` is locked while containing stream `#list`:
  //   1. A component diff on `list` inserts a new stream item at `at: 0`.
  // The item must be queued in `pending.streams` (not inserted while locked)
  // and prepended at index 0 via `simulateStream` when `#outer` unlocks.
  [
    "a stream item is inserted at the top of a locked list",
    [
      lock("outer"),
      component("list", {
        change: "insert",
        stream: "list",
        at: 0,
        existing: null,
      }),
    ],
  ],
  // Imagine `#outer` is locked while containing stream `#list`:
  //   1. Diff 1 updates unrelated view text (holding a new `toEl` for `#outer`
  //      whose `<ul id="list">` is empty because existing rows aren't re-sent).
  //   2. Diff 2 deletes item 0 from `#list` (emitting `<template data-phx-stream-id>`).
  // Queuing the delete op separately from `toEl` guarantees the delete runs
  // against the surviving live rows when `#outer` unlocks.
  [
    "a stream item is deleted from a locked list after an update",
    [
      lock("outer"),
      view({ change: "text" }),
      view({ change: "delete", stream: "list", index: 0 }),
    ],
  ],
  // Imagine `#outer` is locked while containing a stream `locked`:
  //   1. A single diff resets the stream AND appends a new item.
  // Both the reset and insert must wait until `#outer` unlocks, then clear old
  // live items and insert the new one in one pass.
  [
    "a stream is reset in a locked list",
    [
      lock("outer"),
      view(
        { change: "reset", stream: "locked" },
        { change: "insert", stream: "locked", at: -1, existing: null },
      ),
    ],
  ],
  // Imagine `#other` is locked, and stream `#list` moves into `#other`, then
  // in the next diff moves *out* of `#other` to unlocked `#after` while also
  // updating an existing item at `at: 0`.
  // Moving `#list` onto an unlocked branch must drain its stream op immediately
  // without losing existing rows or duplicating items.
  [
    "a stream moves out of a lock while an item is updated",
    [
      lock("other"),
      view(move("list", "other", 1)),
      view(
        { change: "insert", stream: "list", at: 0, existing: 7 },
        move("list", "after"),
      ),
    ],
  ],
  // Imagine stream `#list` is locked directly:
  //   1. Diff 1 moves `#list` into `#middle` (wrapped) and a component diff
  //      inserts/updates an item in `#list` (queued while `#list` is locked).
  //   2. `#outer` is also locked, and Diff 2 moves `#list` into `#inner` while
  //      unwrapping `#middle` (hiding `#list` inside locked `#outer`).
  // The queued stream op on `#list` must survive moving under `#outer`'s lock
  // and replay cleanly when both locks release.
  [
    "a locked stream is hidden with a pending update",
    [
      lock("list"),
      view(move("list", "middle"), { change: "wrap", zone: "middle" }),
      component("list", {
        change: "insert",
        stream: "list",
        at: 0,
        existing: 1,
      }),
      lock("outer"),
      view(move("list", "inner"), { change: "wrap", zone: "middle" }),
    ],
  ],
  // Imagine `#outer` is locked while containing `#parent -> #b`:
  //   1. Diff 1 updates `#b`, then Diff 2 removes `#parent` (and `#b`).
  //   2. Because `#outer` is frozen, `#b` is still visible so the user locks `#b`.
  //   3. `#outer` is acked -> `#outer`'s pending patch removes `#b` even though
  //      `#b` acquired a lock *after* the server had already removed it.
  //   4. Diff 3 later puts `#b` back into `#outer`: it must appear cleanly
  //      without any stale lock from step 2.
  [
    "an ack removes an element that was locked after its removal",
    [
      lock("outer"),
      view(assign("b", "extra")),
      view(move("parent")),
      lock("b"),
      ack,
      view(move("b", "outer", 1)),
    ],
  ],
  // Imagine `#parent` and `#inner` are locked (seed 4222):
  //   1. Diff 1 moves `#a` into locked `#parent` (`#a` is parked).
  //   2. Diff 2 edits `#a`, moves `#parent` into `#after`, AND wraps `#after`
  //      in a new unkeyed `<i>` element.
  // `restoreDescendants` on the new `<i>` must NOT restore parked `#a` inside
  // locked `#parent`'s incoming target tree before `#parent` holds it, or `#a`
  // gets replaced with an empty skip placeholder.
  [
    "a parked card stays intact when its locked wrapper moves into a new element",
    [
      lock("parent"),
      lock("inner"),
      view(move("a", "parent", 1)),
      view(
        assign("a", "inner"),
        move("parent", "after", 2),
        { change: "wrap", zone: "after" },
      ),
    ],
  ],
  // Imagine `#inner` (containing `#parent -> #b`) is locked (seed 4653):
  //   1. Diff 1 edits `#b` inside locked `#inner`.
  //   2. Diff 2 moves `#parent` to `#before` (earlier in DOM order, consuming
  //      `#parent`'s stale pending subtree) and moves `#b` to `#after` with
  //      `data-phx-skip`.
  // Pushing the consumed stale subtree onto `replacedPending` ensures `#b`
  // still receives its unapplied edit when morphdom reaches `#after`.
  [
    "an edited child keeps its edit when its parent moves out earlier in the DOM",
    [
      lock("inner"),
      view(assign("b", "inner")),
      view(move("b", "after", 2), move("parent", "before", 1)),
    ],
  ],
  // Imagine `#outer` is locked, `#b` is edited inside `#parent`, and then
  // `#parent` moves out to `#before` while `#b` moves to `#inner` (seed 7586).
  [
    "an edited child keeps its edit when its parent moves out and the child stays locked",
    [
      lock("outer"),
      view(assign("b", "extra")),
      lock("list"),
      view(move("b", "inner", 2), move("parent", "before", 2)),
    ],
  ],
  // Imagine `#inner` (containing `#parent -> #b`) is locked:
  //   1. Diff 1 removes `#parent` from `#inner` (held while `#inner` is locked).
  //   2. While `#parent` is still visible on the frozen DOM, the user locks `#parent`.
  //   3. A component diff updates `#b`, then Diff 2 re-adds `#parent` to
  //      unlocked `#before`.
  // Note: on `sd-lock-pending`, `#parent` stays on the page via `PHX_SKIP` so
  // it retains *more* client marks (`0,1`) than an unlocked run that recreated it.
  [
    "an element locked while still visible keeps its lock when it returns",
    [
      lock("inner"),
      view(move("parent")),
      lock("parent"),
      component("b", assign("b", "inner")),
      view(move("parent", "before", 1)),
    ],
  ],
])("%s", (_name, steps) => run(steps));
