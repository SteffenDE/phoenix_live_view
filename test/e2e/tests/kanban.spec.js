import { test, expect } from "../test-fixtures";
import { evalLV, syncLV } from "../utils";

test("the LiveView can rerender while a column takes a backlog card", async ({
  page,
}) => {
  await page.goto("/kanban");
  await syncLV(page);
  await evalLV(
    page,
    'Phoenix.Component.assign(socket, :backlog, [%{id: 2, title: "Backlog"}])',
  );
  const original = await page.locator("#backlog #card-2").elementHandle();
  await evalLV(
    page,
    `
      Phoenix.LiveView.send_update(Phoenix.LiveViewTest.E2E.KanbanLive.Column,
        id: "right", move: {:insert, hd(socket.assigns.backlog)})
      nil
    `,
  );
  await expect(page.locator("#right-cards #card-2")).toBeVisible();
  await evalLV(page, "Phoenix.Component.assign(socket, :revision, 1)");
  await expect(page.locator("#backlog")).toHaveAttribute("data-revision", "1");
  await evalLV(page, "Phoenix.Component.assign(socket, :backlog, [])");
  await expect(page.locator("#right-cards")).toHaveText("Backlog badge");
  expect(
    await page
      .locator("#right-cards #card-2")
      .evaluate((el, old) => el === old, original),
  ).toBe(true);
});

test("a column in a stream item keeps a card when the LiveView rerenders", async ({
  page,
}) => {
  const messages = [];
  page.on("websocket", (ws) =>
    ws.on("framesent", ({ payload }) => messages.push(String(payload))),
  );
  await page.goto("/kanban");
  await syncLV(page);
  await evalLV(
    page,
    'Phoenix.Component.assign(socket, :backlog, [%{id: 2, title: "Backlog"}])',
  );
  const move = (card) =>
    evalLV(
      page,
      `
        Phoenix.LiveView.send_update(Phoenix.LiveViewTest.E2E.KanbanLive.Column,
          id: "lane", move: {:insert, ${card}})
        nil
      `,
    );
  await move("hd(socket.assigns.backlog)");
  await expect(page.locator("#lane-cards")).toHaveText("Backlog badge");
  await evalLV(page, "Phoenix.Component.assign(socket, :revision, 1)");
  await expect(page.locator("#backlog")).toHaveAttribute("data-revision", "1");
  await evalLV(page, "Phoenix.Component.assign(socket, :backlog, [])");
  await evalLV(page, "Phoenix.Component.assign(socket, :revision, 2)");
  await expect(page.locator("#backlog")).toHaveAttribute("data-revision", "2");
  await expect(page.locator("#lane-cards")).toHaveText("Backlog badge");

  // A subsequent render references the same CID and fails if it was pruned.
  await move('%{id: 3, title: "Next"}');
  await expect(page.locator("#lane-cards article")).toHaveText([
    "Backlog badge",
    "Next badge",
  ]);
  expect(messages.filter((message) => message.includes("cids_"))).toEqual([]);
});

test("the old column can rerender before it removes the card", async ({
  page,
}) => {
  await page.goto("/kanban");
  await syncLV(page);
  const cid = await page.locator("#card-1").getAttribute("data-phx-component");
  const original = await page.locator("#card-1").elementHandle();

  // Both columns still render the card when another card arrives on the left.
  await evalLV(
    page,
    `
      alias Phoenix.LiveViewTest.E2E.KanbanLive.Column
      card = socket.assigns.card
      other = %{id: 2, title: "Other"}
      Phoenix.LiveView.send_update(Column, id: "right", move: {:insert, card})
      Phoenix.LiveView.send_update(Column, id: "left", move: {:insert, other})
      Phoenix.LiveView.send_update(Column, id: "left", move: {:delete, card})
      nil
    `,
  );
  await expect(page.locator("#left-cards")).toHaveText("Other badge");
  await expect(page.locator("#right-cards #card-1")).toHaveAttribute(
    "data-phx-component",
    cid,
  );
  expect(
    await page
      .locator("#right-cards #card-1")
      .evaluate((el, old) => el === old, original),
  ).toBe(true);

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

for (const first of ["new", "old"]) {
  test(`moves a card between components if the ${first} column updates first`, async ({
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

      await page
        .getByRole("button", {
          name: `${from} to ${to}, ${first} column first`,
        })
        .click();

      await expect(page.locator(`#${from}-cards > *`)).toHaveCount(0);
      await expect(page.locator(`#${from}-items > *`)).toHaveCount(0);
      await expect(page.locator(`#${to}-cards`)).toHaveText("Card badge");
      await expect(page.locator(`#${to}-items > li`)).toHaveText(["Card"]);
    }
  });
}
