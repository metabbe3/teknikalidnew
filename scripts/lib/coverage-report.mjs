// Per-area coverage table from a coverage-summary.json (istanbul or v8, produced by `npm run coverage`).
// Pure functions only; the CLI wrapper is scripts/coverage-by-area.mjs. Unit tests: tests/coverage-report.test.ts.

export const METRICS = ["lines", "statements", "branches", "functions"];

/** Map an absolute file path to its reporting area (relative to `root`). */
export function areaOf(file, root) {
  const p = relativePath(root, file);
  if (p.startsWith("src/domains/")) return "src/domains/" + p.split("/")[2];
  if (p.startsWith("src/")) {
    const parts = p.split("/");
    return parts.length === 2 ? p : parts.slice(0, 2).join("/");
  }
  return "scripts";
}

function relativePath(root, file) {
  const r = root.replaceAll("\\", "/").replace(/\/+$/, "");
  let p = file.replaceAll("\\", "/");
  if (p.startsWith(r + "/")) p = p.slice(r.length + 1);
  else p = p.replace(/^.*?\/(src|scripts)\//, "$1/");
  return p;
}

/** Sum covered/total per area. `summary.total` is kept as is (the tool's own total). Returns {area: {metric: {covered,total}}, total}. */
export function summarizeAreas(summary, root) {
  const areas = new Map();
  for (const [file, cov] of Object.entries(summary)) {
    if (file === "total") continue;
    const key = areaOf(file, root);
    if (!areas.has(key)) areas.set(key, Object.fromEntries(METRICS.map((m) => [m, { covered: 0, total: 0 }])));
    const a = areas.get(key);
    for (const m of METRICS) {
      a[m].covered += cov[m].covered;
      a[m].total += cov[m].total;
    }
  }
  const sorted = [...areas.entries()].sort((x, y) => y[1].lines.total - x[1].lines.total);
  return Object.fromEntries(sorted);
}

function pct(m) {
  return m.total ? ((100 * m.covered) / m.total).toFixed(2).padStart(6) : "   n/a";
}
const cell = (m) => `${pct(m)}% (${m.covered}/${m.total})`;

/** Markdown table: one row per area (largest first) plus the tool's TOTAL row. */
export function renderTable(summary, root) {
  const areas = summarizeAreas(summary, root);
  const rows = Object.entries(areas).map(([name, a]) => `| ${name} | ${cell(a.lines)} | ${cell(a.statements)} | ${cell(a.branches)} | ${cell(a.functions)} |`);
  const t = summary.total;
  return [
    `| Area | Lines | Statements | Branches | Functions |`,
    `|---|---|---|---|---|`,
    ...rows,
    `| **TOTAL** | ${cell(t.lines)} | ${cell(t.statements)} | ${cell(t.branches)} | ${cell(t.functions)} |`,
  ].join("\n");
}
