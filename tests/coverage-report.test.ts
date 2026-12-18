import { test } from "vitest";
import assert from "node:assert/strict";
import { areaOf, summarizeAreas, renderTable } from "../scripts/lib/coverage-report.mjs";

const metric = (covered: number, total: number) => ({ covered, total, pct: total ? (100 * covered) / total : 0 });

test("areaOf: groups files into reporting areas", () => {
  const root = "/repo";
  assert.equal(areaOf("/repo/src/lib/utils.ts", root), "src/lib");
  assert.equal(areaOf("/repo/src/lib/seo/x.ts", root), "src/lib");
  assert.equal(areaOf("/repo/src/app/(public)/page.tsx", root), "src/app");
  assert.equal(areaOf("/repo/src/domains/stock/market-snapshot.service.ts", root), "src/domains/stock");
  assert.equal(areaOf("/repo/src/domains/article/a/b.ts", root), "src/domains/article");
  assert.equal(areaOf("/repo/src/hooks/use-x.ts", root), "src/hooks");
  assert.equal(areaOf("/repo/src/proxy.ts", root), "src/proxy.ts");
  assert.equal(areaOf("/repo/scripts/seed-articles.ts", root), "scripts");
  assert.equal(areaOf("/repo/scripts/lib/run.ts", root), "scripts");
});

test("summarizeAreas: sums covered/total per area and keeps the tool's total row", () => {
  const root = "/repo";
  const summary = {
    "/repo/src/lib/a.ts": { lines: metric(10, 20), statements: metric(1, 1), branches: metric(0, 2), functions: metric(0, 1) },
    "/repo/src/lib/b.ts": { lines: metric(5, 10), statements: metric(0, 1), branches: metric(2, 2), functions: metric(1, 1) },
    "/repo/src/app/page.tsx": { lines: metric(0, 4), statements: metric(0, 4), branches: metric(0, 4), functions: metric(0, 4) },
    total: { lines: metric(15, 34), statements: metric(1, 6), branches: metric(2, 8), functions: metric(1, 6) },
  };
  const areas = summarizeAreas(summary, root);
  assert.deepEqual(Object.keys(areas), ["src/lib", "src/app"]); // biggest first
  assert.deepEqual(areas["src/lib"].lines, { covered: 15, total: 30 });
  assert.deepEqual(areas["src/lib"].branches, { covered: 2, total: 4 });
  assert.deepEqual(areas["src/app"].functions, { covered: 0, total: 4 });
});

test("renderTable: one row per area plus TOTAL, with percentages to two decimals", () => {
  const root = "/repo";
  const summary = {
    "/repo/src/lib/a.ts": { lines: metric(1, 3), statements: metric(1, 3), branches: metric(0, 0), functions: metric(0, 1) },
    total: { lines: metric(1, 3), statements: metric(1, 3), branches: metric(0, 0), functions: metric(0, 1) },
  };
  const table = renderTable(summary, root);
  const lines = table.split("\n");
  assert.equal(lines[0], "| Area | Lines | Statements | Branches | Functions |");
  assert.equal(lines.length, 4); // header, separator, one row per area (src/lib only), TOTAL
  assert.ok(lines[2].startsWith("| src/lib |  33.33% (1/3) |  33.33% (1/3) |    n/a% (0/0) |   0.00% (0/1) |"), lines[2]);
  assert.ok(lines[3].startsWith("| **TOTAL** |  33.33% (1/3) |"), lines[3]);
});
