import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { card, center, listOf, openApp, titlesIn } from "./helpers";

// Real touch input through Chrome's DevTools protocol (Playwright only offers taps natively),
// run against an emulated Pixel 7 in Edge.

async function touchSession(page: Page): Promise<CDPSession> {
  return page.context().newCDPSession(page);
}

const point = (x: number, y: number) => [{ x, y, id: 1 }];

async function swipe(cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(from.x, from.y) });
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: point(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps),
    });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** Press, hold long enough for the drag to arm (220ms), then drag and release. */
async function holdAndDrag(page: Page, cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(from.x, from.y) });
  await page.waitForTimeout(380);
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

test("the emulated device really is a touch phone", async ({ page }) => {
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  expect(page.viewportSize()!.width).toBeLessThan(500);
});

test("a quick swipe scrolls the board and does not drag the card", async ({ page }) => {
  const cdp = await touchSession(page);
  const title = "Write copy for the new pricing page";
  const board = page.locator("main > div").first();
  const before = await board.evaluate((el) => el.scrollLeft);

  const { x, y } = await center(card(page, title));
  await swipe(cdp, { x: x + 40, y }, { x: x - 160, y });
  await page.waitForTimeout(300);

  expect(await board.evaluate((el) => el.scrollLeft)).toBeGreaterThan(before);
  expect(await listOf(page, title)).toBe("Backlog");
  await expect(page.getByRole("dialog", { name: "Card details" })).toHaveCount(0);
});

test("a tap opens the card", async ({ page }) => {
  await card(page, "Competitive teardown: onboarding flows").tap();
  await expect(page.getByRole("dialog", { name: "Card details" })).toBeVisible();
});

test("a card can be reordered within its list by touch", async ({ page }) => {
  const cdp = await touchSession(page);
  const before = await titlesIn(page, "Backlog");
  const from = await center(card(page, before[0]));
  const target = await center(card(page, before[2]));

  await holdAndDrag(page, cdp, { x: from.x, y: from.y }, { x: target.x, y: target.y + 20 });

  await expect.poll(() => titlesIn(page, "Backlog")).toEqual([before[1], before[2], before[0], before[3]]);
});

test("list controls are visible without hovering and big enough to tap", async ({ page }) => {
  const grip = page.getByRole("button", { name: "Reorder list Backlog" });
  await expect(grip).toBeVisible();
  const box = (await grip.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(36);
  const opacity = await grip.evaluate((el) => getComputedStyle(el).opacity);
  expect(Number(opacity)).toBe(1);
});

test("the page never scrolls sideways on a phone", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
