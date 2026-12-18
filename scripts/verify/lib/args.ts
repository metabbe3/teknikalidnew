/**
 * verify — command line: exactly four commands.
 *
 *   verify seed               reset the LOCAL database and load the fixed dataset
 *   verify run <flow>         run one flow twice against the local build (no name: list flows)
 *   verify screenshot <page>  full-page PNG of one page, printed with its sha256
 *   verify check              every CI rule + unit tests + flows; non-zero names the first broken rule
 */

export type Command =
  | { kind: "seed" }
  | { kind: "run"; name?: string }
  | { kind: "screenshot"; name?: string }
  | { kind: "check" }
  | { kind: "error"; message: string };

const COMMANDS: Record<string, { takesName: boolean }> = {
  seed: { takesName: false },
  run: { takesName: true },
  screenshot: { takesName: true },
  check: { takesName: false },
};

export const USAGE = [
  "usage:",
  "  verify seed               reset the local database and load the fixed dataset (prints row counts)",
  "  verify run <flow>         home | stocks | api-market | cross-page — run twice, digests compared; no name lists them",
  "  verify screenshot <page>  full-page PNG of one page, printed with its sha256",
  "  verify check              CI rules + unit tests + every flow; exits non-zero naming the first broken rule",
].join("\n");

function usageError(message: string): Command {
  return { kind: "error", message: `${message}\n${USAGE}` };
}

/** Parses argv (without node/script). Pure: no process access, no exit. */
export function parseArgs(argv: readonly string[]): Command {
  const [name, arg, extra, ...rest] = argv;
  if (!name) return usageError("missing command");
  const spec = COMMANDS[name];
  if (!spec) return usageError(`unknown command "${name}"`);
  const tooMany = !spec.takesName ? arg !== undefined : arg !== undefined && (extra !== undefined || rest.length > 0);
  if (tooMany) return usageError(`too many arguments for ${name}`);
  return { kind: name, ...(spec.takesName && arg !== undefined ? { name: arg } : {}) } as Command;
}
