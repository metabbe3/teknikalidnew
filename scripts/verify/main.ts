/**
 * verify — the project's deterministic check tool. Four commands, see scripts/verify/lib/args.ts.
 * Started by ./verify (repo root) with `node --import tsx scripts/verify/main.ts <command>`.
 */
import { parseArgs } from "./lib/args";
import { canonicalJson } from "./lib/canonical";
import { check } from "./lib/check";
import { PG } from "./lib/config";
import { FLOW_NAMES, type FlowName } from "./lib/flows";
import { runFlowTwice } from "./lib/flow-run";
import { isLoopbackUrl, seedInto, withLocalDb } from "./lib/local-db";
import { MASKS, SCREEN_PAGES, screenshotTwice, type ScreenPage } from "./lib/screenshot";
import { startServer } from "./lib/server";

const out = (line = "") => console.log(line);
const isFlow = (name: string): name is FlowName => (FLOW_NAMES as readonly string[]).includes(name);
const isPage = (name: string): name is ScreenPage => Object.hasOwn(SCREEN_PAGES, name);

async function cmdSeed(): Promise<number> {
  const report = await withLocalDb((url) => seedInto(url));
  out(`seed ${report.seed}  fixed clock ${report.fixedNow}`);
  out(`dataset sha256 ${report.digest}`);
  for (const c of report.counts) out(`${c.table} ${c.rows}`);
  return 0;
}

/** The flows read the fixed dataset: local database up, reset + load, then the app on top of it. */
async function withServer<T>(fn: (server: Awaited<ReturnType<typeof startServer>>) => Promise<T>): Promise<T> {
  return withLocalDb(async (url) => {
    await seedInto(url);
    const server = await startServer();
    try {
      return await fn(server);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new Error(`${reason}\n--- server output (last lines)\n${server.tail()}`);
    } finally {
      await server.stop();
    }
  });
}

/** One flow, twice. Prints both digests, the facts, and exits 1 when they differ. */
async function runAndReport(server: Awaited<ReturnType<typeof startServer>>, flow: FlowName): Promise<boolean> {
  const { outcomes, identical, ok } = await runFlowTwice(server, flow);
  out(`flow ${flow}`);
  for (const [i, o] of outcomes.entries()) out(`  run ${i + 1}: sha256 ${o.digest}`);
  out(identical ? "  identical" : "  DIFFERENT");
  for (const problem of outcomes[1]!.problems) out(`  BROKEN ${problem}`);
  const facts = identical ? [outcomes[1]!.facts] : outcomes.map((o) => o.facts);
  for (const f of facts) out(`  facts ${canonicalJson(f)}`);
  return ok;
}

/**
 * `verify run` = every flow; `verify run <flow>` = one. Each flow gets its own app server on a
 * freshly seeded database, so no flow sees caches filled by another (the frozen clock never
 * expires them). Exit 0 only when every flow is identical twice and reports nothing broken.
 */
async function cmdRun(name?: string): Promise<number> {
  if (name !== undefined && !isFlow(name)) {
    console.error(`verify: unknown flow "${name}" — flows: ${FLOW_NAMES.join(", ")}`);
    return 2;
  }
  const flows: FlowName[] = name !== undefined && isFlow(name) ? [name] : [...FLOW_NAMES];
  const results: boolean[] = [];
  for (const flow of flows) results.push(await withServer((server) => runAndReport(server, flow)));
  out(results.every(Boolean) ? `run: ${flows.length} flow(s) identical, nothing broken` : "run: FAIL — a flow gave two different results or reported a broken rule");
  return results.every(Boolean) ? 0 : 1;
}

async function cmdScreenshot(name?: string): Promise<number> {
  if (!name) {
    out(`pages: ${Object.keys(SCREEN_PAGES).join(", ")}`);
    return 0;
  }
  if (!isPage(name)) {
    console.error(`verify: unknown page "${name}" — pages: ${Object.keys(SCREEN_PAGES).join(", ")}`);
    return 2;
  }
  return withServer(async (server) => {
    const { shots, identical } = await screenshotTwice(server, name);
    const masks = MASKS[name].map((m) => `${m.selector} (${m.reason})`);
    out(`server ${server.mode} at ${server.url}`);
    out(`page ${name} → ${SCREEN_PAGES[name]}  masks: ${masks.length === 0 ? "none" : masks.join("; ")}`);
    for (const [i, s] of shots.entries()) out(`  shot ${i + 1}: sha256 ${s.sha256}  ${s.path}`);
    out(identical ? "  identical" : "  DIFFERENT");
    return identical ? 0 : 1;
  });
}

async function main(argv: readonly string[]): Promise<number> {
  const cmd = parseArgs(argv);
  if (cmd.kind === "error") {
    console.error(cmd.message);
    return 2;
  }
  if (!isLoopbackUrl(`postgresql://${PG.user}:${PG.password}@${PG.host}:${PG.port}/${PG.database}`)) {
    console.error("verify: the database URL must be loopback (see verify/lib/config.ts)");
    return 2;
  }
  switch (cmd.kind) {
    case "seed":
      return cmdSeed();
    case "run":
      return cmdRun(cmd.name);
    case "screenshot":
      return cmdScreenshot(cmd.name);
    case "check":
      return check();
  }
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((err: unknown) => {
    console.error(`verify: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  });
