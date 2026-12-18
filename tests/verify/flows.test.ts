/**
 * verify flows: facts from page text, from /api/market, and the cross-page comparison.
 *
 * Runner: npx tsx tests/verify/flows.test.ts  (node:test + assert)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { apiFacts, crossPage, pageFacts, type Pair } from "../../scripts/verify/lib/flows";

const G: Pair[] = [
  { ticker: "BBRI", change: "+7.32" },
  { ticker: "ASII", change: "+5.66" },
  { ticker: "ICBP", change: "+2.03" },
];
const L: Pair[] = [
  { ticker: "TLKM", change: "-1.34" },
  { ticker: "MBAP", change: "-0.62" },
];
const B = { naik: 4, turun: 2, stagnan: 0 };

/** The home page as text: header summary, hero cards, the movers list, the breadth strip. */
const HOME_HTML = [
  "<p>Top Gainer</p><p>BBRI</p><p>+</p><p>7,32</p><p>%</p>",
  "<p>ASII</p><p>+5,66%</p>",
  "<p>Top Loser</p><p>TLKM</p><p>−1,34%</p>",
  "<p>ICBP</p><p>+2,03%</p>",
  "<p>MBAP</p><p>-0,62%</p>",
  "<p>4</p><p>naik</p><p>2</p><p>turun</p><p>0</p><p>stagnan</p>",
].join("");

test("pageFacts turns a page into status, title, summary, ordered pairs and breadth", () => {
  const f = pageFacts(200, `<title>Home &amp; Co</title>${HOME_HTML}`);
  assert.equal(f.status, 200);
  assert.equal(f.title, "Home & Co");
  assert.deepEqual(f.pairs, [
    { ticker: "BBRI", change: "+7.32" },
    { ticker: "ASII", change: "+5.66" },
    { ticker: "TLKM", change: "-1.34" },
    { ticker: "ICBP", change: "+2.03" },
    { ticker: "MBAP", change: "-0.62" },
  ]);
  assert.deepEqual(f.gainers, G);
  assert.deepEqual(f.losers, L);
  assert.deepEqual(f.breadth, B);
  assert.deepEqual(f.topGainer, { ticker: "BBRI", change: "+7.32" });
  assert.deepEqual(f.topLoser, { ticker: "TLKM", change: "-1.34" });
  assert.equal(f.ihsg, null);
});

test("the IHSG index card is kept apart from the movers", () => {
  const f = pageFacts(200, "<p>IHSG</p><p>7.120,00</p><p>+</p><p>0,99</p><p>%</p><p>BBRI +7,32%</p>", new Set(["IHSG", "BBRI"]));
  assert.deepEqual(f.ihsg, { ticker: "IHSG", change: "+0.99" });
  assert.deepEqual(f.gainers, [{ ticker: "BBRI", change: "+7.32" }]);
});

test("a ticker showing two different numbers on one page is an error, not a silent pick", () => {
  assert.throws(() => pageFacts(200, "<p>BBRI</p><p>+7,32%</p><p>BBRI</p><p>+7,33%</p>"), /BBRI shows/);
});

test("apiFacts reads gainers, losers and breadth from the JSON", () => {
  const f = apiFacts(
    200,
    JSON.stringify({
      gainers: [{ ticker: "BBRI.JK", changePercent: 7.32 }, { ticker: "ASII.JK", changePercent: 5.66 }, { ticker: "ICBP.JK", changePercent: 2.03 }],
      losers: [{ ticker: "TLKM.JK", changePercent: -1.34 }, { ticker: "MBAP.JK", changePercent: -0.62 }],
      advancersCount: 4,
      declinersCount: 2,
      unchangedCount: 0,
      sectors: {},
    }),
  );
  assert.deepEqual(f.gainers, G);
  assert.deepEqual(f.losers, L);
  assert.deepEqual(f.breadth, B);
});

test("apiFacts on an error body gives empty facts, never a crash", () => {
  const f = apiFacts(503, '{"error":"unavailable"}');
  assert.deepEqual([f.gainers, f.losers, f.breadth], [[], [], { naik: null, turun: null, stagnan: null }]);
});

const home = () => pageFacts(200, HOME_HTML);
const stocks = () => pageFacts(200, HOME_HTML);
const asApi = (pairs: Pair[]) => pairs.map((p) => ({ ticker: `${p.ticker}.JK`, changePercent: Number(p.change) }));
const apiBody = (gainers = G, losers = L) => JSON.stringify({ gainers: asApi(gainers), losers: asApi(losers), advancersCount: 4, declinersCount: 2, unchangedCount: 0 });
const api = () => apiFacts(200, apiBody());
const EXPECTED = {
  movers: {
    gainers: [
      { ticker: "BBRI", changePercent: 7.32 },
      { ticker: "ASII", changePercent: 5.66 },
      { ticker: "ICBP", changePercent: 2.03 },
    ],
    losers: [
      { ticker: "TLKM", changePercent: -1.34 },
      { ticker: "MBAP", changePercent: -0.62 },
    ],
  },
  breadth: B,
};

test("cross-page: identical summaries, movers and breadth → no differences", () => {
  const r = crossPage(home(), stocks(), api(), EXPECTED);
  assert.equal(r.identical, true);
  assert.deepEqual(r.differences, []);
});

test("cross-page: a different Top Gainer number on /stocks is named", () => {
  const s = pageFacts(200, HOME_HTML.replace("+5,66%", "+5,65%").replace("<p>BBRI</p><p>+</p><p>7,32</p><p>%</p>", "<p>ASII</p><p>+5,65%</p>"));
  const r = crossPage(home(), s, api(), EXPECTED);
  assert.equal(r.identical, false);
  assert.ok(r.differences.includes("stocks: Top Gainer ASII +5.65 (api BBRI +7.32)"), r.differences.join("\n"));
});

test("cross-page: the same ticker with another number is named on both sides", () => {
  const a = apiFacts(200, apiBody([{ ticker: "BBRI", change: "+7.33" }, ...G.slice(1)]));
  const r = crossPage(home(), stocks(), a, EXPECTED);
  assert.ok(r.differences.includes("home: gainers: BBRI +7.32 (api +7.33)"), r.differences.join("\n"));
  assert.ok(r.differences.includes("dataset: gainers: BBRI +7.33 (expected +7.32)"), r.differences.join("\n"));
  assert.ok(r.differences.includes("home: Top Gainer BBRI +7.32 (api BBRI +7.33)"), r.differences.join("\n"));
});

test("cross-page: a changed order of the movers is named", () => {
  const h = pageFacts(200, HOME_HTML.replace("<p>ICBP</p><p>+2,03%</p>", "<p>ICBP</p><p>+5,00%</p>"));
  const r = crossPage(h, stocks(), api(), EXPECTED);
  assert.ok(r.differences.some((d) => d.startsWith("home: gainers")), r.differences.join("\n"));
});

test("cross-page: a breadth count that differs is named", () => {
  const s = pageFacts(200, HOME_HTML.replace("<p>4</p><p>naik</p>", "<p>3</p><p>naik</p>"));
  const r = crossPage(home(), s, api(), EXPECTED);
  assert.ok(r.differences.includes("stocks: breadth 3/2/0 (api 4/2/0)"), r.differences.join("\n"));
});

test("cross-page: numbers that do not match the dataset are named", () => {
  const expected = { ...EXPECTED, movers: { ...EXPECTED.movers, gainers: [{ ticker: "BBRI", changePercent: 7.5 }, EXPECTED.movers.gainers[1]!] } };
  const r = crossPage(home(), stocks(), api(), expected);
  assert.ok(r.differences.some((d) => d.startsWith("dataset:")), r.differences.join("\n"));
});
