/**
 * verify flows: HTML → facts (pure fns, no I/O). Fixture lines are the
 * id-ID server output of the home page for the seeded dataset.
 *
 * Runner: npx tsx tests/verify/text.test.ts  (node:test + assert)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { extractBreadth, extractPairs, htmlToLines, normalizePercent, uniqueByTicker } from "../../scripts/verify/lib/text";

const LINES = [
  "Pasar Tutup — Data Sesi Terakhir",
  "IHSG",
  "7.120,00",
  "+",
  "0,99",
  "%",
  "4",
  "naik",
  "2",
  "turun",
  "0",
  "stagnan",
  "Top Gainer",
  "BBRI",
  "+",
  "7,32",
  "%",
  "Top Loser",
  "TLKM",
  "-",
  "1,34",
  "%",
  "BBRI",
  "Bank Rakyat Indonesia",
  "Rp4.400",
  "▲",
  "+7,32%",
  "RSI —",
  "Keuangan",
  "ASII",
  "Astra International",
  "Rp5.600",
  "▲",
  "+5,66%",
  "RSI —",
  "Industri",
  "BBRI",
  "+",
  "7,32",
  "%",
  "ASII",
  "+",
  "5,66",
  "%",
  "MBAP",
  "−",
  "1,23",
  "%",
];

test("htmlToLines drops scripts, svg, tags, entities and blank lines", () => {
  const html = "<h1>Top&nbsp;Gainer<!-- --></h1><script>self.__next_f.push([1,'\"BBRI\"'])</script><svg><path/></svg><p>a &amp; b</p>";
  assert.deepEqual(htmlToLines(html), ["Top Gainer", "a & b"]);
});

test("normalizePercent turns id-ID text into one canonical form", () => {
  assert.equal(normalizePercent("+7,32%"), "+7.32");
  assert.equal(normalizePercent("−1,34%"), "-1.34");
  assert.equal(normalizePercent("-<!-- -->1,34<!-- -->%"), "-1.34");
  assert.equal(normalizePercent("0,5%"), "+0.50");
  assert.equal(normalizePercent("12%"), "+12.00");
});

test("extractPairs finds ticker → change pairs in both layouts and keeps order", () => {
  const pairs = extractPairs(LINES);
  assert.deepEqual(pairs, [
    { ticker: "IHSG", change: "+0.99" },
    { ticker: "BBRI", change: "+7.32" },
    { ticker: "TLKM", change: "-1.34" },
    { ticker: "BBRI", change: "+7.32" },
    { ticker: "ASII", change: "+5.66" },
    { ticker: "BBRI", change: "+7.32" },
    { ticker: "ASII", change: "+5.66" },
    { ticker: "MBAP", change: "-1.23" },
  ]);
});

test("extractPairs ignores numbers that are not tickers and percentages far from a ticker", () => {
  assert.deepEqual(extractPairs(["956", "+ saham IDX", "12%", "Rp4.400", "RSI —", "0", "stagnan"]), []);
});

test("uniqueByTicker keeps the first pair per ticker and refuses contradictory numbers", () => {
  const first = uniqueByTicker(extractPairs(LINES));
  assert.deepEqual(first, [
    { ticker: "IHSG", change: "+0.99" },
    { ticker: "BBRI", change: "+7.32" },
    { ticker: "TLKM", change: "-1.34" },
    { ticker: "ASII", change: "+5.66" },
    { ticker: "MBAP", change: "-1.23" },
  ]);
  assert.throws(() => uniqueByTicker([{ ticker: "BBRI", change: "+7.32" }, { ticker: "BBRI", change: "+7.31" }]), /BBRI/);
});

test("extractBreadth reads the naik/turun/stagnan strip", () => {
  assert.deepEqual(extractBreadth(LINES), { naik: 4, turun: 2, stagnan: 0 });
  assert.deepEqual(extractBreadth(["no strip here"]), { naik: null, turun: null, stagnan: null });
});
