// Colours and icons users can choose from. Free-form colours are deliberately not offered:
// every entry here is checked by src/test/contrast.test.ts so label chips and board tints
// stay readable in both themes.

export const COLOR_PRESETS = [
  { id: "red", name: "Red", value: "#ef4444" },
  { id: "orange", name: "Orange", value: "#f97316" },
  { id: "amber", name: "Amber", value: "#f59e0b" },
  { id: "lime", name: "Lime", value: "#84cc16" },
  { id: "green", name: "Green", value: "#22c55e" },
  { id: "emerald", name: "Emerald", value: "#10b981" },
  { id: "teal", name: "Teal", value: "#14b8a6" },
  { id: "sky", name: "Sky", value: "#0ea5e9" },
  { id: "blue", name: "Blue", value: "#3b82f6" },
  { id: "indigo", name: "Indigo", value: "#6366f1" },
  { id: "violet", name: "Violet", value: "#8b5cf6" },
  { id: "pink", name: "Pink", value: "#ec4899" },
  { id: "slate", name: "Slate", value: "#64748b" },
] as const;

export const colorName = (value: string) => COLOR_PRESETS.find((c) => c.value === value)?.name ?? "Custom colour";

export const BOARD_ICON_KEYS = [
  "columns",
  "folder",
  "rocket",
  "megaphone",
  "palette",
  "code",
  "book",
  "target",
  "home",
  "heart",
  "zap",
  "users",
] as const;
export type BoardIconKey = (typeof BOARD_ICON_KEYS)[number];

export const BOARD_BACKGROUNDS = [
  { id: "none", name: "None" },
  { id: "tint", name: "Soft tint" },
  { id: "gradient", name: "Gradient" },
] as const;
export type BoardBackground = (typeof BOARD_BACKGROUNDS)[number]["id"];

/** Most of the board colour that may show through the canvas behind the lists (percent). */
export const MAX_TINT_PCT = 8;

export const LABEL_NAME_MAX = 24;
