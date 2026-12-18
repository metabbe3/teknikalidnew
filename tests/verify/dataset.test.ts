/**
 * verify seed data: the fixed dataset must be the same on every call, machine
 * and platform (fixed seed, fixed clock, sorted output).
 *
 * Runner: npx tsx tests/verify/dataset.test.ts  (node:test + assert)
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  FIXED_NOW_ISO,
  ILLIQUID_TICKER,
  INDEX_TICKER,
  buildDataset,
  datasetDigest,
  expectedMovers,
  lastSessionChanges,
  tradingSessions,
  type Dataset,
} from "../../scripts/verify/lib/dataset";

const ds = buildDataset();

test("the fixed clock is a Friday evening in Jakarta, after the IDX close", () => {
  const d = new Date(FIXED_NOW_ISO);
  assert.equal(d.toISOString(), "2026-12-18T13:00:00.000Z");
  assert.equal(d.getUTCDay(), 5);
});

test("trading sessions are the weekdays ending on the fixed date, oldest first", () => {
  const s = tradingSessions(new Date(FIXED_NOW_ISO), 5);
  assert.deepEqual(s, ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
  for (const d of s) assert.notEqual(new Date(d + "T00:00:00Z").getUTCDay(), 0);
  for (const d of s) assert.notEqual(new Date(d + "T00:00:00Z").getUTCDay(), 6);
});

test("same input, same dataset: two builds are identical", () => {
  assert.deepEqual(buildDataset(), ds);
  assert.equal(datasetDigest(buildDataset()), datasetDigest(ds));
});

test("a different seed gives a different dataset", () => {
  assert.notEqual(datasetDigest(buildDataset(ds.seed + 1)), datasetDigest(ds));
});

test("the dataset digest is pinned (update only with the dataset, and say why)", () => {
  assert.equal(datasetDigest(ds), "d102ae2c7a4fa4f0ec511034707587ef7e5ba9ab8f565bdca141ae9f81e5e6c8");
});

test("stocks are sorted by ticker and ids are explicit", () => {
  const tickers = ds.stocks.map((s) => s.ticker);
  assert.deepEqual(tickers, [...tickers].sort());
  assert.equal(new Set(tickers).size, tickers.length);
  assert.ok(tickers.includes(INDEX_TICKER));
  assert.ok(tickers.includes(ILLIQUID_TICKER));
  ds.stocks.forEach((s, i) => assert.equal(s.id, i + 1));
});

test("every stock has a price row for every session, ids in a fixed order", () => {
  const dates = new Set(ds.prices.map((p) => p.date));
  assert.deepEqual([...dates].sort(), ds.sessions);
  assert.equal(ds.prices.length, ds.stocks.length * ds.sessions.length);
  ds.prices.forEach((p, i) => assert.equal(p.id, i + 1));
});

test("prices are positive, on an IDX tick, and high >= low", () => {
  for (const p of ds.prices) {
    assert.ok(p.open > 0 && p.high > 0 && p.low > 0 && p.close > 0);
    assert.ok(p.high >= Math.max(p.open, p.close));
    assert.ok(p.low <= Math.min(p.open, p.close));
    assert.ok(Number.isInteger(p.close));
    assert.ok(p.volume >= 0);
  }
});

test("the last session has at least 3 liquid gainers and 2 liquid losers", () => {
  const ch = lastSessionChanges(ds);
  assert.ok(ch.filter((c) => c.changePercent > 0).length >= 3, "gainers");
  assert.ok(ch.filter((c) => c.changePercent < 0).length >= 2, "losers");
  assert.ok(!ch.some((c) => c.ticker === ILLIQUID_TICKER), "illiquid stock is not a mover");
  assert.ok(!ch.some((c) => c.ticker === INDEX_TICKER), "index is not a mover");
});

test("the illiquid stock stays under the mover volume floor on every session", () => {
  const id = ds.stocks.find((s) => s.ticker === ILLIQUID_TICKER)?.id;
  const rows = ds.prices.filter((p) => p.stockId === id);
  assert.equal(rows.length, ds.sessions.length);
  for (const r of rows) assert.ok(r.volume < 1_000_000);
});

test("every liquid stock trades above the floor on every session", () => {
  for (const s of ds.stocks) {
    if (s.ticker === ILLIQUID_TICKER || s.ticker === INDEX_TICKER) continue;
    for (const p of ds.prices.filter((x) => x.stockId === s.id)) assert.ok(p.volume >= 1_000_000, s.ticker);
  }
});

test("indicators exist for every liquid stock on the last session only", () => {
  const last = ds.sessions.at(-1);
  assert.equal(ds.indicators.length, ds.stocks.length - 2);
  for (const i of ds.indicators) {
    assert.equal(i.date, last);
    assert.equal(i.interval, "1d");
    assert.ok(i.rsi14 === null || (i.rsi14 >= 0 && i.rsi14 <= 100));
  }
  assert.ok(ds.indicators.some((i) => i.rsi14 !== null && i.rsi14 < 30), "one oversold row");
});

test("expectedMovers: gainers are only positive changes and losers only negative ones, even with fewer than five on a side", () => {
  for (const c of expectedMovers(ds).gainers) assert.ok(c.changePercent > 0, c.ticker);
  for (const c of expectedMovers(ds).losers) assert.ok(c.changePercent < 0, c.ticker);
  // the same dataset with every liquid stock flat on the last session, except ANTM +5% and BBRI -2%
  const [prev, last] = ds.sessions.slice(-2);
  const tickerOf = (id: number) => ds.stocks.find((s) => s.id === id)!.ticker;
  const closeOn = (ticker: string, date: string) => {
    const id = ds.stocks.find((s) => s.ticker === ticker)!.id;
    return ds.prices.find((p) => p.stockId === id && p.date === date)!.close;
  };
  const flatClose: Record<string, number> = {};
  for (const s of ds.stocks) flatClose[s.ticker] = closeOn(s.ticker, prev!);
  flatClose["ANTM.JK"] = Math.round(flatClose["ANTM.JK"]! * 1.05);
  flatClose["BBRI.JK"] = Math.round(flatClose["BBRI.JK"]! * 0.98);
  const flat: Dataset = {
    ...ds,
    prices: ds.prices.map((p) => {
      if (p.date !== last) return p;
      const c = flatClose[tickerOf(p.stockId)]!;
      return { ...p, open: c, high: c, low: c, close: c, adjClose: c };
    }),
  };
  const m = expectedMovers(flat);
  assert.deepEqual(m.gainers.map((g) => g.ticker), ["ANTM"]);
  assert.deepEqual(m.losers.map((l) => l.ticker), ["BBRI"]);
});
