import { test, expect } from "../test-fixtures";
import { evalLV, syncLV } from "../utils";

for (const column of ["right", "lane"]) {
  test(`a backlog card moves to the ${column} column and survives a LiveView render`, async ({
    page,
  }) => {
    const destroyed = [];
    page.on("websocket", (ws) =>
      ws.on("framesent", ({ payload }) => {
        if (String(payload).includes("cids_destroyed")) destroyed.push(payload);
      }),
    );
    await page.goto("/kanban");
    await syncLV(page);
    await evalLV(
      page,
      'Phoenix.Component.assign(socket, :backlog, [%{id: 2, title: "Backlog"}])',
    );
    const cid = await page
      .locator("#backlog #card-2")
      .getAttribute("data-phx-component");

    // The LiveView removes the card in the reply. The queued send_update
    // inserts it in a second diff before cids_will_destroy can be acknowledged.
    await evalLV(
      page,
      `
        Phoenix.LiveView.send_update(Phoenix.LiveViewTest.E2E.KanbanLive.Column,
          id: "${column}", move: {:insert, hd(socket.assigns.backlog)})
        Phoenix.Component.assign(socket, :backlog, [])
      `,
    );
    await expect(page.locator("#backlog")).toBeEmpty();
    const cards = page.locator(`#${column}-cards`);
    await expect(cards).toHaveText("Backlog badge");
    await evalLV(page, "Phoenix.Component.assign(socket, :revision, 1)");
    await expect(page.locator("#backlog")).toHaveAttribute(
      "data-revision",
      "1",
    );
    await expect(cards.locator("#card-2")).toHaveAttribute(
      "data-phx-component",
      cid,
    );
    // Rendering the column again would fail if the card's CID was pruned.
    await evalLV(
      page,
      `
        Phoenix.LiveView.send_update(Phoenix.LiveViewTest.E2E.KanbanLive.Column,
          id: "${column}", move: {:insert, %{id: 3, title: "Next"}})
        nil
      `,
    );
    await expect(cards.locator("article")).toHaveText([
      "Backlog badge",
      "Next badge",
    ]);
    expect(destroyed).toEqual([]);
  });
}

test("the old column can rerender while the card is detached", async ({
  page,
}) => {
  await page.goto("/kanban");
  await syncLV(page);
  const cid = await page.locator("#card-1").getAttribute("data-phx-component");

  // An unrelated insertion reaches the source between the two halves.
  await evalLV(
    page,
    `
      alias Phoenix.LiveViewTest.E2E.KanbanLive.Column
      card = socket.assigns.card
      other = %{id: 2, title: "Other"}
      Phoenix.LiveView.send_update(Column, id: "left", move: {:delete, card})
      Phoenix.LiveView.send_update(Column, id: "left", move: {:insert, other})
      Phoenix.LiveView.send_update(Column, id: "right", move: {:insert, card})
      nil
    `,
  );
  await expect(page.locator("#left-cards")).toHaveText("Other badge");
  await expect(page.locator("#right-cards #card-1")).toHaveAttribute(
    "data-phx-component",
    cid,
  );

  // A subsequent render references the same CID and fails if it was pruned.
  await evalLV(
    page,
    `
      Phoenix.LiveView.send_update(Phoenix.LiveViewTest.E2E.KanbanLive.Column,
        id: "right", move: {:insert, %{id: 3, title: "Next"}})
      nil
    `,
  );
  await expect(page.locator("#right-cards article")).toHaveText([
    "Card badge",
    "Next badge",
  ]);
});

async function moveCard(page, from, to, lock) {
  const button = page.getByRole("button", { name: `${from} to ${to}` });
  if (!lock) return button.click();

  // Start the hold after the click, in the same task. Otherwise the click
  // reply would also release the hold before the two column updates.
  const ref = await button.evaluate((button, source) => {
    button.click();
    const el = document.getElementById(source);
    return window.liveSocket.main.putRef(
      [{ el, lock: true, loading: true }],
      "hold",
      "hook",
    )[0];
  }, from);
  await expect(page.locator(`#${to}-cards #card-1`)).toBeVisible();
  await expect(page.locator(`#${from}`)).toHaveAttribute(
    "data-phx-ref-lock",
    String(ref),
  );
  await page.evaluate(
    (ref) => window.liveSocket.main.undoRefs(ref, "hold"),
    ref,
  );
}

for (const lock of [false, true]) {
  test(`moves a card between components with the source locked=${lock}`, async ({
    page,
  }) => {
    await page.goto("/kanban");
    await syncLV(page);

    for (const [from, to] of [
      ["left", "right"],
      ["right", "left"],
    ]) {
      await expect(page.locator(`#${from}-cards`)).toHaveText("Card badge");
      await expect(page.locator(`#${from}-items > li`)).toHaveText(["Card"]);

      const original = await page.locator("#card-1").elementHandle();
      await moveCard(page, from, to, lock);
      await expect(page.locator(`#${to}-cards`)).toHaveText("Card badge");
      await expect(page.locator("#card-1")).toHaveCount(1);
      if (lock) {
        expect(
          await page
            .locator("#card-1")
            .evaluate((el, old) => el === old, original),
        ).toBe(true);
      }
      await expect(page.locator(`#${from}-cards > *`)).toHaveCount(0);
      await expect(page.locator(`#${from}-items > *`)).toHaveCount(0);
      await expect(page.locator(`#${to}-items > li`)).toHaveText(["Card"]);
    }
  });
}

test("a card moves into a column while the column changes its wrapper", async ({
  page,
}) => {
  const destroyed = [];
  page.on("websocket", (ws) =>
    ws.on("framesent", ({ payload }) => {
      if (String(payload).includes("cids_")) destroyed.push(payload);
    }),
  );
  await page.goto("/kanban/layout");
  await syncLV(page);
  await page.locator("#card button").click();
  await expect(page.locator("#backlog #card")).toHaveText("1");

  await page.getByRole("button", { name: "move" }).click();
  await expect(page.locator(".wide > #column")).toBeVisible();
  await syncLV(page);
  await expect(page.locator("#column #card")).toHaveText("1");

  // This render fails if the card's CID was pruned.
  await evalLV(page, "Phoenix.Component.assign(socket, :revision, 1)");
  await expect(page.locator("#backlog")).toHaveAttribute("data-revision", "1");
  await page.locator("#card button").click();
  await expect(page.locator("#column #card")).toHaveText("2");
  expect(destroyed).toEqual([]);
});
