import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { card, center, column, listOf, listOrder, openApp } from "./helpers";

// Touch drags between lists, on a touch device wide enough to show several columns. On a phone
// the next column only peeks in at the screen edge, where the board auto-scrolls while you hold
// (correct, but it makes the drop point drift), so the cross-list drags are tested here.

const point = (x: number, y: number) => [{ x, y, id: 1 }];

async function holdAndDrag(page: Page, cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(from.x, from.y) });
  await page.waitForTimeout(380); // long enough for the 220ms press delay
  const steps = 20;
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: point(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps),
    });
    await page.waitForTimeout(8);
  }
  await page.waitForTimeout(120);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test("the emulated device is a touch tablet", async ({ page }) => {
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  expect(page.viewportSize()!.width).toBeGreaterThan(700);
});

test("press, hold and drag moves a card to another list", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  const title = "Write copy for the new pricing page";
  const from = await center(card(page, title));
  const target = await center(column(page, "In Progress"));

  await holdAndDrag(page, cdp, { x: from.x, y: from.y }, { x: target.x, y: target.y });

  await expect.poll(() => listOf(page, title)).toBe("In Progress");
  await expect(page.getByRole("dialog", { name: "Card details" })).toHaveCount(0);
});

test("a list can be reordered by holding its grip", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  expect(await listOrder(page)).toEqual(["Backlog", "In Progress", "In Review", "Done"]);
  const grip = await center(page.getByRole("button", { name: "Reorder list Backlog" }));

  await holdAndDrag(page, cdp, { x: grip.x, y: grip.y }, { x: grip.x + 250, y: grip.y });

  await expect.poll(() => listOrder(page)).toEqual(["In Progress", "Backlog", "In Review", "Done"]);
});

test("touch drag respects a full block-mode list", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await page.getByRole("button", { name: "Options for list In Review" }).click();
  await page.getByLabel("Card limit").fill("2");
  await page.getByLabel("Card limit").press("Enter");
  await page.getByRole("radio", { name: "Don’t allow more cards" }).check();
  await page.keyboard.press("Escape");

  const title = "Write copy for the new pricing page";
  const from = await center(card(page, title));
  const target = await center(column(page, "In Review"));
  await holdAndDrag(page, cdp, { x: from.x, y: from.y }, { x: target.x, y: target.y });

  await expect.poll(async () => (await page.getByRole("status").allTextContents()).join(" ")).toMatch(/In Review.*full/);
  expect(await listOf(page, title)).toBe("Backlog");
});
