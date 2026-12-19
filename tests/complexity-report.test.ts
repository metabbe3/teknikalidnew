import { test } from "vitest";
import assert from "node:assert/strict";
import { parseLizardCsv, summarizeComplexity } from "../scripts/lib/complexity-report.mjs";

// lizard --csv columns: CCN, NLOC, tokenCount, paramCount, length, name, file, shortName, signature, startLine, endLine
const csv = [
  "16,10,50,2,12,\"big@1-10@src/lib/a.ts\",\"src/lib/a.ts\",\"big\",\"big ( x , y )\",1,10",
  "3,2,4,0,2,\"tiny@1-2@src/domains/stock/b.ts\",\"src/domains/stock/b.ts\",\"tiny\",\"tiny ( )\",1,2",
  "40,5,9,1,5,\"(anonymous)@7-11@src/app/page.tsx\",\"src/app/page.tsx\",\"(anonymous)\",\"(anonymous)\",7,11",
  "15,5,9,1,5,\"edge@1-5@scripts/x.ts\",\"scripts/x.ts\",\"edge\",\"edge ( )\",1,5",
].join("\n");

test("parseLizardCsv: reads every row, keeps quoted signatures with commas intact", () => {
  const rows = parseLizardCsv(csv);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows[0], { ccn: 16, nloc: 10, name: "big", file: "src/lib/a.ts", signature: "big ( x , y )", start: 1, end: 10 });
  assert.equal(rows[2].name, "(anonymous)");
});

test("summarizeComplexity: counts functions strictly above the limit, groups by directory, ranks the worst", () => {
  const s = summarizeComplexity(csv, 15);
  assert.equal(s.total, 4);
  assert.equal(s.maxCcn, 40);
  assert.equal(s.over.length, 2); // 16 and 40; 15 is not above the limit
  assert.deepEqual(s.over.map((r: { ccn: number; dir: string }) => r.ccn), [40, 16]); // worst first
  assert.deepEqual(s.byDir, { "src/app": 1, "src/lib": 1 });
  assert.equal(s.over[0].dir, "src/app");
  assert.equal(s.over[1].dir, "src/lib");
  assert.equal(s.over[0].loc, "src/app/page.tsx:7-11");
});

test("summarizeComplexity: domains are grouped by sub-domain, scripts as one area", () => {
  const s = summarizeComplexity(csv, 0); // everything is "over" when the limit is 0
  const dirs = s.over.map((r: { ccn: number; dir: string }) => r.dir);
  assert.ok(dirs.includes("src/domains/stock"));
  assert.ok(dirs.includes("scripts"));
});
