import { defineConfig, devices } from "@playwright/test";

// Uses the Microsoft Edge that ships with Windows (`channel: "msedge"`), so no separate
// browser download is needed. On another machine, install Chrome or Edge, or change the
// channel to "chrome", or run `npx playwright install chromium` and remove `channel`.
const PORT = 5199;
const PROD_PORT = 5198;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "msedge",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", testMatch: /(drag|a11y)\.spec\.ts/, use: { ...devices["Desktop Chrome"], channel: "msedge" } },
    { name: "phone", testMatch: /touch\.spec\.ts/, use: { ...devices["Pixel 7"], channel: "msedge" } },
    {
      name: "tablet",
      testMatch: /touch-tablet\.spec\.ts/,
      use: { ...devices["Pixel 7"], channel: "msedge", viewport: { width: 1000, height: 700 } },
    },
    // The real production build (service worker, offline, security headers), not the dev server.
    {
      name: "production",
      testMatch: /production\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], channel: "msedge", baseURL: `http://localhost:${PROD_PORT}` },
    },
  ],
  webServer: [
    {
      command: `npm run dev -- --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: `npm run build && npm run preview -- --port ${PROD_PORT} --strictPort`,
      url: `http://localhost:${PROD_PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
