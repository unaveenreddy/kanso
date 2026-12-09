/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// "/" on Vercel; GitHub Pages serves the app from /kanso/, so its build sets BASE_PATH=/kanso/.
const base = process.env.BASE_PATH ?? "/";

// GitHub Pages can't send the security headers in vercel.json, so production builds also carry
// the content-security-policy as a meta tag (frame-ancestors only works as a header).
const csp =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";

export default defineConfig({
  base,
  plugins: [
    {
      name: "kanso-csp-meta",
      apply: "build",
      transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: csp }, injectTo: "head-prepend" }],
    },
    {
      name: "kanso-referrer-meta",
      apply: "build",
      transformIndexHtml: () => [{ tag: "meta", attrs: { name: "referrer", content: "no-referrer" }, injectTo: "head-prepend" }],
    },
    react(),
    tailwindcss(),
    VitePWA({
      // We register the service worker ourselves (src/main.tsx) so a new version can offer
      // a "Reload" message in the app instead of swapping code under you mid-task.
      registerType: "prompt",
      injectRegister: false,
      manifest: {
        name: "Kanso",
        short_name: "Kanso",
        description: "A fast, private kanban board for your day-to-day tasks. Everything stays on your device.",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#ffffff",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "icon.svg", sizes: "any", type: "image/svg+xml" },
        ],
      },
      workbox: {
        // Everything the app needs, including the lazy Markdown chunk and the fonts, so it opens offline.
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,webmanifest}"],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: "node", // component tests opt in with `// @vitest-environment jsdom`
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
  },
});
