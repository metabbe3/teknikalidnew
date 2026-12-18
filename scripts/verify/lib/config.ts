/**
 * verify config: everything the four commands share. No values come from the
 * app's .env — the tool only ever talks to the database and server it starts itself.
 */
import path from "node:path";

/** The tool is always started from the repo root (the `verify` wrapper cds there). */
export const REPO_ROOT = process.cwd();
export const VERIFY_DIR = path.join(REPO_ROOT, ".verify");
export const PG_DATA_DIR = path.join(VERIFY_DIR, "pgdata");
export const SCREENS_DIR = path.join(VERIFY_DIR, "screens");

/** Local-only database: loopback, a dedicated port, throwaway data dir. */
export const PG = { host: "127.0.0.1", port: 54329, user: "verify", password: "verify", database: "verify" } as const;
export const DATABASE_URL = `postgresql://${PG.user}:${PG.password}@${PG.host}:${PG.port}/${PG.database}`;

/** Local-only app server. */
export const APP_PORT = 3199;
export const APP_URL = `http://127.0.0.1:${APP_PORT}`;

/**
 * Server environment: the local database, Jakarta time, and the fixed clock + network
 * block (scripts/verify/lib/fixed-clock.mjs) preloaded into every Node process of the server.
 */
export const SERVER_ENV: Record<string, string> = {
  DATABASE_URL,
  TZ: "Asia/Jakarta",
  NEXT_TELEMETRY_DISABLED: "1",
  NODE_OPTIONS: "--import ./scripts/verify/lib/fixed-clock.mjs",
};

/** Browser: one viewport, one locale, one time zone, the same fixed clock as the server. */
export const BROWSER = { width: 1280, height: 800, locale: "id-ID", timezoneId: "Asia/Jakarta" } as const;

export const TOOL = { node: ["node", "--import", "tsx", "scripts/verify/main.ts"] } as const;
