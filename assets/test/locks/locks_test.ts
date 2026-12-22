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

// Minimal sessions that are too rare for the random sessions.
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
  [
    "a locked element is removed with a component that was never shown",
    [
      view(move("b", "after")),
      lock("parent"),
      view(move("b", "parent")),
      view(move("parent")),
    ],
  ],
  [
    "an element moves into an element that leaves a lock",
    [lock("inner"), view(move("parent", "other", 1), move("a", "parent", 2))],
  ],
  [
    "a component and its parent move into a lock separately",
    [
      lock("outer"),
      view(move("parent", "after", 1)),
      view(move("b", "outer", 2), move("parent", "inner", 2)),
    ],
  ],
  [
    "the user types into a locked form after an update",
    [lock("outer"), view({ change: "text" }), { step: "type" }],
  ],
  [
    "an element around a lock is locked later",
    [
      lock("inner"),
      view(move("parent")),
      lock("outer"),
      component("parent", assign("parent", "text")),
    ],
  ],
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
  [
    "a stream item is deleted from a locked list after an update",
    [
      lock("outer"),
      view({ change: "text" }),
      view({ change: "delete", stream: "list", index: 0 }),
    ],
  ],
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
  [
    "a component moves into its parent while the parent changes its wrapper",
    [
      lock("inner"),
      view({ change: "wrap", zone: "other" }),
      view({ change: "wrap", zone: "after" }, move("parent", "other")),
      view(move("a", "parent", 2), move("parent", "after", 1)),
    ],
  ],
])("%s", (_name, steps) => run(steps));
