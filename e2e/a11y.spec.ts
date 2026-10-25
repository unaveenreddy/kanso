import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { card, column, openApp, pickRadio } from "./helpers";

// Runs axe-core (WCAG 2.0/2.1/2.2 A and AA, plus best-practice rules) on every screen and dialog.
// It finds roughly a third of real problems, so passing is necessary, not sufficient: see
// docs/accessibility-and-devices.md for the manual checks that still apply.

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

async function scan(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = violations.map(
    (v) => `${v.id} (${v.impact}) x${v.nodes.length}: ${v.nodes[0].target.join(" ")} — ${v.nodes[0].failureSummary?.split("\n")[1]?.trim() ?? v.help}`,
  );
  expect(summary, `axe violations on: ${where}`).toEqual([]);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("kanso-theme", t), theme);
      await openApp(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    });

    test("board and list view", async ({ page }) => {
      await scan(page, "board");
      await page.getByRole("button", { name: /^List$/ }).click();
      await expect(page.getByRole("table")).toBeVisible();
      await scan(page, "list view");
    });

    test("welcome banner", async ({ browser }) => {
      // A fresh visitor: no "welcome dismissed" flag.
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.addInitScript((t) => localStorage.setItem("kanso-theme", t), theme);
      await openApp(page, { welcome: true });
      await expect(page.getByRole("region", { name: "Welcome to Kanso" })).toBeVisible();
      await scan(page, "welcome banner");
      await context.close();
    });

    test("card drawer with a Markdown description, preview and write modes", async ({ page }) => {
      await card(page, "Redesign dashboard empty states").click();
      await page.getByRole("button", { name: "Write", exact: true }).click();
      await page.getByRole("textbox", { name: "Description" }).fill("## Plan\n\nSome **bold** text with a [link](https://example.com).\n\n- one\n- [x] done");
      await scan(page, "drawer, write mode");
      await page.getByRole("button", { name: "Preview", exact: true }).click();
      await expect(page.getByTestId("description-preview").locator("strong")).toBeVisible();
      await scan(page, "drawer, markdown preview");
    });

    test("command palette, shortcuts, archived and labels dialogs", async ({ page }) => {
      await page.keyboard.press("Control+k");
      await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible();
      await scan(page, "command palette");
      await page.keyboard.press("Escape");

      await page.keyboard.press("?");
      await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
      await scan(page, "shortcuts dialog");
      await page.keyboard.press("Escape");

      // Archive a card and a list so the Archived dialog has both sections.
      await card(page, "Pricing page hero copy").click();
      await page.getByRole("button", { name: "Archive card" }).click();
      await page.getByRole("button", { name: "Options for list Done" }).click();
      await page.getByRole("button", { name: "Archive list" }).click();
      await scan(page, "board with a toast showing");
      await page.getByRole("button", { name: /^Archived \(/ }).click();
      await expect(page.getByRole("dialog", { name: "Archived" })).toBeVisible();
      await scan(page, "archived dialog");
      await page.keyboard.press("Escape");

      await card(page, "Redesign dashboard empty states").click();
      await page.getByRole("button", { name: "Edit labels" }).click();
      await expect(page.getByRole("dialog", { name: /Labels on/ })).toBeVisible();
      await scan(page, "labels dialog");
    });

    test("board settings, board picker with archived boards", async ({ page }) => {
      await page.getByRole("button", { name: "Board settings" }).click();
      await pickRadio(page, "Rocket");
      await pickRadio(page, "Blue");
      await pickRadio(page, "Gradient");
      await scan(page, "board settings (colour, icon, gradient chosen)");
      await page.keyboard.press("Escape");
      await scan(page, "board with a coloured gradient background");

      // A second board, archived, so the picker shows its Archived boards section.
      await page.getByRole("button", { name: /Website Redesign/ }).click();
      await page.getByLabel("New board name").fill("Old board");
      await page.getByRole("button", { name: "Create" }).click();
      await page.getByRole("button", { name: "Board settings" }).click();
      await page.getByRole("button", { name: "Archive board" }).click();
      await page.getByRole("button", { name: /Website Redesign/ }).click();
      await page.getByText("Archived boards (1)").click();
      await scan(page, "board picker with archived boards open");
    });

    test("list options (block mode), collapsed list, empty board", async ({ page }) => {
      await page.getByRole("button", { name: "Options for list In Review" }).click();
      await page.getByLabel("Card limit").fill("2");
      await page.getByLabel("Card limit").press("Enter");
      await page.getByRole("radio", { name: "Don’t allow more cards" }).check();
      await scan(page, "list options popover, block mode");
      await page.getByRole("button", { name: "Collapse list" }).click();
      await scan(page, "collapsed list strip over its limit");

      for (const name of ["Backlog", "In Progress", "Done"]) {
        await page.getByRole("button", { name: `Options for list ${name}` }).click();
        await page.getByRole("button", { name: "Archive list" }).click();
      }
      await page.getByRole("button", { name: "Expand list In Review" }).click();
      await page.getByRole("button", { name: "Options for list In Review" }).click();
      await page.getByRole("button", { name: "Archive list" }).click();
      await expect(page.getByRole("heading", { name: "This board has no lists yet" })).toBeVisible();
      await scan(page, "empty board with archived lists to restore");
    });

    test("backup reminder and the Data & backup dialog", async ({ page }) => {
      await page.evaluate(() => localStorage.setItem("kanso-first-seen", String(Date.now() - 5 * 86_400_000)));
      await page.reload();
      const banner = page.getByRole("region", { name: "Backup reminder" });
      await expect(banner).toBeVisible();
      await scan(page, "backup reminder banner");
      await banner.getByRole("button", { name: "Details" }).click();
      await expect(page.getByRole("dialog", { name: "Data & backup" })).toBeVisible();
      await scan(page, "Data & backup dialog");
    });

    test("a blocked drop shows an accessible message", async ({ page }) => {
      await page.getByRole("button", { name: "Options for list In Review" }).click();
      await page.getByLabel("Card limit").fill("2");
      await page.getByLabel("Card limit").press("Enter");
      await page.getByRole("radio", { name: "Don’t allow more cards" }).check();
      await page.keyboard.press("Escape");
      await column(page, "In Review").getByRole("button", { name: "Add card" }).click();
      await page.getByPlaceholder("Card title…").fill("Too many");
      await page.getByPlaceholder("Card title…").press("Enter");
      await expect(page.getByRole("status").filter({ hasText: /full/ })).toBeVisible();
      await scan(page, "board with a 'list is full' message");
    });
  });
}

test.describe("phone width", () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await openApp(page);
  });

  test("main screens and the new dialogs fit and pass axe", async ({ page }) => {
    await scan(page, "phone board");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    await page.getByRole("button", { name: "Board settings" }).click();
    await expect(page.getByRole("dialog", { name: "Board settings" })).toBeVisible();
    await scan(page, "phone board settings");
    await page.keyboard.press("Escape");

    await card(page, "Redesign dashboard empty states").click();
    await page.getByRole("button", { name: "Edit labels" }).click();
    await expect(page.getByRole("dialog", { name: /Labels on/ })).toBeVisible();
    await scan(page, "phone labels dialog");
    const box = await page.getByRole("dialog", { name: /Labels on/ }).boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Options for list Backlog" }).click();
    const pop = await page.getByRole("group", { name: "Options for Backlog" }).boundingBox();
    expect(pop!.x).toBeGreaterThanOrEqual(0);
    expect(pop!.x + pop!.width).toBeLessThanOrEqual(375);
    await scan(page, "phone list options");
  });
});
