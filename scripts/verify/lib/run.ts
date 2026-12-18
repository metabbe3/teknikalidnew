/**
 * Run one command, capture everything, never throw: the caller reads code/signal.
 */
import { spawn } from "node:child_process";

/**
 * Heap (MB) for every process the tool starts when the caller set no NODE_OPTIONS.
 * Measured on the 2 GiB shared computer: 1400 passes `tsc` in 16 s; 2560 and 4096
 * are OOM-killed there by the cgroup. One value, the same in README and proofs.
 */
export const HEAP_MB = 1400;

/** Environment of a process the tool starts: the caller's, with the tool's heap when the caller set none. */
export function toolEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, ...extra };
  env.NODE_OPTIONS ??= `--max-old-space-size=${HEAP_MB}`;
  return env;
}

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
  const env = toolEnv(opts.env);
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
