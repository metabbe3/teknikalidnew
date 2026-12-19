import { describe, it } from "node:test";
import assert from "node:assert";
import { marketEngine } from "../src/lib/market-engine";

const row = (ticker: string, changePercent: number) => ({ ticker, changePercent });

describe("marketEngine.movers — filtered by the sign of the change before top-n", () => {
  it("lists only falling stocks as losers when fewer than five fall (no 0.00% stock under Top Loser)", () => {
    const rows = [row("A", 5), row("B", 3), row("C", 0), row("D", -2), row("E", 0.25), row("F", 1), row("G", 0), row("H", 1.5), row("I", 2)];
    const { gainers, losers } = marketEngine.movers(rows, 5);
    assert.deepStrictEqual(losers.map((r) => r.ticker), ["D"]);
    assert.deepStrictEqual(gainers.map((r) => r.ticker), ["A", "B", "I", "H", "F"]);
    for (const g of gainers) assert.ok(g.changePercent > 0, `${g.ticker} is not a gainer`);
    for (const l of losers) assert.ok(l.changePercent < 0, `${l.ticker} is not a loser`);
  });

  it("with five or more on both sides the lists are the same as top-n over every row", () => {
    const rows = [row("A", 5), row("B", 4), row("C", 3), row("D", 2), row("E", 1), row("F", 0.5), row("G", 0), row("H", -0.5), row("I", -1), row("J", -2), row("K", -3), row("L", -4), row("M", -5)];
    const { gainers, losers } = marketEngine.movers(rows, 5);
    assert.deepStrictEqual(gainers, [...rows].sort((a, b) => b.changePercent - a.changePercent).slice(0, 5));
    assert.deepStrictEqual(losers, [...rows].sort((a, b) => a.changePercent - b.changePercent).slice(0, 5));
  });

  it("excludeOverlap keeps a ticker out of the losers when it is also a gainer", () => {
    const rows = [row("A", 5), row("A", -3), row("B", -1), row("C", -2), row("D", -4), row("E", -5), row("F", -6)];
    const { gainers, losers } = marketEngine.movers(rows, 5, { excludeOverlap: true });
    assert.deepStrictEqual(gainers.map((r) => r.ticker), ["A"]);
    assert.deepStrictEqual(losers.map((r) => r.ticker), ["F", "E", "D", "C", "B"]);
  });
});

describe("marketEngine.movers — P6 boundaries", () => {
  it("exactly n falling stocks gives exactly n losers, worst first", () => {
    const rows = [row("A", 1), row("B", -1), row("C", -2), row("D", -3), row("E", -4), row("F", -5), row("Z", 0)];
    assert.deepStrictEqual(marketEngine.movers(rows, 5).losers.map((r) => r.ticker), ["F", "E", "D", "C", "B"]);
  });
  it("n minus one falling stocks gives n minus one losers", () => {
    const rows = [row("B", -1), row("C", -2), row("D", -3), row("E", -4), row("Z", 0)];
    assert.strictEqual(marketEngine.movers(rows, 5).losers.length, 4);
  });
  it("only zero-change rows gives empty gainers and losers", () => {
    assert.deepStrictEqual(marketEngine.movers([row("Z", 0), row("Y", 0)], 5), { gainers: [], losers: [] });
  });
  it("a NaN row is in neither list and does not disturb the others", () => {
    const rows = [row("N", NaN), row("A", 2), row("B", -2), row("C", -1)];
    const { gainers, losers } = marketEngine.movers(rows, 5);
    assert.deepStrictEqual(gainers.map((r) => r.ticker), ["A"]);
    assert.deepStrictEqual(losers.map((r) => r.ticker), ["B", "C"]);
  });
});
