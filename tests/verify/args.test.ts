/**
 * verify CLI: arg parsing (pure fn, no I/O).
 *
 * Runner: npx tsx tests/verify/args.test.ts  (node:test + assert)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { parseArgs, USAGE } from "../../scripts/verify/lib/args";

test("seed takes no argument", () => {
  assert.deepEqual(parseArgs(["seed"]), { kind: "seed" });
});

test("run <flow> carries the flow name", () => {
  assert.deepEqual(parseArgs(["run", "home"]), { kind: "run", name: "home" });
});

test("run without a flow lists the flows", () => {
  assert.deepEqual(parseArgs(["run"]), { kind: "run" });
});

test("screenshot <page> carries the page name", () => {
  assert.deepEqual(parseArgs(["screenshot", "stocks"]), { kind: "screenshot", name: "stocks" });
});

test("check takes no argument", () => {
  assert.deepEqual(parseArgs(["check"]), { kind: "check" });
});

test("no argument is a usage error, not a crash", () => {
  const r = parseArgs([]);
  assert.equal(r.kind, "error");
  if (r.kind === "error") assert.match(r.message, /usage/i);
});

test("an unknown command is a usage error", () => {
  const r = parseArgs(["deploy"]);
  assert.equal(r.kind, "error");
  if (r.kind === "error") assert.match(r.message, /unknown command "deploy"/);
});

test("too many arguments is a usage error", () => {
  const r = parseArgs(["run", "home", "extra"]);
  assert.equal(r.kind, "error");
  if (r.kind === "error") assert.match(r.message, /usage/i);
});

test("usage text names the four commands", () => {
  for (const c of ["seed", "run <flow>", "screenshot <page>", "check"]) {
    assert.ok(USAGE.includes(c), `usage mentions ${c}`);
  }
});
