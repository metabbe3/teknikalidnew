/**
 * T-034 — tooltip positioning helpers for the lightweight-charts components.
 *
 * react-hooks/refs forbids reading containerRef.current during render, so the
 * charts keep the measured container width in state (fed by their existing
 * ResizeObserver) and position the tooltip with these pure helpers. `width`
 * falls back to the layout default the components used before (400 / 600) for
 * the first paint before the observer fires.
 *
 * Runner: npx vitest run tests/chart-tooltip.test.ts
 */
import { describe, it, expect } from "vitest";
import { clampTooltipLeft, isTooltipOnLeft } from "@/lib/chart-tooltip";

describe("clampTooltipLeft", () => {
  it("places the tooltip 12px right of the cursor when there is room", () => {
    expect(clampTooltipLeft(100, 1200)).toBe(112);
  });

  it("clamps so the ~200px card stays inside the container", () => {
    expect(clampTooltipLeft(1100, 1200)).toBe(1000);
  });

  it("uses the layout default width before the ResizeObserver fires", () => {
    expect(clampTooltipLeft(100, null)).toBe(112);
    expect(clampTooltipLeft(500, null)).toBe(200); // 400 - 200
  });

  it("never returns a negative left edge on very narrow containers", () => {
    expect(clampTooltipLeft(10, 100)).toBe(0);
  });
});

describe("isTooltipOnLeft", () => {
  it("is true when the cursor sits within 200px of the right edge", () => {
    expect(isTooltipOnLeft(1100, 1200)).toBe(true);
  });

  it("is false when there is room on the right", () => {
    expect(isTooltipOnLeft(800, 1200)).toBe(false);
  });

  it("uses the layout default width before the ResizeObserver fires", () => {
    expect(isTooltipOnLeft(450, null)).toBe(true); // 600 - 200
    expect(isTooltipOnLeft(300, null)).toBe(false);
  });
});
