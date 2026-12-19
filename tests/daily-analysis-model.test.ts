// T-034 (merge of main dd3c02d8): daily-analysis-block renders its JSX inside a try/catch
// (26x react-hooks/error-boundaries). The fix moves the data loading + facts into
// loadDailyAnalysisModel(), which keeps the catch (query error or timeout -> log + null);
// the component renders the model without a try around JSX (rendering errors were never
// caught by that try anyway — the rule's point). Written BEFORE the refactor.
//   red   (no such export)        -> merge/daily-analysis-model-red.txt
//   green after the refactor      -> merge/daily-analysis-model-green.txt
//   mutation: catch removed -> "query error" test fails (merge/daily-analysis-model-mutation.txt)
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const q = vi.hoisted(() => ({ queryRaw: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: q.queryRaw } }));

import {
  loadDailyAnalysisModel,
  resetDailyAnalysisErrorThrottle,
} from "../src/components/stock/daily-analysis-block";

const DAY = 86_400_000;
const iso = (msAgo: number) => new Date(Date.now() - msAgo);

function indicatorRow(daysAgo: number, overrides: Record<string, unknown> = {}) {
  return {
    date: iso(daysAgo * DAY),
    signalScore: 0.42,
    signalLabel: null,
    rsi14: 50,
    smaCrossSignal: null,
    emaCrossSignal: "bullish",
    isGorengan: false,
    ...overrides,
  };
}

/** 21 sessions: the latest has 2x the volume of the 20 before it, close +5% vs prevClose. */
function priceRows() {
  return Array.from({ length: 21 }, (_, i) => ({
    date: iso(i * DAY),
    close: 1050,
    prevClose: i === 0 ? 1000 : 1050,
    volume: i === 0 ? 2_000_000 : 1_000_000,
  }));
}

let err: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetDailyAnalysisErrorThrottle();
  q.queryRaw.mockReset();
  err = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => err.mockRestore());

describe("loadDailyAnalysisModel (daily-analysis-block)", () => {
  it("fresh indicator + prices -> the facts the block renders", async () => {
    q.queryRaw
      .mockResolvedValueOnce([indicatorRow(1), indicatorRow(2, { emaCrossSignal: null })])
      .mockResolvedValueOnce(priceRows());

    const m = await loadDailyAnalysisModel("BBCA.JK"); // stripJk is case-sensitive, the page passes the canonical ticker

    expect(m).not.toBeNull();
    expect(m!.clean).toBe("BBCA");
    expect(m!.verdictLine).toEqual(expect.any(String));
    expect(m!.verdictLine!.length).toBeGreaterThan(10);
    expect(m!.scoreFormatted).toBe("+0,42");
    expect(m!.labelText).toBe("Netral");
    expect(m!.crossFact).toMatch(/^EMA 12 melintas ke atas EMA 26/);
    expect(m!.volumeFact).toMatch(/\(2,0x di atas rata-rata 20 sesi/);
    expect(m!.asOf).toEqual(expect.any(String));
    expect(m!.asOf.length).toBeGreaterThan(0);
    expect(Array.isArray(m!.topAnomalies)).toBe(true);
    expect(m!.topAnomalies!.length).toBeLessThanOrEqual(2);
    expect(JSON.stringify(m!.faqJsonLd)).toContain("BBCA"); // FaqPageJsonLd object, not a string
    expect(q.queryRaw).toHaveBeenCalledTimes(2);
    expect(err).not.toHaveBeenCalled();
  });

  it("a computation error (a null price row) -> the loader's own catch: null and one throttled log, not a throw", async () => {
    q.queryRaw
      .mockResolvedValueOnce([indicatorRow(1), indicatorRow(2)])
      .mockResolvedValueOnce([...priceRows().slice(0, 20), null]); // reduce() reads .volume of null

    expect(await loadDailyAnalysisModel("BBCA.JK")).toBeNull();
    expect(err).toHaveBeenCalledTimes(1);
    expect(String(err.mock.calls[0][0])).toContain("[DailyAnalysisBlock] DB error or timeout (BBCA.JK)"); // the loader's catch logs the raw ticker
    expect(String(err.mock.calls[0][0])).toContain("volume");
  });

  it("a query error -> null and one throttled console.error naming the ticker (not a throw)", async () => {
    q.queryRaw.mockRejectedValueOnce(new Error("boom"));

    const m = await loadDailyAnalysisModel("BBCA.JK");

    expect(m).toBeNull();
    expect(err).toHaveBeenCalledTimes(1);
    expect(String(err.mock.calls[0][0])).toContain("[DailyAnalysisBlock]");
    expect(String(err.mock.calls[0][0])).toContain("(BBCA)");
    expect(String(err.mock.calls[0][0])).toContain("boom");
  });

  it("no indicator row -> null, nothing logged", async () => {
    q.queryRaw.mockResolvedValueOnce([]);

    expect(await loadDailyAnalysisModel("BBCA.JK")).toBeNull();
    expect(q.queryRaw).toHaveBeenCalledTimes(1);
    expect(err).not.toHaveBeenCalled();
  });

  it("indicator older than 5 days -> null (stale is silent)", async () => {
    q.queryRaw.mockResolvedValueOnce([indicatorRow(10), indicatorRow(11)]);

    expect(await loadDailyAnalysisModel("BBCA.JK")).toBeNull();
    expect(err).not.toHaveBeenCalled();
  });
});
