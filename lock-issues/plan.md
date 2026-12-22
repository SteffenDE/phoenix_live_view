# Next Steps Plan: Decoupling Streams and Comparing Lock Layers

Created 2026-12-20.

## Goals

1. **Factor out the pure-array stream engine into a standalone branch (`sd-stream-fixes`) off `main`.**
   - Extract `<template data-phx-stream-id>` markers in `rendered.js` + a dedicated, self-contained `StreamPatch` / pure-array stream module (`extractStreams`, `simulateStream`, `applyStream`, `DocumentFragment` bulk insert, `child.isConnected`-guarded `moveBefore`, `maybePendingRemove` dedup, multi-stream container reset scoping, disjoint comprehension marker deduplication).
   - Keep `main`'s existing locking untouched on `sd-stream-fixes` so it stands cleanly on its own as a bugfix/simplification PR fixing `N5`, `N6`, `N7`, `N8`, `N9`, `N10`, `N12`, `N14`, multi-stream resets, and disjoint comprehensions.
   - Verify with TypeScript, Jest, and Chromium Playwright e2e (`streams.spec.js`, `forms.spec.js`, etc.), plus 8k bulk insert/clear benchmark.

2. **Build `sd-view-clone-links-streams` on top of `sd-stream-fixes`.**
   - Port `sd-view-clone-links` (`ViewClone`, `ClonePatch`, `ComponentPlaces`, reply/parking fixes) onto `sd-stream-fixes`.
   - Priorities: correctness and ease of reasoning over locked-update speed (~2× during an active lock is acceptable; performance improvements can be explored separately).
   - Verify that combining `sd-view-clone-links` with `sd-stream-fixes` keeps all `sd-view-clone-links` guarantees (0 `client state` fuzz failures, genuine-gap parking, 24k-style fuzz stability) **while also fixing** `N5–N10`, `N12`, `N14`, multi-stream resets, and disjoint comprehensions.

3. **Compare `sd-lock-pending` on top of `sd-stream-fixes` (`sd-lock-pending-streams`).**
   - Re-base / layer `sd-lock-pending`'s locking code on the exact same `sd-stream-fixes` base so we can compare **only the locking layer** (`git diff sd-stream-fixes..sd-view-clone-links-streams` vs. `git diff sd-stream-fixes..sd-lock-pending-streams`) apples-to-apples:
     - Exact net non-comment lines of the locking layer alone
     - Correctness across all regression suites + fuzzer
     - Performance trade-offs (and whether `sd-view-clone-links-streams` has easy perf wins separately)

## Status (Completed 2026-12-20)

- [x] **`sd-stream-fixes` (`a9be01fb`)**: +390 net non-comment lines vs. `main`, 40.4 KB gzipped, 27/27 Jest suites (473/473), 86/86 Chromium e2e (`streams`, `forms`, `portal`).
- [x] **`sd-view-clone-links-streams` (`4ca5775e`)**: +921 net non-comment lines over `sd-stream-fixes` (+1,311 vs. `main`), 45.5 KB gzipped, **36/36 Jest suites (771/771, including 15/15 `locks_test.ts` with 0 `client state` diffs)**, **91/91 Chromium e2e** (`streams`, `forms`, `portal`, `kanban`).
- [x] **`sd-lock-pending-streams` (`f9eed836`)**: +1,219 net non-comment lines over `sd-stream-fixes` (+1,609 vs. `main`), 45.2 KB gzipped, 29/29 unit/integration Jest suites (568/568).
- [x] Recorded full comparison in [summary.md](summary.md) and [branches.md](branches.md).

