import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLOR_PRESETS, MAX_TINT_PCT } from "../data/presets";
import { MEMBER_COLORS, defaultLabels } from "../data/seed";

// Guards the colour tokens in src/index.css: every text/background pairing the UI uses
// must meet WCAG AA (4.5:1 for text). Edit the tokens, and this tells you if you broke it.

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");

const tokens = (block: RegExp): Record<string, string> => {
  const body = css.match(block)?.[1] ?? "";
  return Object.fromEntries([...body.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
};
const chipVar = (block: RegExp, name: string) => css.match(block)?.[1].match(new RegExp(`--${name}:\\s*([^;\\s]+)`))?.[1] ?? "";

const lightBlock = /@theme\s*\{([\s\S]*?)\n\}/;
const darkBlock = /:root\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/;
const rootBlock = /:root\s*\{\s*color-scheme: light;([\s\S]*?)\n\}/;

const light = tokens(lightBlock);
const dark = { ...light, ...tokens(darkBlock) };

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const channel = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]: RGB) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const mix = (a: RGB, b: RGB, pctA: number): RGB =>
  a.map((v, i) => Math.round((v * pctA) / 100 + (b[i] * (100 - pctA)) / 100)) as RGB;

const WHITE: RGB = [255, 255, 255];

const textPairs: [string, string][] = [
  ["ink", "surface"],
  ["ink-2", "surface"],
  ["muted", "surface"],
  ["muted", "surface-2"],
  ["muted", "canvas"],
  ["faint", "surface"],
  ["faint", "surface-2"],
  ["faint", "canvas"],
  ["ink", "primary-soft"],
  ["ink-2", "primary-soft"],
  ["ink", "warn-soft"],
  ["ink-2", "warn-soft"],
  ["link", "warn-soft"],
  ["link", "surface"],
  ["link", "surface-2"],
  ["link", "primary-soft"],
  ["danger", "danger-soft"],
  ["danger", "surface"],
  ["warn", "warn-soft"],
  ["warn", "surface-2"],
];

describe.each([
  { name: "light", t: light, chipBase: "#ffffff", chipInk: "#000000", mixOf: () => parseFloat(chipVar(rootBlock, "chip-mix")) },
  { name: "dark", t: dark, chipBase: "#18181b", chipInk: "#ffffff", mixOf: () => parseFloat(chipVar(darkBlock, "chip-mix")) },
])("$name theme colour contrast", ({ t, chipBase, chipInk, mixOf }) => {
  it.each(textPairs)("%s text on %s is at least 4.5:1", (fg, bg) => {
    expect(contrast(rgb(t[fg]), rgb(t[bg]))).toBeGreaterThanOrEqual(4.5);
  });

  it("white button text is at least 4.5:1 on primary and primary-hover", () => {
    expect(contrast(WHITE, rgb(t.primary))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(WHITE, rgb(t["primary-hover"]))).toBeGreaterThanOrEqual(4.5);
  });

  it("the primary colour is at least 3:1 against the surface when used as an icon", () => {
    expect(contrast(rgb(t.primary), rgb(t.surface))).toBeGreaterThanOrEqual(3);
  });

  it("every default label chip is at least 4.5:1", () => {
    const pct = mixOf();
    expect(pct).toBeGreaterThan(0);
    for (const { name, color } of defaultLabels()) {
      const bg = mix(rgb(color), rgb(chipBase), 13);
      const fg = mix(rgb(color), rgb(chipInk), pct);
      expect(contrast(fg, bg), `${name} chip`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe.each([
  { name: "light", t: light, chipBase: "#ffffff", chipInk: "#000000", mixOf: () => parseFloat(chipVar(rootBlock, "chip-mix")) },
  { name: "dark", t: dark, chipBase: "#18181b", chipInk: "#ffffff", mixOf: () => parseFloat(chipVar(darkBlock, "chip-mix")) },
])("$name theme: every selectable preset colour", ({ t, chipBase, chipInk, mixOf }) => {
  it.each(COLOR_PRESETS.map((c) => [c.name, c.value]))("label chip in %s is at least 4.5:1", (_name, value) => {
    const bg = mix(rgb(value), rgb(chipBase), 13);
    const fg = mix(rgb(value), rgb(chipInk), mixOf());
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(COLOR_PRESETS.map((c) => [c.name, c.value]))(
    "text sitting directly on a %s board background is at least 4.5:1",
    (_name, value) => {
      const canvas = rgb(t.canvas);
      const tint = mix(rgb(value), canvas, MAX_TINT_PCT);
      for (const token of ["ink", "ink-2", "muted", "faint"]) {
        expect(contrast(rgb(t[token]), tint), `${token} on tint`).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});

describe("member avatar colours", () => {
  it.each(MEMBER_COLORS)("white initials on %s are at least 4.5:1", (color) => {
    expect(contrast(WHITE, rgb(color))).toBeGreaterThanOrEqual(4.5);
  });
});
