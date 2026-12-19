/**
 * The local database: an embedded PostgreSQL in .verify/pgdata, loopback only.
 * `seed` resets it (prisma db push --force-reset) and loads the fixed dataset.
 * Nothing here reads the app's .env: the URL is built in config.ts and checked
 * to be loopback before anything is reset.
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import EmbeddedPostgres from "embedded-postgres";
import { DATABASE_URL, PG, PG_DATA_DIR } from "./config";
import { buildDataset, datasetDigest, type Dataset } from "./dataset";
import { runStep } from "./run";

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);

/** True only for 127.0.0.1 / localhost / ::1 — anything else is not a local database. */
export function isLoopbackUrl(url: string): boolean {
  try {
    return LOOPBACK.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

export interface LocalDb {
  url: string;
  stop(): Promise<void>;
}

/** Starts the embedded cluster (initialising the data dir once). The caller must call stop() — see withLocalDb. */
export async function startLocalDb(): Promise<LocalDb> {
  if (!isLoopbackUrl(DATABASE_URL)) throw new Error(`refusing non-local database ${DATABASE_URL}`);
  mkdirSync(PG_DATA_DIR, { recursive: true });
  const pg = new EmbeddedPostgres({
    databaseDir: PG_DATA_DIR,
    user: PG.user,
    password: PG.password,
    port: PG.port,
    persistent: true,
    autoRehydrateSymlinks: true, // npm tarballs cannot store the .so symlinks the binaries need
    onLog: () => {},
    onError: (msg) => process.stderr.write(`postgres: ${msg}\n`),
  });
  // initialise() runs initdb: only for a cluster that does not exist yet
  if (!existsSync(path.join(PG_DATA_DIR, "PG_VERSION"))) await pg.initialise();
  await pg.start();
  let stopped = false;
  return {
    url: DATABASE_URL,
    stop: async () => {
      if (stopped) return;
      stopped = true;
      await pg.stop();
    },
  };
}

/** Drops everything and recreates the schema from prisma/schema.prisma. */
export async function resetSchema(url: string): Promise<void> {
  const r = await runStep(["npx", "prisma", "db", "push", "--force-reset", "--url", url], { env: { DATABASE_URL: url }, timeoutMs: 180_000 });
  if (r.code !== 0) throw new Error(`prisma db push failed (exit ${r.code ?? r.signal})\n${r.lines.slice(-8).join("\n")}`);
}

async function insertDataset(url: string, ds: Dataset): Promise<void> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("BEGIN");
    for (const s of ds.stocks) {
      await client.query(
        `INSERT INTO "Stock"(id, ticker, name, sector, "isActive", "createdAt", "updatedAt", "listingBoard", "isSyariah", "assetClass")
         VALUES ($1,$2,$3,$4,true,$5,$5,$6,$7,'EQUITY')`,
        [s.id, s.ticker, s.name, s.sector, s.createdAt, s.listingBoard, s.isSyariah],
      );
    }
    for (const p of ds.prices) {
      await client.query(
        `INSERT INTO "StockPrice"(id, "stockId", date, open, high, low, close, volume, "adjClose")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [p.id, p.stockId, p.date, p.open, p.high, p.low, p.close, String(p.volume), p.adjClose],
      );
    }
    for (const i of ds.indicators) {
      await client.query(
        `INSERT INTO "StockIndicator"(id, "stockId", date, interval, rsi14, sma20, ema12, ema26, "macdLine", "macdSignal", "macdHist", "isGorengan")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [i.id, i.stockId, i.date, i.interval, i.rsi14, i.sma20, i.ema12, i.ema26, i.macdLine, i.macdSignal, i.macdHist, i.isGorengan],
      );
    }
    for (const table of ["Stock", "StockPrice", "StockIndicator"]) {
      await client.query(`SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), (SELECT COALESCE(MAX(id), 1) FROM "${table}"))`);
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    await client.end();
  }
}

/** Row counts of every public table that has rows, sorted by name. */
export async function rowCounts(url: string): Promise<Array<{ table: string; rows: number }>> {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const tables = await client.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`,
    );
    const counts: Array<{ table: string; rows: number }> = [];
    for (const { tablename } of tables.rows) {
      const n = await client.query<{ n: string }>(`SELECT count(*) AS n FROM "public"."${tablename}"`);
      if (Number(n.rows[0]?.n ?? 0) > 0) counts.push({ table: tablename, rows: Number(n.rows[0]!.n) });
    }
    return counts;
  } finally {
    await client.end();
  }
}

export interface SeedReport {
  seed: number;
  fixedNow: string;
  digest: string;
  counts: Array<{ table: string; rows: number }>;
}

/** Reset + load into a running local database. Fresh every time, so two calls give the same report. */
export async function seedInto(url: string): Promise<SeedReport> {
  await resetSchema(url);
  const ds = buildDataset();
  await insertDataset(url, ds);
  const counts = await rowCounts(url);
  return { seed: ds.seed, fixedNow: ds.fixedNow, digest: datasetDigest(ds), counts };
}

/**
 * Starts the embedded cluster, runs `fn` with its URL, stops it afterwards.
 * `seed` loads and stops; `run`/`screenshot` keep it up for the app server.
 */
export async function withLocalDb<T>(fn: (url: string) => Promise<T>): Promise<T> {
  const db = await startLocalDb();
  try {
    return await fn(db.url);
  } finally {
    await db.stop();
  }
}
