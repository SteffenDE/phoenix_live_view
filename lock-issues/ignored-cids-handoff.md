# Explore simpler LiveComponent cleanup

Please investigate how much of the special handling for LiveComponent IDs (CIDs) inside `phx-update="ignore"` we can remove on `sd-view-clone-links-streams`. Start from the current tip and record the commit you tested. The last review covered `6ed1bc5e`.

## Maintainer decision

Read `.workspace/lock-issues/guarantees.md`, especially “LiveComponents inside ignored content”. A component introduced exclusively inside an existing ignored container may never mount. It can later appear in a visible slot with a fresh CID and default assigns. That outcome alone is acceptable. The ignored DOM must stay untouched, subsequent renders must succeed, and removed components must eventually be released.

Use these two cases to judge changes.

- **Acceptable state loss.** In `.workspace/6ed1bc5e-review.md`, a locked stream receives a row with an empty ignored slot and then a component inside it. After unlock, the component later appears with fresh state. The experimental patch preserves the edit, which is optional. Treat the corresponding state assertions as compatibility measurements.
- **Required crash protection.** In `.workspace/16ea9d1b-review.md`, a visible child moves into an ignored slot. Its locked parent leaves the server render, then returns unchanged after the destruction round trip. A premature prune makes the client throw `Cannot continue render due to missing component`. Reproduce the sequence through the next render and verify cleanup if the parent never returns.

## Investigation

Trace which parts of `noteIgnoredContent`, `collectIgnoredCIDs`, `DOM.copyIgnoredCIDs`, `unmountedAlive`, `walkRenderedCIDs` and `findDeadCIDs` serve each guarantee. Try removing ignore-specific bookkeeping in a scratch copy. Use concrete failures to identify the minimum logic worth keeping. Check where `Rendered` still has a parent reference and where stream entries have already been cleared. Plain templates share some of this code and retain their existing guarantees.

Compare against the current tip with and without locks. Cover delayed destruction replies, continuous moves, retained stream rows, plain templates, and eventual server cleanup. Check actual `cids_destroyed` replies and the next render. Run focused regressions, TypeScript, Jest and relevant Chromium tests. Explain any tests that enforce the optional behavior before suggesting changes to them.

Report the simplest safe option, the code it removes, and any counterexamples that require keeping special handling. Include a small experimental patch and focused tests in `.workspace/` if useful. Leave the branch unchanged during exploration.
