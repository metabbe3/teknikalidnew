#!/usr/bin/env node
// Per-area coverage table from coverage/coverage-summary.json (produced by `npm run coverage`).
// Usage: npm run coverage:report   (or: node scripts/coverage-by-area.mjs [coverage-summary.json] [--md out.md])
// Always exit 0: it is a report, not a gate. Gates live in vitest.config.ts (coverage.thresholds).
import { readFileSync, writeFileSync } from "node:fs";
import { renderTable } from "./lib/coverage-report.mjs";

const args = process.argv.slice(2);
const mdIdx = args.indexOf("--md");
const mdOut = mdIdx >= 0 ? args[mdIdx + 1] : null;
const positional = args.filter((a, i) => !a.startsWith("--") && i !== mdIdx + 1);
const file = positional[0] ?? "coverage/coverage-summary.json";

const summary = JSON.parse(readFileSync(file, "utf8"));
const table = renderTable(summary, process.cwd());
console.log(table);
if (mdOut) writeFileSync(mdOut, table + "\n");
