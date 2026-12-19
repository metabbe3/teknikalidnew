/**
 * T-034 — pure tooltip positioning for the chart components (see tests/chart-tooltip.test.ts
 * for the criteria). `width` is the measured container width from ResizeObserver state;
 * null falls back to the layout default the components rendered with before (candlestick 400,
 * normalized overlay 600).
 */

/** Left edge for a cursor-following tooltip: 12px right of the cursor, clamped inside the container. */
export function clampTooltipLeft(cursorX: number, width: number | null, defaultWidth = 400): number {
  const w = width ?? defaultWidth;
  return Math.max(Math.min(cursorX + 12, w - 200), 0);
}

/** True when the cursor is within the ~200px tooltip card of the right edge (flip to the left). */
export function isTooltipOnLeft(cursorX: number, width: number | null, defaultWidth = 600): boolean {
  const w = width ?? defaultWidth;
  return cursorX > w - 200;
}
