import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { card, openApp } from "./helpers";

// These run against `vite preview` of the production build, because the service worker, the
// offline behaviour and the security headers only exist there (not in the dev server).

const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as {
  headers: { source: string; headers: { key: string; value: string }[] }[];
};
/** The exact headers Vercel will send for every page, so the tests enforce the deployed policy. */
const siteHeaders = Object.fromEntries(
  vercel.headers.find((h) => h.source === "/(.*)")!.headers.map((h) => [h.key.toLowerCase(), h.value]),
);

async function enforceDeployedHeaders(page: Page) {
  await page.route("**/*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), ...siteHeaders } });
  });
}

test.describe("security headers", () => {
  test.use({ serviceWorkers: "block" }); // let the route handler see every request

  test("the app works under the deployed content-security-policy, with no violations", async ({ page }) => {
    const violations: string[] = [];
    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        (window as unknown as { __csp: string[] }).__csp ??= [];
        (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective}: ${e.blockedURI}`);
      });
    });
    await enforceDeployedHeaders(page);
    await openApp(page);

    // Exercise the parts most likely to trip a strict policy.
    await card(page, "Redesign dashboard empty states").click();
    await page.getByRole("button", { name: "Write", exact: true }).click();
    await page.getByRole("textbox", { name: "Description" }).fill("## Hi\n\n**bold** [link](https://example.com)");
    await page.getByRole("button", { name: "Preview", exact: true }).click(); // lazy-loaded Markdown chunk
    await expect(page.getByTestId("description-preview").locator("strong")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog", { name: "Command palette" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Board settings" }).click();
    await expect(page.getByRole("dialog", { name: "Board settings" })).toBeVisible();

    expect(await page.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? [])).toEqual([]);
    expect(violations).toEqual([]);
    expect(errors.filter((e) => /Content Security Policy|Refused to/i.test(e))).toEqual([]);
  });

  test("a backup file can still be downloaded under that policy", async ({ page }) => {
    await enforceDeployedHeaders(page);
    await openApp(page);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export JSON" }).click()]);
    expect(download.suggestedFilename()).toMatch(/^kanso-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const content = JSON.parse(readFileSync((await download.path())!, "utf8"));
    expect(content.boards[0].name).toBe("Website Redesign");
    expect(content.cards).toHaveLength(10);
  });

  test("the headers file sets the protections we rely on", () => {
    expect(siteHeaders["content-security-policy"]).toContain("default-src 'self'");
    expect(siteHeaders["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(siteHeaders["content-security-policy"]).not.toContain("unsafe-eval");
    expect(siteHeaders["x-content-type-options"]).toBe("nosniff");
    expect(siteHeaders["referrer-policy"]).toBe("no-referrer");
  });
});

test.describe("privacy", () => {
  test("every request goes to the app's own origin: no fonts, analytics or trackers", async ({ page, baseURL }) => {
    const hosts = new Set<string>();
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) hosts.add(new URL(r.url()).host);
    });
    await openApp(page);
    await page.getByRole("button", { name: "Board settings" }).click();
    await page.keyboard.press("Escape");
    await page.waitForLoadState("networkidle");
    expect([...hosts]).toEqual([new URL(baseURL!).host]);
  });

  test("Inter is served from the app itself and actually used", async ({ page }) => {
    await openApp(page);
    const state = await page.evaluate(async () => {
      await document.fonts.ready;
      return {
        loaded: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
        bodyFont: getComputedStyle(document.body).fontFamily,
      };
    });
    expect(state.loaded.some((f) => /Inter/.test(f))).toBe(true);
    expect(state.bodyFont).toContain("Inter Variable");
  });
});

test.describe("page details and installability", () => {
  test("has a real title, description, theme colour and icons", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Kanso/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /private kanban board/);
    await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("href", "/icon.svg");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/apple-touch-icon.png");
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  });

  test("the manifest is valid and every icon it lists loads at the size it claims", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest).toMatchObject({ name: "Kanso", display: "standalone", start_url: "/", scope: "/" });
    expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);

    for (const icon of manifest.icons as { src: string; sizes: string; type: string }[]) {
      const r = await request.get(icon.src);
      expect(r.ok(), icon.src).toBe(true);
      expect(r.headers()["content-type"]).toContain(icon.type.split("/")[1]);
      if (icon.type === "image/png") {
        const [w, h] = icon.sizes.split("x").map(Number);
        const bytes = await r.body();
        // A PNG starts with an 8-byte signature, then the IHDR chunk with big-endian width and height.
        expect(bytes.subarray(1, 4).toString("ascii"), `${icon.src} is a PNG`).toBe("PNG");
        expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], icon.src).toEqual([w, h]);
      }
    }
  });

  test("installs a service worker that takes control after the first load", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  });
});

test.describe("offline", () => {
  test("reopens with all your data after going offline, including the Markdown preview", async ({ page, context }) => {
    await openApp(page);
    // Make a change worth keeping, then let the service worker finish caching the app.
    await page.getByRole("button", { name: "Board settings" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Offline test board");
    await page.getByLabel("Name", { exact: true }).press("Enter");
    await page.keyboard.press("Escape");
    // Wait until the rename has really reached IndexedDB (a reload a few milliseconds after an edit
    // could beat the write; no person is that fast, but a test is).
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            new Promise<string[]>((resolve) => {
              const open = indexedDB.open("kanso");
              open.onsuccess = () => {
                const all = open.result.transaction("boards").objectStore("boards").getAll();
                all.onsuccess = () => {
                  open.result.close();
                  resolve(all.result.map((b: { name: string }) => b.name));
                };
              };
            }),
        ),
      )
      .toContain("Offline test board");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // now controlled by the service worker
    await expect(page.getByRole("region", { name: "Backlog" })).toBeVisible();
    await page.waitForTimeout(1500); // let precaching of the lazy chunk and fonts settle

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("region", { name: "Backlog" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Offline test board/ })).toBeVisible();

    // The lazily loaded Markdown renderer must also come from the cache.
    await card(page, "Redesign dashboard empty states").click();
    await page.getByRole("button", { name: "Write", exact: true }).click();
    await page.getByRole("textbox", { name: "Description" }).fill("Works **offline**");
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(page.getByTestId("description-preview").locator("strong")).toHaveText("offline");

    // Edits made offline are saved and survive another reload.
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(page.getByRole("button", { name: /Offline test board/ })).toBeVisible();
    await context.setOffline(false);
  });
});

test.describe("backups and reminders", () => {
  test("the reminder appears after a few days without a backup, and exporting clears it for good", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("kanso-welcome-dismissed", "1");
      if (!localStorage.getItem("kanso-first-seen")) {
        localStorage.setItem("kanso-first-seen", String(Date.now() - 5 * 86_400_000));
      }
    });
    await page.goto("/");
    const banner = page.getByRole("region", { name: "Backup reminder" });
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("You haven't saved a backup yet");

    const [download] = await Promise.all([page.waitForEvent("download"), banner.getByRole("button", { name: "Export backup" }).click()]);
    expect(download.suggestedFilename()).toMatch(/kanso-backup-/);
    await expect(banner).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole("region", { name: "Backlog" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Backup reminder" })).toHaveCount(0);
  });

  test("'Remind me in 3 days' hides it, and it stays hidden after a reload", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("kanso-welcome-dismissed", "1");
      if (!localStorage.getItem("kanso-first-seen")) localStorage.setItem("kanso-first-seen", String(Date.now() - 5 * 86_400_000));
    });
    await page.goto("/");
    await page.getByRole("button", { name: /Remind me in 3 days/ }).click();
    await expect(page.getByRole("region", { name: "Backup reminder" })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("region", { name: "Backlog" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Backup reminder" })).toHaveCount(0);
  });

  test("Data & backup shows the real storage status and lets you export and restore", async ({ page }) => {
    await openApp(page);
    await page.keyboard.press("Control+k");
    await page.getByRole("combobox", { name: /Type a command/ }).fill("data");
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Data & backup" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("backup-status")).toContainText("You haven't saved a backup yet");
    // Chromium answers truthfully either way; what matters is that one of the honest states shows.
    await expect(dialog.getByText(/Protected\.|Not protected\.|doesn't say whether/)).toBeVisible();

    const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: "Export backup now" }).click()]);
    await expect(dialog.getByTestId("backup-status")).toContainText("today");

    // Restore: change something, then bring the backup back through the real file picker.
    const saved = await download.path();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Options for list Done" }).click();
    await page.getByRole("button", { name: "Archive list" }).click();
    await expect(page.getByRole("region", { name: "Done" })).toHaveCount(0);

    page.once("dialog", (d) => void d.accept()); // the "replace everything?" confirmation
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Import JSON" }).click()]);
    await chooser.setFiles(saved!);
    await expect(page.getByRole("region", { name: "Done" })).toBeVisible();
  });
});
