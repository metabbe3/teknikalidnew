/**
 * Server HTML → facts. Pure functions over the page's text lines.
 *
 * The pages render numbers in id-ID ("+7,32%", sometimes split into "+", "7,32", "%"
 * by React text nodes). Facts are normalised to one canonical form ("+7.32") so
 * the home page, /stocks and /api/market can be compared like for like.
 */
import { canonicalJson, sha256Hex } from "./canonical";

export interface Pair {
  ticker: string;
  change: string; // sign + two decimals, e.g. "+7.32"
}

export interface Breadth {
  naik: number | null;
  turun: number | null;
  stagnan: number | null;
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#x27;": "'", "&#39;": "'", "&nbsp;": " " };
const TICKER = /^[A-Z]{1,5}(\.JK)?$/;
const PERCENT = /^([+\-\u2212\u2013])?\s*([\d.]+,\d{1,2}|\d+(?:\.\d+)?)\s*%$/;
const TICKER_PERCENT = /^([A-Z]{1,5}(?:\.JK)?)\s*([+\-\u2212\u2013])?\s*([\d.]+,\d{1,2})\s*%$/;

/** Strips scripts/styles/svg, turns tags into line breaks, decodes entities, drops blanks. */
export function htmlToLines(html: string): string[] {
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<svg[\s\S]*?<\/svg>/gi, "")
    .replace(/<[^>]+>/g, "\n");
  const text = body.replace(/&#(\d+);/g, (m, code: string) => String.fromCodePoint(Number(code))).replace(/&(amp|lt|gt|quot|nbsp|#x27|#39);/g, (m) => ENTITIES[m] ?? m);
  return text
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** "+7,32%" / "−1,34%" / "0,5%" → "+7.32" / "-1.34" / "+0.50". Returns null when not a percentage. */
export function normalizePercent(raw: string): string | null {
  const m = PERCENT.exec(raw.replace(/<!--.*?-->/g, "").replace(/\s+/g, "").replace("\u2212", "-").replace("\u2013", "-"));
  if (!m) return null;
  const sign = m[1] === "-" ? "-" : "+";
  const value = Number(m[2].includes(",") ? m[2].replace(/\./g, "").replace(",", ".") : m[2]);
  return Number.isFinite(value) ? sign + value.toFixed(2) : null;
}

function percentNear(lines: readonly string[], i: number): string | null {
  for (let j = i + 1; j <= Math.min(i + 4, lines.length - 1); j++) {
    const direct = normalizePercent(lines[j]);
    if (direct) return direct;
    const split = normalizePercent(lines[j] + (lines[j + 1] ?? "") + (lines[j + 2] ?? ""));
    if (split && /^[+\-\u2212]$/.test(lines[j])) return split;
  }
  return null;
}

/** Every ticker → change pair on the page, in reading order (repeats kept). `known` drops other uppercase words. */
export function extractPairs(lines: readonly string[], known?: ReadonlySet<string>): Pair[] {
  const pairs: Pair[] = [];
  const accept = (ticker: string): string | null => (known && !known.has(ticker) ? null : ticker);
  lines.forEach((line, i) => {
    const joined = TICKER_PERCENT.exec(line.replace("\u2212", "-").replace("\u2013", "-"));
    if (joined?.[1] && joined[3]) {
      const change = normalizePercent(`${joined[2] ?? ""}${joined[3]}%`);
      const ticker = accept(joined[1].replace(/\.JK$/, ""));
      if (change && ticker) pairs.push({ ticker, change });
      return;
    }
    if (TICKER.test(line)) {
      const change = percentNear(lines, i);
      const ticker = accept(line.replace(/\.JK$/, ""));
      if (change && ticker) pairs.push({ ticker, change });
    }
  });
  return pairs;
}

/** One pair per ticker (first wins). Throws when a ticker shows two different numbers on one page. */
export function uniqueByTicker(pairs: readonly Pair[]): Pair[] {
  const seen = new Map<string, Pair>();
  for (const p of pairs) {
    const first = seen.get(p.ticker);
    if (first && first.change !== p.change) {
      throw new Error(`${p.ticker} shows ${first.change} and ${p.change} on the same page`);
    }
    if (!first) seen.set(p.ticker, p);
  }
  return [...seen.values()];
}

/** The "4 naik · 2 turun · 0 stagnan" strip. Missing counts stay null. */
export function extractBreadth(lines: readonly string[]): Breadth {
  const count = (label: string): number | null => {
    const i = lines.indexOf(label);
    const inline = lines.findIndex((l) => l.endsWith(` ${label}`));
    const raw = i > 0 ? lines[i - 1] : inline >= 0 ? lines[inline].split(" ")[0] : undefined;
    const n = Number(raw);
    return Number.isInteger(n) ? n : null;
  };
  return { naik: count("naik"), turun: count("turun"), stagnan: count("stagnan") };
}

export const factsDigest = (facts: unknown): string => sha256Hex(canonicalJson(facts));
