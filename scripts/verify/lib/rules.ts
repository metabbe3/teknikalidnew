/**
 * verify check: the rules, in CI order (.github/workflows/ci.yml), then every flow.
 * The first rule that does not exit 0 is named; check exits non-zero.
 */
export interface Rule {
  name: string;
  command: string[]; // run from the repo root with the tool's own environment
}

export interface RuleResult {
  name: string;
  code: number | null; // null when the process was killed
  signal: NodeJS.Signals | null;
  seconds: number;
  tail: string[]; // last output lines, shown on failure
}

export const RULES: readonly Rule[] = [
  { name: "prisma validate", command: ["npx", "prisma", "validate"] },
  { name: "prisma generate", command: ["npx", "prisma", "generate"] },
  { name: "tsc", command: ["npx", "tsc", "--noEmit"] },
  { name: "lint", command: ["npm", "run", "lint"] },
  { name: "unit tests", command: ["npm", "test"] },
  { name: "build", command: ["npm", "run", "build"] },
  // every flow, twice, each on its own app server over a freshly seeded local database
  { name: "flow home", command: ["node", "--import", "tsx", "scripts/verify/main.ts", "run", "home"] },
  { name: "flow stocks", command: ["node", "--import", "tsx", "scripts/verify/main.ts", "run", "stocks"] },
  { name: "flow api-market", command: ["node", "--import", "tsx", "scripts/verify/main.ts", "run", "api-market"] },
  { name: "flow cross-page", command: ["node", "--import", "tsx", "scripts/verify/main.ts", "run", "cross-page"] },
];

export function verdict(results: readonly RuleResult[]): { ok: boolean; broken: RuleResult | null } {
  if (results.length === 0) return { ok: false, broken: null };
  const broken = results.find((r) => r.code !== 0);
  return { ok: broken === undefined, broken: broken ?? null };
}
