# Review of the ignored-CID simplifications at 6ed1bc5e

Keep the current tracking. Option 3 saves 20 source lines (+69, −89) and Option 1 adds 11 (+83, −72). Both introduce failures that the decision about state inside ignored elements does not cover.

## Why the distinction matters

Three of the five failing existing assertions in Option 3 require the original CID to survive inside an ignored stream row. That identity is optional. When rewriting those tests, allow the server to send a new CID and fresh assigns, then verify the visible content and eventual cleanup in either case.

The remaining two tests require a component to render content after moving out of ignore. An empty data-phx-skip shell in a visible slot fails that requirement. It would be acceptable to show default state in that slot. Option 1 addresses these two cases.

## Real server, Chromium

Start with a card in a plain template at join. Separately try moving the card unchanged into a visible section, removing it, and changing only a counter. Repeat the move and removal with an empty ignored div in the static response and the card inside it in the connected render. No locks, streams, duplicate placements or rapid interactions are needed.

| Observation | 6ed1bc5e | Option 1 | Option 3 | Small cleanup |
| --- | --- | --- | --- | --- |
| Move out of plain template | card | empty skip shell | empty skip shell | card |
| Delete from plain template | released | accepts edit | accepts edit | released |
| Counter changes, initially populated template | card | empty skip shell | empty skip shell | card |
| Move out of ignore | card | card | empty skip shell | card |
| Delete from ignore | released | released | accepts edit | released |

For deletion I waited for the reply, then sent an edit addressed to the removed component. In the failing cases the server sent the edit and the client only then requested destruction. In passing cases the server confirmed deletion before the probe and sent no edit. See ignored-cids-traces.json. The static and connected template run initializes the card in both renders. The connected-only run also records main as a control.

Both alternatives stop registering hidden template CIDs during join. The normal removal batch does not run then. A subsequent move can reference the same CID without including the component in the diff. The skip optimization runs although the destination has no reusable element. On removal there is no queryable element to discard and no tracked CID to revisit. Reading template.content from findDeadCIDs cannot repair a missing candidate.

## Independent tests

The ten tests in ignored-cids-tests.patch passed 10/10 at 6ed1bc5e and with the cleanup, 2/10 with Option 1 and 1/10 with Option 3. These are targeted probes for the changes, not a general pass rate. Beyond the join cases, they cover nested templates, stream children under a hidden component, rejoin cleanup, and a function component inside a template. A foreign-namespace template tag is a defensive robustness check. In both alternatives, assuming every element named template has a content fragment can throw during unrelated cleanup.

I also tried restoring join tracking while retaining the native content scan. That resolved the browser cases. Two Jest cases still failed. Filtering by DOM ancestry skipped an inner stream item that Rendered had already discarded. Copying an incoming template fragment wholesale also replaced a function component with its skip marker on an unrelated patch. The existing root filtering based on Rendered and the existing handling of inert markup avoid those failures.

## Optional cleanup

ignored-cids-cleanup.patch shares the lookup of page, copy and parked elements, guards the template type, transfers existing metadata on creation, and removes the redundant replacement of existing template contents during replay. It retains the private CID data. The source change is +18/−29 across two files. No tests were removed or weakened.

TypeScript passed. Jest passed 849/849, including the original 835, ten added cases and four earlier deferred-insertion probes. Chromium e2e passed 249/249. With 8,000 sibling components the median time to remove one was 0.9 ms in both versions. With 2,000 siblings and a hidden component, an unrelated component update took 0.59 ms on the branch and 0.57 ms in the experiment. No meaningful performance gain is established.

The shared lookup widens the search for ignored elements to the document and then checks ownership. I have not benchmarked pages containing many separate LiveViews. Like the current checkout, the cleanup does not make ordinary template content dynamically patchable. A separate probe changing plain template text still read the old text on main, 6ed1bc5e and this cleanup. Firefox and WebKit were not run.
