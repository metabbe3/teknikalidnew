/**
 * The local app server: `next start` when a production build exists (.next/BUILD_ID),
 * otherwise `next dev`. Started with the fixed clock + network block preloaded, the
 * local database, and Jakarta time. Stopped by the caller.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import { APP_PORT, APP_URL, REPO_ROOT, SERVER_ENV } from "./config";
import { toolEnv } from "./run";

export type ServerMode = "next start" | "next dev";

export interface AppServer {
  mode: ServerMode;
  url: string;
  /** Last lines of the server's own output (the reason behind a 500). */
  tail(): string;
  stop(): Promise<void>;
}

const READY_TIMEOUT_MS = 300_000;

function memoryNote(): string {
  try {
    const max = readFileSync("/sys/fs/cgroup/memory.max", "utf8").trim();
    const now = readFileSync("/sys/fs/cgroup/memory.current", "utf8").trim();
    return `cgroup memory: ${Math.round(Number(now) / 1048576)} MiB used of ${max === "max" ? "unlimited" : Math.round(Number(max) / 1048576) + " MiB"}`;
  } catch {
    return "cgroup memory: unknown";
  }
}

function describeExit(code: number | null, signal: NodeJS.Signals | null): string {
  if (signal === "SIGKILL") return `killed by SIGKILL — most likely out of memory (${memoryNote()})`;
  return `exit code ${code ?? "none"}${signal ? `, signal ${signal}` : ""}`;
}

async function waitReady(child: ChildProcess, output: () => string): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  let exited: string | null = null;
  const exitPromise = new Promise<void>((resolve) => {
    child.on("close", (code, signal) => {
      exited = describeExit(code, signal);
      resolve();
    });
  });
  while (Date.now() < deadline) {
    if (exited) break;
    if (await healthy()) return;
    await Promise.race([sleep(1000), exitPromise]);
  }
  if (!exited) exited = `not ready after ${READY_TIMEOUT_MS / 1000}s`;
  throw new Error(`local server ${exited}\n${output().split("\n").slice(-15).join("\n")}`);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Ready = /api/health answers 200 (it checks the database too). */
async function healthy(): Promise<boolean> {
  try {
    const res = await fetch(`${APP_URL}/api/health`, { signal: AbortSignal.timeout(5000) });
    return res.status === 200;
  } catch {
    return false;
  }
}

export async function startServer(): Promise<AppServer> {
  const built = existsSync(path.join(REPO_ROOT, ".next", "BUILD_ID"));
  const mode: ServerMode = built ? "next start" : "next dev";
  const nextBin = path.join(REPO_ROOT, "node_modules", "next", "dist", "bin", "next");
  const child = spawn("node", [nextBin, built ? "start" : "dev", "-p", String(APP_PORT)], {
    cwd: REPO_ROOT,
    env: toolEnv(SERVER_ENV),
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (c: Buffer) => (output += c.toString()));
  child.stderr.on("data", (c: Buffer) => (output += c.toString()));
  try {
    await waitReady(child, () => output);
  } catch (err) {
    child.kill("SIGKILL");
    throw err;
  }
  const closed = new Promise<void>((resolve) => child.on("close", () => resolve()));
  return {
    mode,
    url: APP_URL,
    tail: () => output.split("\n").slice(-40).join("\n"),
    stop: async () => {
      child.kill("SIGTERM");
      await Promise.race([closed, sleep(10_000).then(() => child.kill("SIGKILL"))]);
    },
  };
}
