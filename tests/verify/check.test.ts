/**
 * verify check: check() stops at the first broken rule, shows its tail and names it.
 *
 * Runner: npx tsx tests/verify/check.test.ts  (node:test + assert)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { check } from "../../scripts/verify/lib/check";
import type { Rule, RuleResult } from "../../scripts/verify/lib/rules";

const rule = (name: string): Rule => ({ name, command: ["true"] });
const result = (name: string, code: number, tail: string[] = []): RuleResult => ({ name, code, signal: null, seconds: 0.5, tail });

test("check stops at the first broken rule: later rules never run, its tail is shown and it is named", async () => {
  const rules = [rule("a"), rule("b"), rule("c")];
  const ran: string[] = [];
  const run = async (r: Rule): Promise<RuleResult> => {
    ran.push(r.name);
    return r.name === "b" ? result("b", 1, ["src/x.ts(1,1): error TS2322"]) : result(r.name, 0);
  };
  const lines: string[] = [];
  const code = await check((l) => lines.push(l), rules, run);
  assert.equal(code, 1);
  assert.deepEqual(ran, ["a", "b"]);
  assert.deepEqual(lines, ["a: exit 0 in 0.5s", "b: exit 1 in 0.5s", "src/x.ts(1,1): error TS2322", "check: FAIL — first broken rule: b"]);
});

test("check runs every rule and exits 0 when all pass", async () => {
  const run = async (r: Rule): Promise<RuleResult> => result(r.name, 0);
  const lines: string[] = [];
  assert.equal(await check((l) => lines.push(l), [rule("a"), rule("b")], run), 0);
  assert.deepEqual(lines, ["a: exit 0 in 0.5s", "b: exit 0 in 0.5s", "check: 2 rules passed"]);
});

test("a killed rule (no exit code) is the broken one and check exits 1", async () => {
  const run = async (r: Rule): Promise<RuleResult> => ({ name: r.name, code: null, signal: "SIGKILL", seconds: 1, tail: [] });
  const lines: string[] = [];
  assert.equal(await check((l) => lines.push(l), [rule("build")], run), 1);
  assert.equal(lines.at(-1), "check: FAIL — first broken rule: build");
});
