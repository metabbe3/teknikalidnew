/**
 * T-034 — time helpers used by components flagged by react-hooks/purity (Date.now during render).
 *
 * Criteria: each helper takes an explicit `now` (defaulting to the current time at the call
 * boundary in src/lib/time.ts), so components never call Date.now() during render and tests
 * can pin the clock.
 *
 * Runner: npx vitest run tests/time.test.ts
 */
import { describe, it, expect } from "vitest";
import {
  dayIndexUtc,
  isFutureWeek,
  isStaleRun,
  isoDaysAgo,
  isoToday,
  snapshotAgeDays,
} from "@/lib/time";

const T0 = Date.parse("2026-12-19T09:00:00.000Z"); // Sat 19 Dec 2026 16:00 WIB

describe("dayIndexUtc", () => {
  it("counts whole UTC days since the epoch", () => {
    expect(dayIndexUtc(T0)).toBe(Math.floor(T0 / 86_400_000));
  });

  it("is stable within a UTC day and steps across midnight", () => {
    const before = dayIndexUtc(Date.parse("2026-12-19T23:59:59.000Z"));
    const after = dayIndexUtc(Date.parse("2026-12-20T00:00:00.000Z"));
    expect(after).toBe(before + 1);
  });

  it("accepts an explicit clock (no hidden Date.now in tests)", () => {
    expect(dayIndexUtc(0)).toBe(0);
  });
});

describe("snapshotAgeDays", () => {
  it("floors the age of a snapshot to whole days", () => {
    const snapshot = new Date(T0 - 3 * 86_400_000 - 60_000); // 3 days + 1 min old
    expect(snapshotAgeDays(snapshot, T0)).toBe(3);
  });

  it("is 0 for a snapshot taken in the same day", () => {
    expect(snapshotAgeDays(new Date(T0 - 3_600_000), T0)).toBe(0);
  });

  it("is negative for a future snapshot (caller decides how to treat it)", () => {
    expect(snapshotAgeDays(new Date(T0 + 86_400_000), T0)).toBe(-1);
  });
});

describe("isFutureWeek", () => {
  it("rejects a Monday strictly after now", () => {
    const monday = new Date(T0 + 86_400_000);
    expect(isFutureWeek(monday, T0)).toBe(true);
  });

  it("accepts a Monday at or before now (same instant is not future)", () => {
    expect(isFutureWeek(new Date(T0), T0)).toBe(false);
    expect(isFutureWeek(new Date(T0 - 7 * 86_400_000), T0)).toBe(false);
  });
});

describe("isStaleRun", () => {
  const THRESHOLD = 3 * 60 * 60 * 1000; // 3h, agent-hub's STALE_THRESHOLD_MS

  it("is stale when the last run is older than the threshold", () => {
    expect(isStaleRun(new Date(T0 - THRESHOLD - 1).toISOString(), THRESHOLD, T0)).toBe(true);
  });

  it("is fresh at exactly the threshold", () => {
    expect(isStaleRun(new Date(T0 - THRESHOLD).toISOString(), THRESHOLD, T0)).toBe(false);
  });

  it("is never stale without a last run", () => {
    expect(isStaleRun(null, THRESHOLD, T0)).toBe(false);
  });
});

describe("isoDaysAgo / isoToday", () => {
  it("formats N days back as YYYY-MM-DD UTC", () => {
    expect(isoDaysAgo(30, T0)).toBe("2026-11-19");
    expect(isoDaysAgo(0, T0)).toBe("2026-12-19");
  });

  it("isoToday equals isoDaysAgo(0)", () => {
    expect(isoToday(T0)).toBe(isoDaysAgo(0, T0));
  });
});
