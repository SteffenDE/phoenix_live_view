import { type Step, findFailure, generate, run } from "./session";

/**
 * Runs random sessions in which elements are locked while the server sends
 * updates. After each step, the page must have unique ids and must be the same as the
 * page of the model (see LAWS.md).
 *
 * The seeds are fixed, so the result doesn't change between runs. To search for
 * new failures, run more sessions or start at a different seed:
 *
 *     FUZZ_RUNS=20000 FUZZ_SEED=1000 npx jest assets/test/locks
 *
 * To debug a failure, run only its seed with FUZZ_RUNS=1.
 */
const RUNS = Number(process.env.FUZZ_RUNS || 500);
const SEED = Number(process.env.FUZZ_SEED || 1);
const LENGTH = 15;

test(`random sessions with locked elements (seeds ${SEED} to ${SEED + RUNS - 1})`, async () => {
  for (let seed = SEED; seed < SEED + RUNS; seed++) {
    const failure = await findFailure(generate(seed, LENGTH));
    if (failure) {
      const steps = failure.steps.map((step) => `  ${JSON.stringify(step)}`);
      throw new Error(
        `Seed ${seed} failed. Minimal session:\n\n${steps.join("\n")}\n\n${failure.error.stack}`,
      );
    }
  }
}, 3_600_000);

// Minimal sessions of failures that are too rare for the default number of runs.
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
    "a component and its parent move into a lock separately",
    [
      lock("outer"),
      view(move("parent", "after", 1)),
      view(move("b", "outer", 2), move("parent", "inner", 2)),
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
    "an element moves into an element that leaves a lock",
    [lock("inner"), view(move("parent", "other", 1), move("a", "parent", 2))],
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
    "an element is locked after the server removed it",
    [
      lock("inner"),
      view(move("parent")),
      lock("parent"),
      component("b", assign("b", "inner")),
      view(move("parent", "before", 1)),
    ],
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
])("%s", async (_name, steps) => {
  await run(steps);
});
