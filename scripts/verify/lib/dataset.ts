import { canonicalJson, sha256Hex } from "./canonical";

/**
 * The fixed dataset for `verify seed`: fixed seed, fixed clock, sorted output.
 * Pure: no I/O, no Date.now() — the same arguments always build the same data.
 *
 * Facts the pages read (src/domains/stock/market-snapshot.service.ts):
 *  - session = latest date with volume > 0 among active EQUITY stocks
 *  - movers (Top Gainer/Loser) need volume >= 1,000,000; breadth does not
 *  - IHSG = the ^JKSE close vs its own previous bar
 */
export const FIXED_NOW_ISO = "2026-12-18T13:00:00.000Z"; // Friday 20:00 WIB: IDX closed, same day's session
export const SEED = 20261218;
export const INDEX_TICKER = "^JKSE";
export const ILLIQUID_TICKER = "MDKA.JK";
export const MOVER_VOLUME_FLOOR = 1_000_000;
const SESSION_COUNT = 20;

export interface StockRow {
  id: number;
  ticker: string;
  name: string;
  sector: string;
  listingBoard: string | null;
  isSyariah: boolean | null;
  createdAt: string; // the fixed clock
  updatedAt: string;
}

export interface PriceRow {
  id: number;
  stockId: number;
  date: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  adjClose: number;
}

export interface IndicatorRow {
  id: number;
  stockId: number;
  date: string;
  interval: "1d";
  rsi14: number | null;
  sma20: number | null;
  ema12: number | null;
  ema26: number | null;
  macdLine: number | null;
  macdSignal: number | null;
  macdHist: number | null;
  isGorengan: boolean;
}

export interface Dataset {
  seed: number;
  fixedNow: string;
  sessions: string[];
  stocks: StockRow[];
  prices: PriceRow[];
  indicators: IndicatorRow[];
}

export interface Change {
  ticker: string; // without the .JK suffix
  changePercent: number;
}

interface StockDef {
  ticker: string;
  name: string;
  sector: string;
  base: number;
  syariah?: boolean;
}

const STOCKS: readonly StockDef[] = [
  { ticker: INDEX_TICKER, name: "IHSG", sector: "Indeks", base: 7050 },
  { ticker: "ANTM.JK", name: "Aneka Tambang", sector: "Basik & Petrokimia", base: 1600 },
  { ticker: "ASII.JK", name: "Astra International", sector: "Industri", base: 5300 },
  { ticker: "BBCA.JK", name: "Bank Central Asia", sector: "Keuangan", base: 9100 },
  { ticker: "BBRI.JK", name: "Bank Rakyat Indonesia", sector: "Keuangan", base: 4100 },
  { ticker: "BMRI.JK", name: "Bank Mandiri", sector: "Keuangan", base: 6900 },
  { ticker: "HMSP.JK", name: "Hanjaya Mandala Sampoerna", sector: "Konsumen", base: 1400 },
  { ticker: "ICBP.JK", name: "Indofood CBP Sukses Makmur", sector: "Konsumen", base: 11000, syariah: false },
  { ticker: ILLIQUID_TICKER, name: "Merdeka Copper Gold", sector: "Basik & Petrokimia", base: 2500 },
  { ticker: "SSIA.JK", name: "Sampoerna", sector: "Konsumen", base: 1000 },
  { ticker: "TLKM.JK", name: "Telkom Indonesia", sector: "Infrastruktur", base: 3000 },
  { ticker: "UNVR.JK", name: "Unilever Indonesia", sector: "Konsumen", base: 2500 },
];

/** mulberry32: a 32-bit seeded PRNG, same output everywhere (integer ops only). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** IDX tick size by price band. */
export function idxTick(price: number): number {
  if (price < 200) return 1;
  if (price < 500) return 2;
  if (price < 2000) return 5;
  if (price < 5000) return 10;
  return 25;
}

/** The `count` weekdays ending at `end` (inclusive when it is a weekday), oldest first, UTC dates. */
export function tradingSessions(end: Date, count: number): string[] {
  const days: string[] = [];
  const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  while (days.length < count) {
    const weekday = d.getUTCDay() !== 0 && d.getUTCDay() !== 6;
    if (weekday) days.unshift(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return days;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

function stockRows(defs: readonly StockDef[], fixedNow: string): StockRow[] {
  return [...defs]
    .sort((a, b) => (a.ticker < b.ticker ? -1 : a.ticker > b.ticker ? 1 : 0)) // code-unit order: same on every machine
    .map((d, i) => ({
      id: i + 1,
      ticker: d.ticker,
      name: d.name,
      sector: d.sector,
      listingBoard: d.ticker === INDEX_TICKER ? null : "Utama",
      isSyariah: d.ticker === INDEX_TICKER ? null : (d.syariah ?? true),
      createdAt: fixedNow,
      updatedAt: fixedNow,
    }));
}

function volumeFor(def: StockDef, rand: () => number): number {
  if (def.ticker === INDEX_TICKER) return 0;
  if (def.ticker === ILLIQUID_TICKER) return 500_000 + Math.floor(rand() * 400_000);
  return MOVER_VOLUME_FLOOR + Math.floor(rand() * 50_000_000);
}

function priceWalk(def: StockDef, sessions: readonly string[], rand: () => number): PriceRow[] {
  const rows: PriceRow[] = [];
  let prev = def.base;
  for (const date of sessions) {
    const move = (rand() * 2 - 1) * 0.025;
    const close = Math.max(idxTick(def.base), Math.round((prev * (1 + move)) / idxTick(prev)) * idxTick(prev));
    const t = idxTick(close);
    rows.push({
      id: 0,
      stockId: 0,
      date,
      open: prev,
      high: Math.max(prev, close) + t,
      low: Math.max(t, Math.min(prev, close) - t),
      close,
      volume: volumeFor(def, rand),
      adjClose: close,
    });
    prev = close;
  }
  return rows;
}

function indicatorRows(stocks: readonly StockRow[], prices: readonly PriceRow[], date: string): IndicatorRow[] {
  const liquid = stocks.filter((s) => s.ticker !== INDEX_TICKER && s.ticker !== ILLIQUID_TICKER);
  return liquid.map((s, i) => {
    const rows = prices.filter((p) => p.stockId === s.id);
    const close = rows[rows.length - 1]?.close ?? 0;
    const ema12 = round2(close * 1.01);
    const ema26 = round2(close * 0.99);
    const macdLine = round2(ema12 - ema26);
    const macdSignal = round2(macdLine * 0.9);
    return {
      id: i + 1,
      stockId: s.id,
      date,
      interval: "1d" as const,
      rsi14: 25 + ((i * 7) % 55),
      sma20: round2(close * (1 + 0.01 * ((i % 3) - 1))),
      ema12,
      ema26,
      macdLine,
      macdSignal,
      macdHist: round2(macdLine - macdSignal),
      isGorengan: false,
    };
  });
}

/** Builds the whole dataset. Pure and deterministic. */
export function buildDataset(seed: number = SEED, fixedNow: string = FIXED_NOW_ISO): Dataset {
  const rand = mulberry32(seed);
  const sessions = tradingSessions(new Date(fixedNow), SESSION_COUNT);
  const stocks = stockRows(STOCKS, fixedNow);
  const prices = stocks
    .flatMap((s) => {
      const def = STOCKS.find((d) => d.ticker === s.ticker);
      if (!def) throw new Error(`no definition for ${s.ticker}`);
      return priceWalk(def, sessions, rand).map((p) => ({ ...p, stockId: s.id }));
    })
    .map((p, i) => ({ ...p, id: i + 1 }));
  const indicators = indicatorRows(stocks, prices, sessions[sessions.length - 1]);
  return { seed, fixedNow, sessions, stocks, prices, indicators };
}

function closeOn(ds: Dataset, stockId: number, date: string): number | undefined {
  return ds.prices.find((p) => p.stockId === stockId && p.date === date)?.close;
}

export interface Movers {
  gainers: Change[];
  losers: Change[];
}

/** Top-5 gainers/losers the pages should show: liquid stocks on the last session (market-engine.movers). */
export function expectedMovers(ds: Dataset): Movers {
  const changes = lastSessionChanges(ds).sort((a, b) => b.changePercent - a.changePercent);
  const gainers = changes.filter((c) => c.changePercent > 0).slice(0, 5);
  const losers = [...changes].filter((c) => c.changePercent < 0).sort((a, b) => a.changePercent - b.changePercent).slice(0, 5);
  return { gainers, losers };
}

/** Change of one stock on the last session, null when it has no bar on either day. */
export function changeOnLastSession(ds: Dataset, stockId: number): number | null {
  const last = ds.sessions[ds.sessions.length - 1];
  const prev = ds.sessions[ds.sessions.length - 2];
  const a = closeOn(ds, stockId, last);
  const b = closeOn(ds, stockId, prev);
  return a !== undefined && b !== undefined && b > 0 ? round2(((a - b) / b) * 100) : null;
}

/** advancers/decliners/unchanged over every equity with volume > 0 on the session (illiquid included). */
export function expectedBreadth(ds: Dataset): { naik: number; turun: number; stagnan: number } {
  const last = ds.sessions[ds.sessions.length - 1];
  const rows = ds.stocks
    .filter((s) => s.ticker !== INDEX_TICKER)
    .map((s) => ({ vol: ds.prices.find((p) => p.stockId === s.id && p.date === last)?.volume ?? 0, change: changeOnLastSession(ds, s.id) ?? 0 }));
  const active = rows.filter((r) => r.vol > 0);
  return {
    naik: active.filter((r) => r.change > 0).length,
    turun: active.filter((r) => r.change < 0).length,
    stagnan: active.filter((r) => r.change === 0).length,
  };
}

/** Change of every liquid stock on the last session, in ticker order (what the pages call movers). */
export function lastSessionChanges(ds: Dataset): Change[] {
  return ds.stocks
    .filter((s) => s.ticker !== INDEX_TICKER && s.ticker !== ILLIQUID_TICKER)
    .map((s) => ({ ticker: s.ticker.replace(/\.JK$/, ""), changePercent: changeOnLastSession(ds, s.id) ?? 0 }));
}

/** Digest of the whole dataset (sorted keys): the seed log prints it so two seeds can be compared. */
export function datasetDigest(ds: Dataset): string {
  return sha256Hex(canonicalJson(ds));
}
