/**
 * verify check: rule order, verdict; local-DB guard; canonical JSON + sha256.
 *
 * Runner: npx tsx tests/verify/gate.test.ts  (node:test + assert)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { RULES, verdict, type RuleResult } from "../../scripts/verify/lib/rules";
import { isLoopbackUrl } from "../../scripts/verify/lib/local-db";
import { canonicalJson, sha256Hex } from "../../scripts/verify/lib/canonical";

test("check runs the rules in CI order (.github/workflows/ci.yml), then every flow, one rule each", () => {
  assert.deepEqual(RULES.map((r) => r.name), [
    "prisma validate",
    "prisma generate",
    "tsc",
    "lint",
    "unit tests",
    "build",
    "flow home",
    "flow stocks",
    "flow api-market",
    "flow cross-page",
  ]);
  for (const r of RULES) assert.ok(r.command.length > 0, r.name);
});

const R = (name: string, code: number | null, signal: NodeJS.Signals | null = null): RuleResult => ({
  name,
  code,
  signal,
  seconds: 1,
  tail: [],
});

test("all rules exit 0 → ok, nothing broken", () => {
  const v = verdict([R("tsc", 0), R("lint", 0)]);
  assert.deepEqual(v, { ok: true, broken: null });
});

test("the first non-zero rule is the broken one, later rules do not matter", () => {
  const v = verdict([R("tsc", 0), R("lint", 1), R("build", 2)]);
  assert.equal(v.ok, false);
  assert.equal(v.broken?.name, "lint");
});

test("a killed process (no exit code, signal) counts as broken", () => {
  const v = verdict([R("build", null, "SIGKILL")]);
  assert.equal(v.ok, false);
  assert.equal(v.broken?.signal, "SIGKILL");
});

test("an empty result list is not a pass", () => {
  assert.equal(verdict([]).ok, false);
});

test("isLoopbackUrl: only loopback hosts count as a local database", () => {
  assert.equal(isLoopbackUrl("postgresql://u:p@127.0.0.1:54329/verify"), true);
  assert.equal(isLoopbackUrl("postgresql://u:p@localhost:5432/db"), true);
  assert.equal(isLoopbackUrl("postgresql://u:p@[::1]:5432/db"), true);
  assert.equal(isLoopbackUrl("postgresql://u:p@db.internal:5432/db"), false);
  assert.equal(isLoopbackUrl("postgresql://u:p@192.168.1.5:5432/db"), false);
  assert.equal(isLoopbackUrl("postgresql://u:p@172.17.0.1/db"), false);
  assert.equal(isLoopbackUrl("not a url"), false);
});

test("canonicalJson sorts keys at every depth and sha256Hex is the standard digest", () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: [3, { z: 1, y: 2 }] } }), '{"a":{"c":[3,{"y":2,"z":1}],"d":2},"b":1}');
  assert.equal(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});
