// Complexity summary over lizard's CSV output. Pure functions; CLI wrapper: scripts/complexity-report.mjs.
// Unit tests: tests/complexity-report.test.ts
import { SCOPE_TARGETS, COMPLEXITY_EXCLUDE_PATTERNS } from "./scope.mjs";

export const MAX_CCN = 15;

/** lizard --csv columns: CCN, NLOC, tokenCount, paramCount, length, name, file, shortName, signature, startLine, endLine */
export function parseLizardCsv(text) {
  return text
    .split("\n")
    .filter((l) => l.trim().length > 0)
    .map((line) => {
      const f = splitCsvLine(line);
      return {
        ccn: Number(f[0]),
        nloc: Number(f[1]),
        name: f[7],
        file: f[6],
        signature: f[8],
        start: Number(f[9]),
        end: Number(f[10]),
      };
    });
}

/** Splits one CSV line; fields may be quoted with " and contain commas; "" is a literal quote. */
function splitCsvLine(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else quoted = false;
      } else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

/** Reporting area of a repo-relative file path (same grouping as the coverage table). */
export function dirOf(file) {
  const p = file.replaceAll("\\", "/");
  if (p.startsWith("src/domains/")) return "src/domains/" + p.split("/")[2];
  if (p.startsWith("src/")) {
    const parts = p.split("/");
    return parts.length === 2 ? p : parts.slice(0, 2).join("/");
  }
  return "scripts";
}

export function isExcluded(file) {
  const p = file.replaceAll("\\", "/");
  return COMPLEXITY_EXCLUDE_PATTERNS.some((re) => re.test(p));
}

/** Functions strictly above `maxCcn`. Worst first; ties by location for a stable report. */
export function summarizeComplexity(csvText, maxCcn = MAX_CCN) {
  const rows = parseLizardCsv(csvText).filter((r) => !isExcluded(r.file));
  const over = rows
    .filter((r) => r.ccn > maxCcn)
    .map((r) => ({ ...r, dir: dirOf(r.file), loc: `${r.file}:${r.start}-${r.end}` }))
    .sort((a, b) => b.ccn - a.ccn || a.loc.localeCompare(b.loc));
  const byDir = {};
  for (const r of over) byDir[r.dir] = (byDir[r.dir] ?? 0) + 1;
  return {
    total: rows.length,
    maxCcn: rows.reduce((m, r) => Math.max(m, r.ccn), 0),
    over,
    byDir,
  };
}

/** Markdown summary (header line, counts by directory, worst N functions). */
export function renderComplexityReport(s, maxCcn = MAX_CCN, topN = 40) {
  const lines = [
    `# Cyclomatic complexity (lizard, max allowed ${maxCcn})`,
    "",
    `- Scope: ${SCOPE_TARGETS.join(", ")} (tests, generated code, config and type declarations excluded)`,
    `- Functions measured: **${s.total}**; above ${maxCcn}: **${s.over.length}**; max CCN **${s.maxCcn}**`,
    `- Above ${maxCcn} by directory: ${Object.entries(s.byDir)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k} ${v}`)
      .join(", ") || "none"}`,
    "",
    `## Worst ${Math.min(topN, s.over.length)} functions`,
    "",
    "| CCN | Function | File | Lines |",
    "|---|---|---|---|",
    ...s.over.slice(0, topN).map((r) => `| ${r.ccn} | \`${r.name}\` | ${r.file} | ${r.start}-${r.end} |`),
    "",
  ];
  return lines.join("\n");
}
