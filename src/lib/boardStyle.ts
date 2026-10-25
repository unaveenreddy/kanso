import type { CSSProperties } from "react";
import { MAX_TINT_PCT } from "../data/presets";
import type { Board } from "../types";

/**
 * Canvas behind the lists. The colour is capped at MAX_TINT_PCT so text sitting directly on
 * it keeps 4.5:1 contrast (guarded by src/test/contrast.test.ts). No colour or "none" means
 * the plain themed canvas.
 */
export function boardCanvasStyle(board: Pick<Board, "color" | "background"> | undefined): CSSProperties | undefined {
  if (!board?.color || !board.background || board.background === "none") return undefined;
  const tint = `color-mix(in srgb, ${board.color} ${MAX_TINT_PCT}%, var(--color-canvas))`;
  return board.background === "tint"
    ? { background: tint }
    : { background: `linear-gradient(160deg, ${tint}, var(--color-canvas) 75%)` };
}
