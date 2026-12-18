/**
 * verify check: runs every rule in order, stops at the first one that does not
 * exit 0 and prints its tail. Exit 0 only when all rules passed.
 */
import { RULES, verdict, type Rule, type RuleResult } from "./rules";
import { runStep } from "./run";

const RULE_TIMEOUT_MS = 30 * 60_000;
const TAIL_LINES = 15;

export async function runRule(rule: Rule): Promise<RuleResult> {
  const r = await runStep(rule.command, { timeoutMs: RULE_TIMEOUT_MS });
  return { name: rule.name, code: r.code, signal: r.signal, seconds: r.seconds, tail: r.lines.slice(-TAIL_LINES) };
}

export function describe(result: RuleResult): string {
  const code = result.code === null ? `killed (${result.signal ?? "no exit code"})` : `exit ${result.code}`;
  return `${result.name}: ${code} in ${result.seconds.toFixed(1)}s`;
}

/** The rules and how each is run are parameters so the stop can be unit-tested without starting a real rule. */
export async function check(
  log: (line: string) => void = console.log,
  rules: readonly Rule[] = RULES,
  run: (rule: Rule) => Promise<RuleResult> = runRule,
): Promise<number> {
  const results: RuleResult[] = [];
  for (const rule of rules) {
    const result = await run(rule);
    results.push(result);
    log(describe(result));
    if (result.code !== 0) {
      log(result.tail.join("\n"));
      break;
    }
  }
  const { ok, broken } = verdict(results);
  log(ok ? `check: ${results.length} rules passed` : `check: FAIL — first broken rule: ${broken?.name ?? "none ran"}`);
  return ok ? 0 : 1;
}
