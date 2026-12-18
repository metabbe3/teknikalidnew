/**
 * Run one command, capture everything, never throw: the caller reads code/signal.
 */
import { spawn } from "node:child_process";

export interface StepResult {
  command: string;
  code: number | null; // null when killed or failed to spawn
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
  seconds: number;
  lines: string[]; // stdout + stderr, trimmed, non-empty
}

export interface StepOptions {
  env?: Record<string, string>;
  timeoutMs?: number;
  input?: string;
}

export async function runStep(command: readonly string[], opts: StepOptions = {}): Promise<StepResult> {
  const started = Date.now();
  const env = { ...process.env, ...(opts.env ?? {}) };
  const [file, ...args] = command;
  if (!file) throw new Error("runStep: empty command");
  return new Promise((resolve) => {
    const child = spawn(file, args, { env, stdio: ["pipe", "pipe", "pipe"] });
    const out = { stdout: "", stderr: "" };
    child.stdout.on("data", (c: Buffer) => (out.stdout += c.toString()));
    child.stderr.on("data", (c: Buffer) => (out.stderr += c.toString()));
    const timer = opts.timeoutMs
      ? setTimeout(() => {
          out.stderr += `\nverify: killed after ${Math.round(opts.timeoutMs! / 1000)}s timeout`;
          child.kill("SIGKILL");
        }, opts.timeoutMs)
      : null;
    child.on("error", (err: Error) => {
      out.stderr += `\nverify: could not run ${file}: ${err.message}`;
    });
    child.on("close", (code, signal) => {
      if (timer) clearTimeout(timer);
      const lines = (out.stdout + "\n" + out.stderr)
        .split("\n")
        .map((l) => l.replace(/\s+$/g, ""))
        .filter(Boolean);
      resolve({ command: command.join(" "), code, signal, stdout: out.stdout, stderr: out.stderr, seconds: (Date.now() - started) / 1000, lines });
    });
    child.stdin.end(opts.input);
  });
}
