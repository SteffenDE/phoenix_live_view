import { test, expect } from "../../test-fixtures";
import { syncLV } from "../../utils";

// https://github.com/phoenixframework/phoenix_live_view/issues/4212
//
// stream_insert(..., at: idx) used to call insertBefore() inside
// maybeReOrderStream, which detaches and re-attaches the moved DOM node and
// fires extra disconnectedCallback / connectedCallback cycles on custom
// elements. The fix routes the reorder through the atomic moveBefore() API
// when the runtime supports it. We assert that connectedMoveCallback fires
// (direct evidence that moveBefore was used) and that no spurious
// disconnect happened on the just-inserted element.
test("stream_insert with :at uses atomic moveBefore for the reorder", async ({
  page,
}) => {
  await page.goto("/issues/4212");
  await syncLV(page);

  const moveBeforeSupported = await page.evaluate(
    () => typeof Element.prototype.moveBefore === "function",
  );
  if (!moveBeforeSupported) {
    // eslint-disable-next-line playwright/no-skipped-test
    test.skip();
  }

  // wait for the SSR'd custom elements to be observable; we don't make a
  // strict assertion on the initial-mount log because morphdom's join-time
  // reconciliation can produce extra disconnect/connect cycles outside the
  // maybeReOrderStream path covered by this fix.
  await expect
    .poll(
      async () =>
        await page.evaluate(
          () =>
            window.__lvCustomElLog.filter((e) => e.type === "connected").length,
        ),
    )
    .toBeGreaterThanOrEqual(3);

  await page.evaluate(() => (window.__lvCustomElLog = []));

  await page.locator("#insert-at-1").click();
  await syncLV(page);

  // Inserting at :at places the new element directly at index 1 in one step
  // (connected once, zero disconnects, zero redundant post-connect moves).
  const orderAfterInsert = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#items > li"), (el) => el.id),
  );
  expect(orderAfterInsert).toEqual([
    "items-a",
    "items-new1",
    "items-b",
    "items-c",
  ]);
  const insertLog = await page.evaluate(() => window.__lvCustomElLog);
  const newEvents = insertLog.filter((e) => e.id === "el-new1");
  expect(newEvents).toEqual([{ type: "connected", id: "el-new1" }]);

  // Reordering an existing stream item uses atomic moveBefore(), emitting
  // connectedMoveCallback without firing disconnectedCallback.
  await page.evaluate(() => (window.__lvCustomElLog = []));
  await page.locator("#move-c-to-front").click();
  await syncLV(page);

  const orderAfterMove = await page.evaluate(() =>
    Array.from(document.querySelectorAll("#items > li"), (el) => el.id),
  );
  expect(orderAfterMove).toEqual([
    "items-c",
    "items-a",
    "items-new1",
    "items-b",
  ]);
  const moveLog = await page.evaluate(() => window.__lvCustomElLog);
  expect(moveLog.some((e) => e.type === "moved")).toBe(true);
  expect(moveLog.filter((e) => e.type === "disconnected")).toEqual([]);
});
