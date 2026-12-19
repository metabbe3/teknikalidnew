#!/usr/bin/env node
// Complexity gate + report: lizard over the production scope (scripts/lib/scope.mjs).
// Usage: npm run complexity            (or: node scripts/complexity-report.mjs [--max 15] [--top 40])
// Writes coverage/complexity.csv and coverage/complexity-summary.md.
// Exit 0 when no function is above the limit, 1 otherwise (and names the worst offenders).
// lizard binary: $LIZARD_BIN, else `lizard` on PATH, else `uvx --from lizard lizard` (uv tool install lizard).
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { MAX_CCN, renderComplexityReport, summarizeComplexity } from "./lib/complexity-report.mjs";
import { SCOPE_TARGETS } from "./lib/scope.mjs";

const args = process.argv.slice(2);
const maxIdx = args.indexOf("--max");
const maxCcn = maxIdx >= 0 ? Number(args[maxIdx + 1]) : MAX_CCN;
const topIdx = args.indexOf("--top");
const topN = topIdx >= 0 ? Number(args[topIdx + 1]) : 40;

mkdirSync("coverage", { recursive: true });
const csvPath = "coverage/complexity.csv";
const lizard = resolveLizard();
const run = spawnSync(lizard.cmd, [...lizard.args, "--csv", "-o", csvPath, ...SCOPE_TARGETS], { encoding: "utf8" });
if (run.error || run.status !== 0) {
  console.error(`lizard failed (${lizard.cmd} ${lizard.args.join(" ")}): ${run.error?.message ?? run.stderr}`);
  process.exit(2);
}

const summary = summarizeComplexity(readFileSync(csvPath, "utf8"), maxCcn);
const report = renderComplexityReport(summary, maxCcn, topN);
writeFileSync("coverage/complexity-summary.md", report);
console.log(report);

if (summary.over.length > 0) {
  console.error(`FAIL: ${summary.over.length} function(s) have cyclomatic complexity above ${maxCcn} (max ${summary.maxCcn}). Report: coverage/complexity-summary.md`);
  process.exit(1);
}
console.log(`OK: no function above ${maxCcn} over ${summary.total} functions.`);

function resolveLizard() {
  if (process.env.LIZARD_BIN) return { cmd: process.env.LIZARD_BIN, args: [] };
  const direct = spawnSync("lizard", ["--version"], { encoding: "utf8" });
  if (direct.status === 0) return { cmd: "lizard", args: [] };
  return { cmd: "uvx", args: ["--from", "lizard", "lizard"] };
}
