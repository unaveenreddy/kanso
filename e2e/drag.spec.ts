import { expect, test } from "@playwright/test";
import { card, center, column, listOf, listOrder, mouseDrag, openApp, pointOn, statusText, titlesIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test.describe("dragging cards with the mouse", () => {
  test("moves a card to another list and keeps it there after a reload", async ({ page }) => {
    const title = "Write copy for the new pricing page";
    expect(await listOf(page, title)).toBe("Backlog");

    await mouseDrag(page, card(page, title), await pointOn(column(page, "In Review"), 40));
    await expect.poll(() => listOf(page, title)).toBe("In Review");

    await page.reload();
    await expect(column(page, "In Review")).toBeVisible();
    expect(await listOf(page, title)).toBe("In Review");
  });

  test("reorders a card inside its list", async ({ page }) => {
    const before = await titlesIn(page, "Backlog");
    expect(before).toHaveLength(4);
    // Drop the first card on the lower half of the last card.
    await mouseDrag(page, card(page, before[0]), await pointOn(card(page, before[3]), 20));
    await expect.poll(() => titlesIn(page, "Backlog")).toEqual([before[1], before[2], before[3], before[0]]);
  });

  test("drops into an empty list", async ({ page }) => {
    // Empty the Done list by moving its two cards out, then drop one back in.
    const done = await titlesIn(page, "Done");
    for (const title of done) {
      await mouseDrag(page, card(page, title), await pointOn(column(page, "Backlog"), 60));
      await expect.poll(() => listOf(page, title)).toBe("Backlog");
    }
    await expect(column(page, "Done").getByText(/No cards yet/)).toBeVisible();

    await mouseDrag(page, card(page, done[0]), await pointOn(column(page, "Done"), 30));
    await expect.poll(() => listOf(page, done[0])).toBe("Done");
  });

  test("Undo puts a dragged card back", async ({ page }) => {
    const title = "Set up analytics events for launch";
    await mouseDrag(page, card(page, title), await pointOn(column(page, "Done"), 40));
    await expect.poll(() => listOf(page, title)).toBe("Done");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => listOf(page, title)).toBe("Backlog");
  });

  test("pressing Escape mid-drag cancels the move", async ({ page }) => {
    const title = "Set up analytics events for launch";
    await mouseDrag(page, card(page, title), await pointOn(column(page, "Done"), 40), { release: false });
    await page.keyboard.press("Escape");
    await page.mouse.up();
    expect(await listOf(page, title)).toBe("Backlog");
  });

  test("a drag does not open the card; a plain click does", async ({ page }) => {
    const title = "Competitive teardown: onboarding flows";
    await mouseDrag(page, card(page, title), await pointOn(column(page, "In Progress"), 40));
    await expect.poll(() => listOf(page, title)).toBe("In Progress");
    await expect(page.getByRole("dialog", { name: "Card details" })).toHaveCount(0);

    await card(page, title).click();
    await expect(page.getByRole("dialog", { name: "Card details" })).toBeVisible();
  });

  test("moving a card while a filter hides others keeps the right order", async ({ page }) => {
    await page.getByRole("textbox", { name: "Search cards" }).fill("copy");
    await expect(page.getByText(/\d+ of \d+ cards/)).toBeVisible();
    const title = "Write copy for the new pricing page";
    await mouseDrag(page, card(page, title), await pointOn(column(page, "In Review"), 30));
    await expect.poll(() => listOf(page, title)).toBe("In Review");
    await page.getByRole("button", { name: "Clear" }).click();
    expect(await listOf(page, "Pricing page hero copy")).toBe("In Review");
  });
});

test.describe("reordering lists with the mouse", () => {
  test("drags a list by its grip and keeps the order after a reload", async ({ page }) => {
    expect(await listOrder(page)).toEqual(["Backlog", "In Progress", "In Review", "Done"]);
    const grip = page.getByRole("button", { name: "Reorder list Backlog" });
    await column(page, "Backlog").hover(); // the grip is only visible on hover
    const target = await center(column(page, "In Review"));
    await mouseDrag(page, grip, { x: target.x, y: target.y - 100 });
    await expect.poll(() => listOrder(page)).toEqual(["In Progress", "In Review", "Backlog", "Done"]);

    await page.reload();
    await expect(column(page, "Backlog")).toBeVisible();
    expect(await listOrder(page)).toEqual(["In Progress", "In Review", "Backlog", "Done"]);
  });
});

test.describe("keyboard", () => {
  // The keyboard sensor attaches its key listener a tick after Space, so wait for its
  // announcement before pressing the next key, exactly as a screen-reader user would hear it.
  test("moves a card to the next list with Space, arrows, Space", async ({ page }) => {
    const title = "Write copy for the new pricing page";
    await card(page, title).focus();
    await page.keyboard.press("Space");
    await expect.poll(() => statusText(page)).toContain(`Picked up card ${title}`);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => statusText(page)).toMatch(/is over card .* in In Progress/);
    await page.keyboard.press("Space");
    await expect.poll(() => statusText(page)).toContain("Dropped card");
    expect(await listOf(page, title)).toBe("In Progress");
  });

  test("Escape cancels a keyboard move and says so", async ({ page }) => {
    const title = "Write copy for the new pricing page";
    await card(page, title).focus();
    await page.keyboard.press("Space");
    await expect.poll(() => statusText(page)).toContain("Picked up");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => statusText(page)).toMatch(/is over card/);
    await page.keyboard.press("Escape");
    await expect.poll(() => statusText(page)).toContain("Move cancelled");
    expect(await listOf(page, title)).toBe("Backlog");
  });

  test("moves a card down within its list", async ({ page }) => {
    const before = await titlesIn(page, "Backlog");
    await card(page, before[0]).focus();
    await page.keyboard.press("Space");
    await expect.poll(() => statusText(page)).toContain("Picked up");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => statusText(page)).toContain(`is over card ${before[1]}`);
    await page.keyboard.press("Space");
    await expect.poll(() => statusText(page)).toContain("Dropped");
    await expect.poll(() => titlesIn(page, "Backlog")).toEqual([before[1], before[0], before[2], before[3]]);
  });

  test("Enter opens a card instead of picking it up", async ({ page }) => {
    await card(page, "Pricing page hero copy").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Card details" })).toBeVisible();
  });

  test("moves a list with its grip using the keyboard", async ({ page }) => {
    const grip = page.getByRole("button", { name: "Reorder list Backlog" });
    await grip.focus();
    await page.keyboard.press("Space");
    await expect.poll(() => statusText(page)).toContain("Picked up list Backlog");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => statusText(page)).toContain("is over list In Progress");
    await page.keyboard.press("Space");
    await expect.poll(() => listOrder(page)).toEqual(["In Progress", "Backlog", "In Review", "Done"]);
  });
});

test.describe("lists with special states", () => {
  test("a card can be dropped onto a collapsed list", async ({ page }) => {
    await page.getByRole("button", { name: "Options for list Done" }).click();
    await page.getByRole("button", { name: "Collapse list" }).click();
    await expect(page.getByRole("button", { name: "Expand list Done" })).toBeVisible();

    const title = "Set up analytics events for launch";
    await mouseDrag(page, card(page, title), await pointOn(column(page, "Done")));
    await expect(card(page, title)).toHaveCount(0); // it left Backlog and the strip hides it
    await expect(column(page, "Done").getByTitle(/3 cards/)).toBeVisible();

    await page.getByRole("button", { name: "Expand list Done" }).click();
    expect(await listOf(page, title)).toBe("Done");
  });

  test("a full list in block mode refuses a drop, keeps the card and explains why", async ({ page }) => {
    // In Review holds 2 cards. Limit it to 2 and block.
    await page.getByRole("button", { name: "Options for list In Review" }).click();
    await page.getByLabel("Card limit").fill("2");
    await page.getByLabel("Card limit").press("Enter");
    await page.getByRole("radio", { name: "Don’t allow more cards" }).check();
    await page.keyboard.press("Escape");

    const title = "Set up analytics events for launch";
    await mouseDrag(page, card(page, title), await pointOn(column(page, "In Review"), 30));
    await expect.poll(() => statusText(page)).toMatch(/In Review.*full/);
    expect(await listOf(page, title)).toBe("Backlog");

    // Reordering inside the full list is still allowed.
    const reviewCards = await titlesIn(page, "In Review");
    await mouseDrag(page, card(page, reviewCards[0]), await pointOn(card(page, reviewCards[1]), 20));
    await expect.poll(() => titlesIn(page, "In Review")).toEqual([reviewCards[1], reviewCards[0]]);
  });

  test("an archived list disappears from the board and comes back on restore", async ({ page }) => {
    await page.getByRole("button", { name: "Options for list In Progress" }).click();
    await page.getByRole("button", { name: "Archive list" }).click();
    await expect(column(page, "In Progress")).toHaveCount(0);
    expect(await listOrder(page)).toEqual(["Backlog", "In Review", "Done"]);

    await page.getByRole("button", { name: "Archived (1)" }).click();
    await page.getByRole("button", { name: "Restore list In Progress" }).click();
    await page.getByRole("button", { name: "Close archived" }).click();
    expect(await listOrder(page)).toEqual(["Backlog", "In Progress", "In Review", "Done"]);
  });
});
