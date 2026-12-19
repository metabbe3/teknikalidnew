/**
 * Runs one flow against the local server and reduces it to a digest.
 * A flow run twice must give the same digest; anything time- or network-dependent
 * would change it, which is exactly what `verify run` is for.
 */
import { factsDigest } from "./text";
import { API_MARKET_PATH, PAGE_PATHS, apiFacts, crossPage, expectedFacts, pageFacts, type CrossPageResult, type FlowName } from "./flows";
import { buildDataset } from "./dataset";
import type { AppServer } from "./server";

const REQUEST_TIMEOUT_MS = 300_000; // dev mode compiles a page on its first request

export interface Fetched {
  status: number;
  body: string;
}

/** GET one path; anything but 200 is a broken flow (the caller prints the server's output). */
export async function get(base: string, path: string): Promise<Fetched> {
  let res: Awaited<ReturnType<typeof fetch>>;
  try {
    res = await fetch(base + path, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), headers: { "accept-language": "id-ID" } });
  } catch (err) {
    const why = err instanceof Error ? err.message : String(err);
    throw new Error(`GET ${path} → no answer from the app server (${why}); it was stopped or killed`);
  }
  const body = await res.text();
  if (res.status !== 200) throw new Error(`GET ${path} → HTTP ${res.status}`);
  return { status: res.status, body };
}

/** Tickers the dataset contains, so other uppercase words on a page are not read as tickers. */
export function knownTickers(): Set<string> {
  const ds = buildDataset();
  return new Set(["IHSG", ...ds.stocks.map((s) => s.ticker.replace(/\.JK$/, ""))]);
}

export interface FlowOutcome {
  flow: FlowName;
  facts: unknown;
  digest: string;
  problems: string[]; // what the flow says is broken (cross-page differences); empty = fine
}

async function homeFacts(base: string, known: ReadonlySet<string>) {
  const r = await get(base, PAGE_PATHS.home);
  return pageFacts(r.status, r.body, known);
}

async function stocksFacts(base: string, known: ReadonlySet<string>) {
  const r = await get(base, PAGE_PATHS.stocks);
  return pageFacts(r.status, r.body, known);
}

async function apiMarketFacts(base: string) {
  const r = await get(base, API_MARKET_PATH);
  return apiFacts(r.status, r.body);
}

async function crossPageFacts(base: string, known: ReadonlySet<string>): Promise<CrossPageResult> {
  return crossPage(await homeFacts(base, known), await stocksFacts(base, known), await apiMarketFacts(base), expectedFacts());
}

/** One execution of one flow: HTTP only (no browser), facts + digest. */
export async function runFlowOnce(base: string, flow: FlowName): Promise<FlowOutcome> {
  const known = knownTickers();
  const runners: Record<FlowName, () => Promise<unknown>> = {
    home: () => homeFacts(base, known),
    stocks: () => stocksFacts(base, known),
    "api-market": () => apiMarketFacts(base),
    "cross-page": () => crossPageFacts(base, known),
  };
  const facts = await runners[flow]();
  const problems = flow === "cross-page" ? (facts as CrossPageResult).differences : [];
  return { flow, facts, digest: factsDigest(facts), problems };
}

export interface FlowTwice {
  outcomes: [FlowOutcome, FlowOutcome];
  identical: boolean; // same input gave the same facts twice
  ok: boolean; // identical AND nothing broken
}

export async function runFlowTwice(server: AppServer, flow: FlowName): Promise<FlowTwice> {
  const first = await runFlowOnce(server.url, flow);
  const second = await runFlowOnce(server.url, flow);
  const identical = first.digest === second.digest;
  return { outcomes: [first, second], identical, ok: identical && second.problems.length === 0 };
}
