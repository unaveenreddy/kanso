import { expect, type Locator, type Page } from "@playwright/test";

export const LISTS = ["Backlog", "In Progress", "In Review", "Done"] as const;

/** Opens the app as a first-time visitor with the welcome banner already dismissed. */
export async function openApp(page: Page, opts: { welcome?: boolean } = {}) {
  if (!opts.welcome) {
    await page.addInitScript(() => {
      localStorage.setItem("kanso-welcome-dismissed", "1");
    });
  }
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Backlog" })).toBeVisible();
}

/**
 * Choose an option in a group of visually hidden radios (icon, colour, background pickers).
 * Users click the visible swatch inside the label, so the tests do too.
 */
export async function pickRadio(page: Page, name: string) {
  await page.locator("label").filter({ has: page.getByRole("radio", { name, exact: true }) }).click();
  await expect(page.getByRole("radio", { name, exact: true })).toBeChecked();
}

export const column =(page: Page, name: string): Locator => page.locator(`main section[aria-label="${name}"]`);

/** A card by (part of) its title; the accessible name also carries labels, due date, etc. */
export const card = (page: Page, title: string): Locator =>
  page.getByRole("button", { name: new RegExp(`^Open card: ${escape(title)}`) });

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Titles of the cards in a list, top to bottom. */
export async function titlesIn(page: Page, list: string): Promise<string[]> {
  return column(page, list)
    .getByRole("button", { name: /^Open card:/ })
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-card-title") ?? ""));
}

/** The list a card is in, or null if it is not on screen. */
export async function listOf(page: Page, title: string): Promise<string | null> {
  for (const name of LISTS) {
    if ((await titlesIn(page, name)).includes(title)) return name;
  }
  return null;
}

export async function listOrder(page: Page): Promise<string[]> {
  return page.locator("main section[aria-label]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
}

export async function center(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Element is not visible, so it has no position");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

/**
 * A real mouse drag in small steps. dnd-kit only starts after the pointer has moved a few
 * pixels, and needs intermediate moves to work out what it is over, so a one-jump drag
 * (Playwright's dragTo) is not enough.
 */
export async function mouseDrag(page: Page, from: Locator, to: { x: number; y: number }, opts: { release?: boolean } = {}) {
  const start = await center(from);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  const steps = 24;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(start.x + ((to.x - start.x) * i) / steps, start.y + ((to.y - start.y) * i) / steps);
  }
  // Let the drop target settle before releasing.
  await page.waitForTimeout(80);
  if (opts.release !== false) await page.mouse.up();
}

/** Where to drop to land on top of another locator (a little below its middle). */
export async function pointOn(locator: Locator, dy = 0) {
  const { x, y } = await center(locator);
  return { x, y: y + dy };
}

/** All status regions' text (the app's toast and dnd-kit's announcer both use role=status). */
export async function statusText(page: Page) {
  return (await page.getByRole("status").allTextContents()).join(" | ");
}
