import { findFailure, generate } from "./session";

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
