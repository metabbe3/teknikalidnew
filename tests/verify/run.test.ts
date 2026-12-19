/**
 * runStep: every process the tool starts gets the tool's heap (NODE_OPTIONS)
 * unless the caller set one, so the same tree gives the same result on the
 * memory-limited shared computer whatever the shell around it holds.
 *
 * Runner: npx tsx tests/verify/run.test.ts  (node:test + assert)
 */
import test from "node:test";
import assert from "node:assert/strict";
import { HEAP_MB, runStep } from "../../scripts/verify/lib/run";

const printHeap = ["node", "-e", "console.log(process.env.NODE_OPTIONS)"];

test("a started process gets the tool's heap when the caller set none", async () => {
  const saved = process.env.NODE_OPTIONS;
  delete process.env.NODE_OPTIONS;
  try {
    const r = await runStep(printHeap);
    assert.equal(r.code, 0);
    assert.deepEqual(r.lines, [`--max-old-space-size=${HEAP_MB}`]);
    assert.equal(HEAP_MB, 1400); // measured on the 2 GiB shared computer: 1400 passes tsc, 2560 is OOM-killed
  } finally {
    if (saved !== undefined) process.env.NODE_OPTIONS = saved;
  }
});

test("a heap the caller set is kept", async () => {
  const r = await runStep(printHeap, { env: { NODE_OPTIONS: "--max-old-space-size=99" } });
  assert.equal(r.code, 0);
  assert.deepEqual(r.lines, ["--max-old-space-size=99"]);
});
