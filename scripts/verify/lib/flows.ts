/**
 * verify flows: the observable facts each page must give.
 *
 *   home        GET /            → Top Gainer/Loser summary, movers, breadth, IHSG
 *   stocks      GET /stocks     → the same summary + breadth on the stocks page
 *   api-market  GET /api/market → the JSON the pages are built from
 *   cross-page  the three above compared like for like, and against the dataset itself
 *
 * Pure: the HTTP step lives in scripts/verify/lib/flow-run.ts.
 */
import { buildDataset, expectedBreadth, expectedMovers, type Movers } from "./dataset";
import { extractBreadth, extractPairs, htmlToLines, uniqueByTicker, type Breadth, type Pair } from "./text";

export type { Pair };

export const FLOW_NAMES = ["home", "stocks", "api-market", "cross-page"] as const;
export type FlowName = (typeof FLOW_NAMES)[number];

export const PAGE_PATHS: Record<"home" | "stocks", string> = { home: "/", stocks: "/stocks" };
export const API_MARKET_PATH = "/api/market";

export interface PageFacts {
  status: number;
  title: string | null;
  /** The header summary: the pair right after the "Top Gainer" / "Top Loser" label. */
  topGainer: Pair | null;
  topLoser: Pair | null;
  ihsg: Pair | null; // the index card
  pairs: Pair[]; // every stock → change on the page, one per ticker, first appearance
  gainers: Pair[];
  losers: Pair[];
  breadth: Breadth;
}

export interface ApiFacts {
  status: number;
  gainers: Pair[];
  losers: Pair[];
  breadth: Breadth;
}

export interface CrossPageResult {
  topGainer: { home: Pair | null; stocks: Pair | null; api: Pair | null };
  topLoser: { home: Pair | null; stocks: Pair | null; api: Pair | null };
  homeGainers: Pair[];
  apiGainers: Pair[];
  breadth: { home: Breadth; stocks: Breadth; api: Breadth; dataset: Breadth };
  identical: boolean;
  differences: string[];
}

const stripSuffix = (ticker: string): string => ticker.replace(/\.JK$/, "");
const positive = (p: Pair): boolean => Number(p.change) > 0;
const negative = (p: Pair): boolean => Number(p.change) < 0;
const samePair = (a: Pair | null, b: Pair | null): boolean => a?.ticker === b?.ticker && a?.change === b?.change;

function title(html: string): string | null {
  const m = /<title>([^<]*)<\/title>/i.exec(html);
  return m?.[1] ? m[1].replace(/&amp;/g, "&").trim() : null;
}

/** The first ticker → change pair after a label line ("Top Gainer"). */
function pairAfterLabel(lines: readonly string[], label: string, known?: ReadonlySet<string>): Pair | null {
  const i = lines.indexOf(label);
  return i < 0 ? null : (extractPairs(lines.slice(i + 1, i + 9), known)[0] ?? null);
}

/** Facts of one server-rendered page. `known` = tickers the dataset contains ("IHSG" included). */
export function pageFacts(status: number, html: string, known?: ReadonlySet<string>): PageFacts {
  const lines = htmlToLines(html);
  const all = uniqueByTicker(extractPairs(lines, known));
  const pairs = all.filter((p) => p.ticker !== "IHSG");
  return {
    status,
    title: title(html),
    topGainer: pairAfterLabel(lines, "Top Gainer", known),
    topLoser: pairAfterLabel(lines, "Top Loser", known),
    ihsg: all.find((p) => p.ticker === "IHSG") ?? null,
    pairs,
    gainers: pairs.filter(positive),
    losers: pairs.filter(negative),
    breadth: extractBreadth(lines),
  };
}

function toPair(m: { ticker?: unknown; changePercent?: unknown }): Pair | null {
  if (typeof m.ticker !== "string" || typeof m.changePercent !== "number") return null;
  const change = m.changePercent.toFixed(2);
  return { ticker: stripSuffix(m.ticker), change: change.startsWith("-") ? change : `+${change}` };
}

/** Facts of /api/market. Anything that is not the expected JSON gives empty lists, not a crash. */
export function apiFacts(status: number, body: string): ApiFacts {
  let json: unknown = null;
  try {
    json = JSON.parse(body);
  } catch {
    json = null;
  }
  const j = (json ?? {}) as Record<string, unknown>;
  const list = (v: unknown): Pair[] => (Array.isArray(v) ? v.map(toPair).filter((p): p is Pair => p !== null) : []);
  const count = (v: unknown): number | null => (typeof v === "number" && Number.isInteger(v) ? v : null);
  return {
    status,
    gainers: list(j.gainers),
    losers: list(j.losers),
    breadth: { naik: count(j.advancersCount), turun: count(j.declinersCount), stagnan: count(j.unchangedCount) },
  };
}

function describeDiff(name: string, own: readonly Pair[], ref: readonly Pair[], refLabel = "home"): string[] {
  const same = own.length === ref.length && own.every((p, i) => p.ticker === ref[i]?.ticker && p.change === ref[i]?.change);
  if (same) return [];
  const ownTickers = own.map((p) => p.ticker);
  const refTickers = ref.map((p) => p.ticker);
  const missing = refTickers.filter((t) => !ownTickers.includes(t));
  if (missing.length > 0) return [`${name}: missing ${missing.join(", ")}`];
  const extra = ownTickers.filter((t) => !refTickers.includes(t));
  if (extra.length > 0) return [`${name}: unexpected ${extra.join(", ")}`];
  if (ownTickers.every((t, i) => t !== refTickers[i])) return [`${name}: order differs`];
  return own.flatMap((p, i) => (p.ticker === ref[i]?.ticker && p.change !== ref[i]?.change ? [`${name}: ${p.ticker} ${p.change} (${refLabel} ${ref[i]?.change})`] : []));
}

const show = (p: Pair | null): string => (p ? `${p.ticker} ${p.change}` : "none");
const showBreadth = (b: Breadth): string => `${b.naik ?? "?"}/${b.turun ?? "?"}/${b.stagnan ?? "?"}`;
const signed = (n: number): string => (n < 0 ? n.toFixed(2) : `+${n.toFixed(2)}`);
const sameBreadth = (a: Breadth, b: Breadth): boolean => a.naik === b.naik && a.turun === b.turun && a.stagnan === b.stagnan;
const first = (list: readonly Pair[]): Pair | null => list[0] ?? null;

function summaryDifferences(label: string, home: Pair | null, stocks: Pair | null, api: Pair | null): string[] {
  const d: string[] = [];
  if (!samePair(home, api)) d.push(`home: ${label} ${show(home)} (api ${show(api)})`);
  if (!samePair(stocks, api)) d.push(`stocks: ${label} ${show(stocks)} (api ${show(api)})`);
  return d;
}

function breadthDifferences(home: Breadth, stocks: Breadth, api: Breadth, dataset: Breadth): string[] {
  const d: string[] = [];
  if (!sameBreadth(api, dataset)) d.push(`dataset: breadth ${showBreadth(dataset)}, api ${showBreadth(api)}`);
  if (!sameBreadth(home, api)) d.push(`home: breadth ${showBreadth(home)} (api ${showBreadth(api)})`);
  if (!sameBreadth(stocks, api)) d.push(`stocks: breadth ${showBreadth(stocks)} (api ${showBreadth(api)})`);
  return d;
}

function datasetDifferences(api: ApiFacts, gainers: Pair[], losers: Pair[]): string[] {
  const d = [...describeDiff("dataset: gainers", api.gainers, gainers, "expected"), ...describeDiff("dataset: losers", api.losers, losers, "expected")];
  if (!samePair(first(api.gainers), first(gainers))) d.push(`dataset: Top Gainer expected ${show(first(gainers))}, api shows ${show(first(api.gainers))}`);
  if (!samePair(first(api.losers), first(losers))) d.push(`dataset: Top Loser expected ${show(first(losers))}, api shows ${show(first(api.losers))}`);
  return d;
}

/**
 * AGENTS.md "Angka identik": Top Gainer/Loser numbers are the same on /, /stocks and /api/market,
 * the home movers list is the API's gainer list, breadth is the same everywhere, and all of it is
 * what the seeded dataset says it must be.
 */
export function crossPage(home: PageFacts, stocks: PageFacts, api: ApiFacts, expected: { movers: Movers; breadth: Breadth }): CrossPageResult {
  const topGainer = { home: home.topGainer, stocks: stocks.topGainer, api: first(api.gainers) };
  const topLoser = { home: home.topLoser, stocks: stocks.topLoser, api: first(api.losers) };
  const expectedGainers = expected.movers.gainers.map((c) => ({ ticker: c.ticker, change: signed(c.changePercent) }));
  const expectedLosers = expected.movers.losers.map((c) => ({ ticker: c.ticker, change: signed(c.changePercent) }));
  const differences = [
    ...datasetDifferences(api, expectedGainers, expectedLosers),
    ...summaryDifferences("Top Gainer", home.topGainer, stocks.topGainer, first(api.gainers)),
    ...summaryDifferences("Top Loser", home.topLoser, stocks.topLoser, first(api.losers)),
    ...describeDiff("home: gainers", home.gainers, api.gainers, "api"),
    ...breadthDifferences(home.breadth, stocks.breadth, api.breadth, expected.breadth),
  ];
  return { topGainer, topLoser, homeGainers: home.gainers, apiGainers: api.gainers, breadth: { home: home.breadth, stocks: stocks.breadth, api: api.breadth, dataset: expected.breadth }, identical: differences.length === 0, differences };
}

/** What the seeded dataset says the pages must show. */
export function expectedFacts(): { movers: Movers; breadth: Breadth } {
  const ds = buildDataset();
  return { movers: expectedMovers(ds), breadth: expectedBreadth(ds) };
}
