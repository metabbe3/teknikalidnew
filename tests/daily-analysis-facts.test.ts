// T-034: criteria tests for the facts loadDailyAnalysisModel() builds in daily-analysis-block
// (score line, cross fact, volume fact, the stale and unparsable-date exits). Written BEFORE
// the CCN split of that function (owner rule: cyclomatic complexity at most 15) and run green
// on the unsplit code first, so they prove the split changes no behaviour:
//   green on 2f67b297, before the split -> merge/facts-before-split.txt
//   green after the split              -> merge/facts-after-split.txt
// Rerun: npx vitest run tests/daily-analysis-facts.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const q = vi.hoisted(() => ({ queryRaw: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: q.queryRaw } }));

import {
  loadDailyAnalysisModel,
  resetDailyAnalysisErrorThrottle,
} from "../src/components/stock/daily-analysis-block";
import { formatVolume } from "../src/lib/utils";
import { safeJsonLd } from "../src/lib/safe-json-ld";

const DAY = 86_400_000;
const iso = (msAgo: number) => new Date(Date.now() - msAgo);

function indicatorRow(overrides: Record<string, unknown> = {}) {
  return {
    date: iso(DAY),
    signalScore: 0.42,
    signalLabel: null,
    rsi14: 50,
    smaCrossSignal: null,
    emaCrossSignal: null,
    isGorengan: false,
    ...overrides,
  };
}

/**
 * Sessions newest first. The latest one takes `latest` (volume 2.000.000, close 1050 vs
 * prevClose 1000 unless set); every session before it is 1.000.000 @ 1050, so the 20-session
 * mean volume is 1.000.000 and a latest volume of X gives the ratio X / 1.000.000.
 */
function priceRows(latest: { volume?: number | null } = {}, sessions = 21) {
  return Array.from({ length: sessions }, (_, i) =>
    i === 0
      ? {
          date: iso(0),
          close: 1050,
          prevClose: 1000,
          volume: latest.volume === undefined ? 2_000_000 : latest.volume,
        }
      : { date: iso(i * DAY), close: 1050, prevClose: 1050, volume: 1_000_000 },
  );
}

async function load(
  indicatorOverrides: Record<string, unknown> = {},
  latest: { volume?: number | null } = {},
  sessions = 21,
) {
  q.queryRaw
    .mockResolvedValueOnce([indicatorRow(indicatorOverrides)])
    .mockResolvedValueOnce(priceRows(latest, sessions));
  return loadDailyAnalysisModel("BBCA.JK");
}

let err: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetDailyAnalysisErrorThrottle();
  q.queryRaw.mockReset();
  err = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => err.mockRestore());

describe("loadDailyAnalysisModel facts (daily-analysis-block)", () => {
  it("a golden cross outranks a bearish EMA and gives the Golden Cross line", async () => {
    const m = await load({ smaCrossSignal: "golden_cross", emaCrossSignal: "bearish" });
    expect(m!.crossFact).toBe(
      "Terbentuk Golden Cross (SMA 50 memotong ke atas SMA 200) — indikasi tren jangka menengah menguat",
    );
  });

  it("a death cross gives the Death Cross line", async () => {
    const m = await load({ smaCrossSignal: "death_cross" });
    expect(m!.crossFact).toBe(
      "Terbentuk Death Cross (SMA 50 memotong ke bawah SMA 200) — indikasi tren jangka menengah melemah",
    );
  });

  it("a bearish EMA with no SMA cross gives the EMA-down line", async () => {
    const m = await load({ emaCrossSignal: "bearish" });
    expect(m!.crossFact).toBe("EMA 12 melintas ke bawah EMA 26 — momentum jangka pendek melemah");
  });

  it("no cross at all gives the neutral line", async () => {
    const m = await load();
    expect(m!.crossFact).toBe("Posisi moving average netral tanpa sinyal cross baru");
  });

  it("score: negative prints with a comma and no sign prefix, coloured bearish", async () => {
    const m = await load({ signalScore: -0.5 });
    expect(m!.scoreFormatted).toBe("-0,50");
    expect(m!.scoreColor).toBe("text-bearish font-semibold");
  });

  it("score: +0,10 is inside the neutral band", async () => {
    const m = await load({ signalScore: 0.1 });
    expect(m!.scoreFormatted).toBe("+0,10");
    expect(m!.scoreColor).toBe("text-text-secondary font-semibold");
  });

  it("score: zero prints +0,00 and stays neutral", async () => {
    const m = await load({ signalScore: 0 });
    expect(m!.scoreFormatted).toBe("+0,00");
    expect(m!.scoreColor).toBe("text-text-secondary font-semibold");
  });

  it("score: 0,42 prints +0,42, coloured bullish", async () => {
    const m = await load();
    expect(m!.scoreFormatted).toBe("+0,42");
    expect(m!.scoreColor).toBe("text-bullish font-semibold");
  });

  it("score: null prints an em dash with the neutral colour; the model is still built", async () => {
    const m = await load({ signalScore: null });
    expect(m).not.toBeNull();
    expect(m!.scoreFormatted).toBe("—");
    expect(m!.scoreColor).toBe("text-text-secondary font-semibold");
  });

  it("volume: 2x the mean reads as high interest (2,0x di atas rata-rata)", async () => {
    const m = await load({}, { volume: 2_000_000 });
    expect(m!.volumeFact).toBe(
      `${formatVolume(2_000_000)} (2,0x di atas rata-rata 20 sesi — minat transaksi tinggi)`,
    );
  });

  it("volume: exactly 1,2x is the lower edge of 'di atas'", async () => {
    const m = await load({}, { volume: 1_200_000 });
    expect(m!.volumeFact).toMatch(/\(1,2x di atas rata-rata 20 sesi — minat transaksi tinggi\)$/);
  });

  it("volume: exactly 0,8x is the upper edge of 'di bawah'", async () => {
    const m = await load({}, { volume: 800_000 });
    expect(m!.volumeFact).toMatch(/\(0,8x di bawah rata-rata 20 sesi — perdagangan relatif sepi\)$/);
  });

  it("volume: 0,5x reads as quiet (di bawah rata-rata)", async () => {
    const m = await load({}, { volume: 500_000 });
    expect(m!.volumeFact).toBe(
      `${formatVolume(500_000)} (0,5x di bawah rata-rata 20 sesi — perdagangan relatif sepi)`,
    );
  });

  it("volume: 1,0x reads as normal", async () => {
    const m = await load({}, { volume: 1_000_000 });
    expect(m!.volumeFact).toBe(
      `${formatVolume(1_000_000)} (1,0x rata-rata 20 sesi — volume normal)`,
    );
  });

  it("volume: a null volume on the latest session reads as no data", async () => {
    const m = await load({}, { volume: null });
    expect(m!.volumeFact).toBe("Data volume perdagangan belum tersedia");
  });

  it("volume: one session only has no mean, so the volume prints bare", async () => {
    const m = await load({}, {}, 1);
    expect(m!.volumeFact).toBe(`${formatVolume(2_000_000)} lembar`);
  });

  it("the FAQ facts carry the same cross and volume lines", async () => {
    const m = await load({ emaCrossSignal: "bullish" }, { volume: 500_000 });
    const faq = JSON.stringify(m!.faqJsonLd);
    expect(faq).toContain(`Moving Average: ${m!.crossFact}`);
    expect(faq).toContain(`Volume: ${m!.volumeFact}`);
    // the serialized script is built inside the loader (inside its catch), the JSX only prints it
    expect(m!.faqJsonLdHtml).toBe(safeJsonLd(m!.faqJsonLd));
  });

  it("an indicator 5 days and one minute old is stale: null, nothing logged", async () => {
    const m = await load({ date: iso(5 * DAY + 60_000) });
    expect(m).toBeNull();
    expect(err).not.toHaveBeenCalled();
  });

  it("an indicator 5 days minus one minute old is not stale", async () => {
    const m = await load({ date: iso(5 * DAY - 60_000) });
    expect(m).not.toBeNull();
    expect(err).not.toHaveBeenCalled();
  });

  it("an unparsable date is stale: null, nothing logged", async () => {
    const m = await load({ date: "not-a-date" });
    expect(m).toBeNull();
    expect(err).not.toHaveBeenCalled();
  });
});
