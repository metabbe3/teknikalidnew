import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { stripJk, formatVolume } from "@/lib/utils";
import { signalLabelId } from "@/lib/signal-label-id";
import { detectAnomalies, type DailyAnomaly } from "./daily-anomaly";
import { safeJsonLd } from "@/lib/safe-json-ld";
import {
  buildFaqJsonLd,
  type BuildFaqJsonLdParams,
  type FaqPageJsonLd,
  type FaqQuestionItem,
} from "@/lib/faq-jsonld";

export { buildFaqJsonLd, type BuildFaqJsonLdParams, type FaqPageJsonLd, type FaqQuestionItem };

export interface VerdictIndicatorInput {
  signalScore?: number | null;
  signalLabel?: string | null;
  rsi14?: number | null;
  smaCrossSignal?: string | null;
  emaCrossSignal?: string | null;
  isGorengan?: boolean | null;
  date?: Date | string | null;
  [key: string]: unknown;
}

/**
 * Pure function server-side deterministic verdict logic.
 * Tone "kamu", TANPA rekomendasi beli/jual ("untuk diwatch" / "kamu pantau" diizinkan).
 * Return null jika data kosong atau stale > 5 hari.
 */
export function buildVerdictLine(
  indicator: VerdictIndicatorInput | null | undefined,
): string | null {
  if (!indicator) return null;

  const hasData =
    indicator.signalScore != null ||
    indicator.signalLabel != null ||
    indicator.rsi14 != null ||
    indicator.smaCrossSignal != null ||
    indicator.emaCrossSignal != null;
  if (!hasData) return null;

  // Stale check: > 5 hari dari hari ini -> null
  if (indicator.date) {
    const d =
      typeof indicator.date === "string"
        ? new Date(indicator.date)
        : indicator.date;
    if (!isNaN(d.getTime())) {
      const diffMs = Date.now() - d.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      if (diffDays > 5) return null;
    }
  }

  const score =
    indicator.signalScore != null ? Number(indicator.signalScore) : null;
  const rsi = indicator.rsi14 != null ? Number(indicator.rsi14) : null;
  const ema = indicator.emaCrossSignal;
  const sma = indicator.smaCrossSignal;
  const label = (indicator.signalLabel || "").toLowerCase();

  const isBull =
    ema === "bullish" ||
    sma === "golden_cross" ||
    (score != null && score > 0.15) ||
    /bullish|beli|accumulate|menguat/.test(label);

  const isBear =
    ema === "bearish" ||
    sma === "death_cross" ||
    (score != null && score < -0.15) ||
    /bearish|jual|sell|melemah/.test(label);

  if (isBull) {
    if (ema === "bullish" && rsi != null && rsi >= 50 && rsi < 70) {
      return `EMA bullish dan RSI ${Math.round(rsi)} menunjukkan momentum menguat dan belum overbought, menarik untuk kamu watch.`;
    }
    if (rsi != null && rsi >= 70) {
      return `Momentum tren sangat kuat namun RSI ${Math.round(rsi)} sudah di area overbought, kamu perlu disiplin batasi risiko jika ingin watch.`;
    }
    if (sma === "golden_cross") {
      return `Terbentuk Golden Cross mengindikasikan tren kenaikan solid, sinyal positif untuk kamu cermati di watchlist.`;
    }
    if (score != null && score >= 0.5) {
      return `Sinyal teknikal kuat di zona bullish dengan akumulasi terjaga, layak kamu masukkan ke radar pantauan.`;
    }
    return `Momentum teknikal menguat dan pergerakan harga terjaga positif, menarik untuk kamu watch perkembangannya.`;
  }

  if (isBear) {
    if (rsi != null && rsi <= 30) {
      return `Tekanan penurunan intens hingga menyentuh area oversold (RSI ${Math.round(rsi)}), kamu bisa cermati potensi technical rebound namun tetap waspada.`;
    }
    if (sma === "death_cross") {
      return `Terbentuk Death Cross menandakan tren jangka menengah melemah, sebaiknya kamu berhati-hati dan tunggu harga stabil.`;
    }
    if (ema === "bearish") {
      return `EMA bergerak bearish menunjukkan tekanan penurunan masih dominan, waspadai koreksi lanjutan sebelum kamu mengambil keputusan.`;
    }
    if (score != null && score <= -0.5) {
      return `Sinyal teknikal berada di zona bearish dengan risiko koreksi terbuka, prioritaskan proteksi modal kamu.`;
    }
    return `Tekanan penurunan masih dominan dan indikator cenderung melemah, sebaiknya kamu tunggu sinyal konfirmasi pembalikan arah.`;
  }

  // Netral
  if (rsi != null && rsi >= 45 && rsi <= 55) {
    return `Pergerakan harga dan indikator masih berkonsolidasi di area netral, kamu bisa tunggu konfirmasi breakout arah pergerakan.`;
  }
  return `Kondisi teknikal relatif berimbang tanpa arah tren yang dominan, kamu bisa pantau level support dan resistance terdekat.`;
}

function formatAsOfDate(d: Date | string | null | undefined): string {
  if (!d) return "";
  const dateObj = typeof d === "string" ? new Date(d) : d;
  if (isNaN(dateObj.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dateObj);
}

export interface DailyAnalysisBlockProps {
  ticker: string;
  className?: string;
}

/**
 * Error logging throttle guard to prevent log spamming during heavy crawler / SSR load.
 * Logs console.error at most once per cooldown window (default 60s).
 */
let lastLoggedErrorTime = 0;
const LOG_ERROR_COOLDOWN_MS = 60_000;

export function resetDailyAnalysisErrorThrottle(): void {
  lastLoggedErrorTime = 0;
}

export function logDailyAnalysisError(error: unknown, ticker?: string): void {
  const now = Date.now();
  if (now - lastLoggedErrorTime >= LOG_ERROR_COOLDOWN_MS) {
    lastLoggedErrorTime = now;
    const msg = error instanceof Error ? error.message : String(error);
    console.error(
      `[DailyAnalysisBlock] DB error or timeout${ticker ? ` (${ticker})` : ""}: ${msg}`,
    );
  }
}

/**
 * Native Promise.race timeout guard (AbortSignal-style).
 * Melempar timeout Error jika promise melebihi timeoutMs.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 3000,
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Query timeout (> ${timeoutMs}ms)`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Resilient timeout & error guard untuk query database.
 * Jika query melebihi timeoutMs atau melempar DB error:
 * Ditangkap, dicatat ke console.error sekali (anti-spam), dan mengembalikan null ("anggap gagal → null").
 */
export async function withTimeoutGuard<T>(
  promise: Promise<T>,
  timeoutMs = 3000,
  ticker?: string,
): Promise<T | null> {
  try {
    return await withTimeout(promise, timeoutMs);
  } catch (err) {
    logDailyAnalysisError(err, ticker);
    return null;
  }
}

export interface DailyAnalysisModel {
  clean: string;
  faqJsonLd: FaqPageJsonLd | null;
  /** safeJsonLd(faqJsonLd), built inside the loader so the component only prints it. */
  faqJsonLdHtml: string | null;
  asOf: string;
  verdictLine: string;
  topAnomalies: DailyAnomaly[];
  scoreFormatted: string;
  labelText: string;
  scoreColor: string;
  crossFact: string;
  volumeFact: string;
}

type IndicatorRow = {
  date: Date;
  signalScore: number | null;
  signalLabel: string | null;
  rsi14: number | null;
  smaCrossSignal: string | null;
  emaCrossSignal: string | null;
  isGorengan: boolean | null;
};

type PriceRow = {
  date: Date;
  close: number | null;
  prevClose: number | null;
  volume: number | null;
};

/** The three spellings the Stock table may hold for one ticker: canonical, raw, bare. */
function tickerVariants(ticker: string): {
  clean: string;
  canonicalTicker: string;
  rawTicker: string;
} {
  const clean = stripJk(ticker).toUpperCase();
  return { clean, canonicalTicker: `${clean}.JK`, rawTicker: ticker.toUpperCase() };
}

/** 1. Latest StockIndicator rows for the ticker (latest + prev = take 2); null on error or timeout. */
async function fetchLatestIndicators(
  canonicalTicker: string,
  rawTicker: string,
  clean: string,
): Promise<IndicatorRow[] | null> {
  const rows = prisma.$queryRaw<IndicatorRow[]>(Prisma.sql`
      SELECT
        si.date,
        si."signalScore"::float8 AS "signalScore",
        si."signalLabel",
        si.rsi14::float8 AS rsi14,
        si."smaCrossSignal",
        si."emaCrossSignal",
        si."isGorengan"
      FROM "StockIndicator" si
      JOIN "Stock" s ON s.id = si."stockId"
      WHERE (s.ticker = ${canonicalTicker} OR s.ticker = ${rawTicker} OR s.ticker = ${clean})
        AND si.interval = '1d'
      ORDER BY si.date DESC
      LIMIT 2
    `);
  return withTimeoutGuard(rows, 3000, clean);
}

/** 2. The last 21 StockPrice sessions (LAG window StockPrice); null on error or timeout. */
async function fetchRecentPrices(
  canonicalTicker: string,
  rawTicker: string,
  clean: string,
): Promise<PriceRow[] | null> {
  const rows = prisma.$queryRaw<PriceRow[]>(Prisma.sql`
      WITH recent AS (
        SELECT
          p.date,
          p.close::float8 AS close,
          p.volume::float8 AS volume,
          LAG(p.close::float8) OVER (ORDER BY p.date ASC) AS "prevClose"
        FROM (
          SELECT p.date, p.close, p.volume
          FROM "StockPrice" p
          JOIN "Stock" s ON s.id = p."stockId"
          WHERE (s.ticker = ${canonicalTicker} OR s.ticker = ${rawTicker} OR s.ticker = ${clean})
            AND (p.volume > 0 OR s.ticker LIKE '^%')
          ORDER BY p.date DESC
          LIMIT 21
        ) p
      )
      SELECT * FROM recent ORDER BY date DESC
    `);
  return withTimeoutGuard(rows, 3000, clean);
}

/** Over 5 days old, or an unparsable date: stale is silent (null, no skeleton, no log). */
function isStaleIndicator(date: Date, now: Date): boolean {
  const indDate = new Date(date);
  if (isNaN(indDate.getTime())) return true;
  const ageDays = (now.getTime() - indDate.getTime()) / (1000 * 60 * 60 * 24);
  return ageDays > 5;
}

/**
 * Latest close vs the session before it, and the latest volume vs the mean of the up to
 * 20 sessions before it (N minimal = 21 rows). No guard here on purpose: a malformed row
 * throws, and the loader's catch turns that into null plus one throttled log.
 */
function computePriceFacts(priceRows: PriceRow[]): {
  latestPrice: PriceRow | null;
  avgVol20: number | null;
  priceChangePct: number | null;
  volumeRatio: number | null;
} {
  const latestPrice = priceRows[0] ?? null;
  let avgVol20: number | null = null;
  if (priceRows.length > 1) {
    const prevSessions = priceRows.slice(1, 21);
    const sum = prevSessions.reduce((acc, row) => acc + (row.volume ?? 0), 0);
    avgVol20 = sum / prevSessions.length;
  }

  let priceChangePct: number | null = null;
  if (
    latestPrice?.close != null &&
    latestPrice?.prevClose != null &&
    latestPrice.prevClose > 0
  ) {
    priceChangePct =
      ((latestPrice.close - latestPrice.prevClose) / latestPrice.prevClose) * 100;
  }

  let volumeRatio: number | null = null;
  if (latestPrice?.volume != null && avgVol20 != null && avgVol20 > 0) {
    volumeRatio = latestPrice.volume / avgVol20;
  }

  return { latestPrice, avgVol20, priceChangePct, volumeRatio };
}

/** Tailwind class for the score: bullish above +0.15, bearish below −0.15, else neutral. */
function scoreColorClass(scoreNum: number | null): string {
  if (scoreNum == null) return "text-text-secondary font-semibold";
  if (scoreNum > 0.15) return "text-bullish font-semibold";
  if (scoreNum < -0.15) return "text-bearish font-semibold";
  return "text-text-secondary font-semibold";
}

/** Fact 1: the signal score as the block prints it (sign, decimal comma, label, colour). */
function formatScore(indicator: VerdictIndicatorInput): {
  scoreFormatted: string;
  labelText: string;
  scoreColor: string;
} {
  const scoreNum = indicator.signalScore != null ? Number(indicator.signalScore) : null;
  const scoreFormatted =
    scoreNum != null
      ? `${scoreNum >= 0 ? "+" : ""}${scoreNum.toFixed(2).replace(".", ",")}`
      : "—";
  return {
    scoreFormatted,
    labelText: signalLabelId(indicator.signalLabel),
    scoreColor: scoreColorClass(scoreNum),
  };
}

/** Fact 2: the most recent moving-average cross (SMA first), or the neutral line. */
function buildCrossFact(indicator: VerdictIndicatorInput): string {
  if (indicator.smaCrossSignal === "golden_cross") {
    return "Terbentuk Golden Cross (SMA 50 memotong ke atas SMA 200) — indikasi tren jangka menengah menguat";
  }
  if (indicator.smaCrossSignal === "death_cross") {
    return "Terbentuk Death Cross (SMA 50 memotong ke bawah SMA 200) — indikasi tren jangka menengah melemah";
  }
  if (indicator.emaCrossSignal === "bullish") {
    return "EMA 12 melintas ke atas EMA 26 — momentum jangka pendek menguat";
  }
  if (indicator.emaCrossSignal === "bearish") {
    return "EMA 12 melintas ke bawah EMA 26 — momentum jangka pendek melemah";
  }
  return "Posisi moving average netral tanpa sinyal cross baru";
}

/** Fact 3: the latest volume against the 20-session mean. */
function buildVolumeFact(latestPrice: PriceRow | null, avgVol20: number | null): string {
  if (latestPrice?.volume == null) return "Data volume perdagangan belum tersedia";
  const volStr = formatVolume(latestPrice.volume);
  if (avgVol20 === null || !(avgVol20 > 0)) return `${volStr} lembar`;
  const ratio = latestPrice.volume / avgVol20;
  const ratioStr = ratio.toFixed(1).replace(".", ",");
  if (ratio >= 1.2) {
    return `${volStr} (${ratioStr}x di atas rata-rata 20 sesi — minat transaksi tinggi)`;
  }
  if (ratio <= 0.8) {
    return `${volStr} (${ratioStr}x di bawah rata-rata 20 sesi — perdagangan relatif sepi)`;
  }
  return `${volStr} (${ratioStr}x rata-rata 20 sesi — volume normal)`;
}

/**
 * Data and facts for the block. null — and one throttled log — when a query fails or times
 * out, or the data is missing or stale. Kept apart from the JSX so the component has no
 * try/catch around rendering (react-hooks/error-boundaries): rendering errors were never
 * caught by it anyway; only the loading errors were, and still are.
 */
export async function loadDailyAnalysisModel(ticker: string): Promise<DailyAnalysisModel | null> {
  try {
    const { clean, canonicalTicker, rawTicker } = tickerVariants(ticker);

    const indicators = await fetchLatestIndicators(canonicalTicker, rawTicker, clean);
    const indicator = indicators?.[0] ?? null;
    const prevIndicator = indicators?.[1] ?? null;
    if (!indicator) return null;
    if (isStaleIndicator(indicator.date, new Date())) return null;

    const priceRows = await fetchRecentPrices(canonicalTicker, rawTicker, clean);
    if (!priceRows) return null;
    const { latestPrice, avgVol20, priceChangePct, volumeRatio } = computePriceFacts(priceRows);

    const anomalies = detectAnomalies({
      ticker: clean,
      indicator,
      priceChangePct,
      volumeRatio,
      prevIndicator,
    });
    const topAnomalies = anomalies.slice(0, 2);

    const verdictLine = buildVerdictLine(indicator);
    if (!verdictLine) return null;

    const { scoreFormatted, labelText, scoreColor } = formatScore(indicator);
    const crossFact = buildCrossFact(indicator);
    const volumeFact = buildVolumeFact(latestPrice, avgVol20);
    const asOf = formatAsOfDate(indicator.date);

    const faqJsonLd = buildFaqJsonLd({
      ticker: clean,
      verdictLine,
      facts: [
        `Skor sinyal: ${scoreFormatted} (${labelText}) pada skala −1 s.d. +1`,
        `Moving Average: ${crossFact}`,
        `Volume: ${volumeFact}`,
      ],
      asOf,
    });

    const faqJsonLdHtml = faqJsonLd ? safeJsonLd(faqJsonLd) : null;

    return { clean, faqJsonLd, faqJsonLdHtml, asOf, verdictLine, topAnomalies, scoreFormatted, labelText, scoreColor, crossFact, volumeFact };
  } catch (err) {
    logDailyAnalysisError(err, ticker);
    return null;
  }
}

export async function DailyAnalysisBlock({
  ticker,
  className,
}: DailyAnalysisBlockProps) {
  const model = await loadDailyAnalysisModel(ticker);
  if (!model) return null;
  const { clean, faqJsonLd, faqJsonLdHtml, asOf, verdictLine, topAnomalies, scoreFormatted, labelText, scoreColor, crossFact, volumeFact } = model;

  return (
    <section
      id="analis-hari-ini"
      className={className ?? "mt-3 pt-3 border-t border-border/60 space-y-2.5"}
      aria-label={`Analis hari ini ${clean}`}
    >
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: faqJsonLdHtml ?? "" }}
        />
      )}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-serif text-sm font-semibold text-text-primary">
          Analis Hari Ini · {clean}
        </h3>
        {asOf && (
          <span className="text-[11px] font-medium text-text-tertiary">
            Data per {asOf}
          </span>
        )}
      </div>

      {/* (a) Verdict 1 baris */}
      <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
        <strong className="font-semibold text-text-primary">Verdict:</strong>{" "}
        {verdictLine}
      </p>

      {/* Top-2 anomali hari ini (bullet badge, tidak render jika kosong) */}
      {topAnomalies.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5" aria-label="Anomali teknikal hari ini">
          {topAnomalies.map((anomali, idx) => (
            <div
              key={idx}
              className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/5 px-2.5 py-0.5 text-xs text-text-secondary"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />
              <strong className="font-semibold text-text-primary">{anomali.label}:</strong>
              <span>{anomali.detail}</span>
            </div>
          ))}
        </div>
      )}

      {/* (b) 3 bullet fakta angka */}
      <ul className="space-y-1 text-xs text-text-secondary">
        <li className="flex items-start gap-1.5">
          <span className="text-accent shrink-0 font-bold">•</span>
          <span>
            <strong className="font-semibold text-text-primary">Skor sinyal:</strong>{" "}
            <span className={scoreColor}>
              {scoreFormatted} ({labelText})
            </span>
            <span className="text-text-tertiary"> pada skala −1 s.d. +1</span>
          </span>
        </li>
        <li className="flex items-start gap-1.5">
          <span className="text-accent shrink-0 font-bold">•</span>
          <span>
            <strong className="font-semibold text-text-primary">Moving Average:</strong>{" "}
            {crossFact}
          </span>
        </li>
        <li className="flex items-start gap-1.5">
          <span className="text-accent shrink-0 font-bold">•</span>
          <span>
            <strong className="font-semibold text-text-primary">Volume:</strong>{" "}
            {volumeFact}
          </span>
        </li>
      </ul>

      {/* Link internal sinyal screener */}
      <div className="pt-0.5">
        <Link
          href="/stocks?view=screener"
          className="inline-flex items-center text-xs font-medium text-accent hover:underline"
        >
          Lihat semua sinyal hari ini →
        </Link>
      </div>

      {/* (c) Link Tanya AI (Wave-7: instrumented via DailyAnalysisCta) */}
      <div className="pt-0.5">
      </div>
    </section>
  );
}
export default DailyAnalysisBlock;
