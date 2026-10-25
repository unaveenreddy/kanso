// Renders public/icon.svg into the PNG icons the web manifest and iOS need.
// Run with:  node scripts/make-icons.mjs
// Uses the Microsoft Edge that ships with Windows (same as the Playwright tests).
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const svg = readFileSync(resolve(root, "public/icon.svg"), "utf8");

// Maskable icons are cropped by the OS into a circle/squircle, so the artwork must live inside
// the central 80% "safe zone" and the background must fill the whole square.
const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#2563eb"/>
  <g transform="translate(256 256) scale(0.72) translate(-256 -256)" fill="#ffffff">
    <rect x="132" y="252" width="56" height="120" rx="12"/>
    <rect x="228" y="140" width="56" height="232" rx="12"/>
    <rect x="324" y="204" width="56" height="168" rx="12"/>
  </g>
</svg>`;

const jobs = [
  { file: "icon-192.png", size: 192, source: svg },
  { file: "icon-512.png", size: 512, source: svg },
  { file: "icon-maskable-512.png", size: 512, source: maskableSvg },
  // iOS draws its own rounded corners, so give it a full-bleed square.
  { file: "apple-touch-icon.png", size: 180, source: maskableSvg.replace("scale(0.72)", "scale(0.84)") },
  { file: "favicon-32.png", size: 32, source: svg },
];

mkdirSync(resolve(root, "public"), { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage();
for (const { file, size, source } of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${source}`,
  );
  await page.screenshot({ path: resolve(root, "public", file), omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  console.log(`wrote public/${file} (${size}x${size})`);
}
await browser.close();
