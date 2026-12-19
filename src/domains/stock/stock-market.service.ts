import { subDays } from "date-fns";
import { cache } from "react";
import { fetchHistorical, fetchQuote, fetchChart } from "@/lib/yahoo-finance";
import { cryptoPair, fetchCryptoIdrOHLC } from "@/lib/indodax";
import { computeChange, bigIntToNumber, decimalToNumber, serializePriceRow, serializeIndicator } from "@/lib/serialize";
import { INTERVAL, RANGE_DAYS, type DateRange, type IntradayInterval } from "@/lib/constants";
import { toDateKey } from "@/lib/utils";
import { getCompareColor } from "@/lib/compare-colors";
import { marketEngine } from "@/lib/market-engine";
import { stockRepository } from "./stock.repository";
import { technicalAnalysisService } from "./technical-analysis.service";
import { marketSnapshotService } from "./market-snapshot.service";
import { StockNotFoundError } from "./stock.errors";
import { stockCache } from "@/lib/cache";
import { getMarketStatusWithFallback } from "@/lib/market-hours";
import pLimit from "p-limit";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type PriceRow = { close: Prisma.Decimal; volume: bigint };

function dedupeStalePrices<T extends PriceRow>(prices: T[]): T[] {
  if (prices.length <= 1) return prices;
  const result = [prices[0]];
  for (let i = 1; i < prices.length; i++) {
    const prev = result[result.length - 1];
    if (prices[i].close.equals(prev.close) && prices[i].volume === prev.volume) continue;
    result.push(prices[i]);
  }
  return result;
}

export interface StockListRow {
  ticker: string;
  name: string;
  sector: string;
  listingBoard: string | null;
  close: number | null;
  change: number | null;
  changePercent: number | null;
  volume: number | null;
  rsi14: number | null;
  sma20: number | null;
  signalScore: number | null; // ret-qw5
}

function serializeIndicatorOrNull(indicator: Awaited<ReturnType<typeof stockRepository.findLatestIndicator>>) {
  if (!indicator) return null;
  return serializeIndicator(indicator);
}

// Memoize fetchStockBase per-request via React cache() (Next 16 server)
// Dedupe metadata + page double-fetch on /stocks/[ticker]
const fetchStockBase = cache(async (ticker: string) => {
  const stock = await stockRepository.findStockByTicker(ticker);
  if (!stock) throw new StockNotFoundError(ticker);

  const [rawPrices, week52, indicator, prevIndicator, scoreSeries] = await Promise.all([
    stockRepository.findLatestTradingPrices(stock.id, 35),
    stockRepository.getWeek52HighLow(stock.id),
    stockRepository.findLatestIndicator(stock.id, INTERVAL.DAY),
    stockRepository.findPrevIndicator(stock.id, INTERVAL.DAY),
    // ret-qw7: trajektori skor 5 sesi utk konteks arah di kartu skor
    prisma.stockIndicator.findMany({
      where: { stockId: stock.id, interval: INTERVAL.DAY },
      orderBy: { date: "desc" },
      take: 5,
      select: { date: true, signalScore: true },
    }),
  ]);

  const prices = dedupeStalePrices(rawPrices);

  const latest = prices[0];
  const prev = prices[1];
  const { close, prevClose, change, changePercent } = computeChange(latest, prev);

  return { stock, prices, latest, prev, prevClose, close, change, changePercent, week52, indicator, prevIndicator, scoreSeries };
});

function stripJkExt(t: string): string {
  return t.replace(/\.JK$/i, "");
}

export interface StockOgData {
  ticker: string;
  name: string;
  sector: string;
  /** Local /logos file (png|jpg|svg) jika ada — untuk story image. */
  logoFile: string | null;
  close: number | null;
  change: number | null;
  changePercent: number | null;
  signalLabel: string | null;
  rsi14: number | null;
  macdHist: number | null;
  smaStatus: string;
  isGorengan: boolean;
  volume: number | null;
  sparkline: number[];
  // Extra indicators (for Story card)
  stochK: number | null;
  stochD: number | null;
  adx: number | null;
  atr: number | null;
  supertrend: number | null;
  bbUpper: number | null;
  bbLower: number | null;
  obvTrend: string | null;
  // Trading plan
  tradingStrategy: string | null;
  entryPrice: number | null;
  tp1: number | null;
  tp1Source: string;
  tp2: number | null;
  sl: number | null;
  slSource: string;
  riskReward: number | null;
  confidence: string | null;
  tradingWarning: string | null;
}

export interface StockDetailBatchItem {
  stock: { id: number; ticker: string; name: string; sector: string };
  close: number | null;
  change: number | null;
  changePercent: number | null;
  week52High: number | null;
  week52Low: number | null;
  volume: number | null;
}

export const stockMarketService = {
  async getStockDetailsBatch(tickers: string[]): Promise<Record<string, StockDetailBatchItem>> {
    if (tickers.length === 0) return {};

    const stocks = await stockRepository.findStocksByTickers(tickers);
    const week52Map = await stockRepository.batchGetWeek52HighLow(stocks.map((s) => s.id));

    const entries = stocks.map((s) => {
      const prices = dedupeStalePrices(s.prices);
      const latest = prices[0];
      const prev = prices[1];
      const { close, change, changePercent } = computeChange(latest, prev);
      const w52 = week52Map.get(s.id);

      return [s.ticker, {
        stock: { id: s.id, ticker: s.ticker, name: s.name, sector: s.sector },
        close,
        change,
        changePercent,
        week52High: w52?.high52 ?? null,
        week52Low: w52?.low52 ?? null,
        volume: latest ? bigIntToNumber(latest.volume) : null,
      }] as const;
    });

    return Object.fromEntries(entries);
  },

  async getStockBatchWithIndicators(tickers: string[]) {
    if (tickers.length === 0) return [];

    const rows = await stockRepository.findStocksBatchLateral(tickers);

    // Map by ticker for fast lookup and preserving caller's input order
    const rowMap = new Map<string, (typeof rows)[0]>();
    for (const r of rows) {
      rowMap.set(r.ticker.toUpperCase(), r);
      if (r.ticker.endsWith(".JK")) {
        rowMap.set(r.ticker.replace(/\.JK$/, "").toUpperCase(), r);
      }
    }

    // Match requested tickers in order and deduplicate
    const seen = new Set<string>();
    const unique: (typeof rows)[0][] = [];
    for (const t of tickers) {
      const match = rowMap.get(t.trim().toUpperCase());
      if (match && !seen.has(match.ticker)) {
        seen.add(match.ticker);
        unique.push(match);
      }
    }

    return unique.map((s) => {
      const close = s.close;
      const prevClose = s.prevClose;
      const change = close !== null && prevClose !== null ? close - prevClose : null;
      const changePercent =
        close !== null && prevClose !== null ? marketEngine.pctChange(close, prevClose) : null;

      return {
        ticker: s.ticker,
        name: s.name,
        sector: s.sector,
        listingBoard: s.listingBoard ?? null,
        close,
        change,
        changePercent,
        volume: s.volume,
        open: s.open,
        high: s.high,
        low: s.low,
        prevClose,
        date: s.date ? s.date.toISOString() : null,
        rsi14: s.rsi14,
        sma20: s.sma20,
        signalScore: s.signalScore,
        signalLabel: s.signalLabel,
        macdHist: s.macdHist,
        isGorengan: s.isGorengan,
        indicators: {
          rsi14: s.rsi14,
          sma20: s.sma20,
          signalScore: s.signalScore,
          signalLabel: s.signalLabel,
          macdHist: s.macdHist,
          isGorengan: s.isGorengan,
        },
      };
    });
  },

  async getStockUniverse(sector?: string) {
    const cacheKey = `stock-universe:equity:${sector ?? "all"}`;
    const cached = stockCache.get(cacheKey);
    if (cached) return cached;

    const stocks = await stockRepository.findActiveStocksWithPrices(
      { assetClass: "EQUITY", ...(sector ? { sector } : {}) },
      false
    );

    const result = stocks.map((stock) => {
      const close = stock.close;
      const prevClose = stock.prevClose;
      const change = close !== null && prevClose !== null ? close - prevClose : null;
      const changePercent =
        close !== null && prevClose !== null ? marketEngine.pctChange(close, prevClose) : null;

      return {
        ticker: stock.ticker,
        name: stock.name,
        close,
        change,
        changePercent,
      };
    });

    stockCache.set(cacheKey, result, 300_000);
    return result;
  },

  async getStockList(sector?: string): Promise<StockListRow[]> {
    const cacheKey = `stock-list:equity:${sector ?? "all"}`;
    const cached = stockCache.get(cacheKey);
    if (cached) return cached as StockListRow[];

    // ponytail: /stocks is IDX-only; crypto has its own getCryptoList(). Keeps the two asset classes separated.
    const stocks = await stockRepository.findActiveStocksWithPrices({ assetClass: "EQUITY", ...(sector ? { sector } : {}) });

    const result = stocks.map((stock) => {
      const close = stock.close;
      const prevClose = stock.prevClose;
      const change = close !== null && prevClose !== null ? close - prevClose : null;
      const changePercent = close !== null && prevClose !== null ? marketEngine.pctChange(close, prevClose) : null;

      return {
        ticker: stock.ticker,
        name: stock.name,
        sector: stock.sector,
        listingBoard: stock.listingBoard ?? null,
        close,
        change,
        changePercent,
        volume: stock.volume,
        rsi14: stock.rsi14,
        sma20: stock.sma20,
        // ret-qw5: skor 0-1 utk kolom landing SEO (kalender dividen/asing/modal 100rb)
        signalScore: stock.signalScore,
      };
    });

    stockCache.set(cacheKey, result, 300_000);
    return result;
  },

  async getCryptoList(): Promise<StockListRow[]> {
    const cacheKey = "crypto-list";
    const cached = stockCache.get(cacheKey);
    if (cached) return cached as StockListRow[];

    const stocks = await stockRepository.findActiveStocksWithPrices({ assetClass: "CRYPTO" });

    const result = stocks.map((stock) => {
      const close = stock.close;
      const prevClose = stock.prevClose;
      const change = close !== null && prevClose !== null ? close - prevClose : null;
      const changePercent = close !== null && prevClose !== null ? marketEngine.pctChange(close, prevClose) : null;

      return {
        ticker: stock.ticker,
        name: stock.name,
        sector: stock.sector,
        listingBoard: stock.listingBoard ?? null,
        close,
        change,
        changePercent,
        volume: stock.volume,
        rsi14: stock.rsi14,
        sma20: stock.sma20,
        signalScore: stock.signalScore, // ret-qw5 (crypto: null-safe)
      };
    });

    stockCache.set(cacheKey, result, 300_000);
    return result;
  },

  async getStockDetail(ticker: string) {
    const base = await fetchStockBase(ticker);

    return {
      stock: { id: base.stock.id, ticker: base.stock.ticker, name: base.stock.name, sector: base.stock.sector, isActive: base.stock.isActive },
      latest: {
        open: base.latest ? decimalToNumber(base.latest.open) : null,
        high: base.latest ? decimalToNumber(base.latest.high) : null,
        low: base.latest ? decimalToNumber(base.latest.low) : null,
        close: base.close,
        volume: base.latest ? bigIntToNumber(base.latest.volume) : null,
        date: base.latest?.date ?? null,
      },
      prevClose: base.prevClose,
      close: base.close,
      change: base.change,
      changePercent: base.changePercent,
      week52High: decimalToNumber(base.week52._max.high),
      week52Low: decimalToNumber(base.week52._min.low),
      indicator: serializeIndicatorOrNull(base.indicator),
    };
  },

  async getStockDetailForPage(ticker: string) {
    const base = await fetchStockBase(ticker);

    return {
      stock: {
        id: base.stock.id, ticker: base.stock.ticker, name: base.stock.name, sector: base.stock.sector,
        assetClass: base.stock.assetClass,
        logo: base.stock.logo, industry: base.stock.industry, subIndustry: base.stock.subIndustry,
        subSector: base.stock.subSector, listingBoard: base.stock.listingBoard,
        listingDate: base.stock.listingDate, address: base.stock.address,
        phone: base.stock.phone, email: base.stock.email, website: base.stock.website,
        businessActivity: base.stock.businessActivity,
        listedShares: base.stock.listedShares,
        foreignOwnershipPercent: base.stock.foreignOwnershipPercent,
        isinCode: base.stock.isinCode,
      },
      prices: base.prices.slice(0, 21),
      latest: base.latest,
      prevClose: base.prevClose,
      close: base.close,
      change: base.change,
      changePercent: base.changePercent,
      week52High: decimalToNumber(base.week52._max.high),
      week52Low: decimalToNumber(base.week52._min.low),
      indicator: serializeIndicatorOrNull(base.indicator),
      prevIndicator: serializeIndicatorOrNull(base.prevIndicator),
      // ret-qw7: urut tua→baru utk narasi "0,41 → 0,66 (menguat)"
      scoreSeries: (base.scoreSeries ?? [])
        .slice()
        .reverse()
        .map((r: { date: Date; signalScore: unknown }) => ({ date: r.date.toISOString(), score: r.signalScore === null ? null : Number(r.signalScore as number) })),
    };
  },

  async getStockOgData(ticker: string): Promise<StockOgData> {
    const base = await fetchStockBase(ticker);
    const indicator = serializeIndicatorOrNull(base.indicator);

    // Local logo file (same chain as StockLogo): png → jpg → svg (jpg palsu/WebP sudah dibersihkan)
    const t = stripJkExt(base.stock.ticker);
    const fs = await import("fs/promises");
    let logoFile: string | null = null;
    for (const ext of ["png", "jpg", "svg"]) {
      try {
        await fs.access(`public/logos/${t}.${ext}`);
        logoFile = `/logos/${t}.${ext}`;
        break;
      } catch { /* next */ }
    }

    // Serialize sparkline prices (last 30, oldest first)
    const sparkline = base.prices
      .slice(0, 30)
      .map((p) => decimalToNumber(p.close))
      .filter((v): v is number => v !== null)
      .reverse();

    // Build SMA status
    let smaStatus = "Netral";
    if (base.close !== null && indicator) {
      if (indicator.sma20 !== null && base.close > indicator.sma20) smaStatus = "Di Atas SMA20";
      else if (indicator.sma50 !== null && base.close > indicator.sma50) smaStatus = "Di Atas SMA50";
      else if (indicator.sma50 !== null && base.close < indicator.sma50) smaStatus = "Di Bawah SMA50";
      else if (indicator.sma20 !== null && base.close < indicator.sma20) smaStatus = "Di Bawah SMA20";
    }

    // Generate trading plan
    const latestHigh = base.latest ? decimalToNumber(base.latest.high) : null;
    const latestLow = base.latest ? decimalToNumber(base.latest.low) : null;
    const tradingPlan = (base.close !== null && latestHigh !== null)
      ? technicalAnalysisService.generateTradingPlan({
          currentPrice: base.close,
          high: latestHigh,
          low: latestLow ?? base.close,
          close: base.close,
          prevClose: base.prevClose ?? base.close,
          atr: indicator?.atr ?? null,
          rsi14: indicator?.rsi14 ?? null,
          sma20: indicator?.sma20 ?? null,
          sma50: indicator?.sma50 ?? null,
          sma200: indicator?.sma200 ?? null,
          macdHist: indicator?.macdHist ?? null,
          supertrend: indicator?.supertrend ?? null,
          obvTrend: indicator?.obvTrend ?? null,
          stochK: indicator?.stochK ?? null,
          stochD: indicator?.stochD ?? null,
          adx: indicator?.adx ?? null,
        })
      : null;

    const strategyMap: Record<string, string> = {
      MARKET_ENTRY: "Market Entry",
      BUY_ON_WEAKNESS: "Buy on Weakness",
      WAIT_AND_SEE: "Wait & See",
    };

    return {
      logoFile,
      ticker: base.stock.ticker,
      name: base.stock.name,
      sector: base.stock.sector ?? "",
      close: base.close,
      change: base.change,
      changePercent: base.changePercent,
      signalLabel: indicator?.signalLabel ?? null,
      rsi14: indicator?.rsi14 ?? null,
      macdHist: indicator?.macdHist ?? null,
      smaStatus,
      isGorengan: indicator?.isGorengan ?? false,
      volume: base.latest ? bigIntToNumber(base.latest.volume) : null,
      sparkline,
      stochK: indicator?.stochK ?? null,
      stochD: indicator?.stochD ?? null,
      adx: indicator?.adx ?? null,
      atr: indicator?.atr ?? null,
      supertrend: indicator?.supertrend ?? null,
      bbUpper: indicator?.bbUpper ?? null,
      bbLower: indicator?.bbLower ?? null,
      obvTrend: indicator?.obvTrend ?? null,
      tradingStrategy: tradingPlan ? strategyMap[tradingPlan.strategy] ?? tradingPlan.strategy : null,
      entryPrice: tradingPlan?.entry ?? null,
      tp1: tradingPlan?.tp1 ?? null,
      tp1Source: tradingPlan?.tp1Source ?? "",
      tp2: tradingPlan?.tp2 ?? null,
      sl: tradingPlan?.sl ?? null,
      slSource: tradingPlan?.slSource ?? "",
      riskReward: tradingPlan?.riskReward ?? null,
      confidence: tradingPlan?.confidence ?? null,
      tradingWarning: tradingPlan?.warnings[0] ?? tradingPlan?.suggestion ?? null,
    };
  },

  async getStockHistory(ticker: string, days: number) {
    const period1 = subDays(new Date(), days);
    const prices = await stockRepository.findPricesByTicker(ticker, { date: { gte: period1 } });

    if (prices.length === 0) throw new StockNotFoundError(ticker);

    return prices.map(serializePriceRow);
  },

  async getStockIntradayHistory(ticker: string, interval: IntradayInterval, days: number) {
    const stock = await stockRepository.findStockByTicker(ticker);
    if (!stock) throw new StockNotFoundError(ticker);

    // Crypto: Indodax intraday OHLC (24/7, no Yahoo intraday for BTC-IDR).
    if (stock.assetClass === "CRYPTO") {
      const info = cryptoPair(ticker);
      if (info) {
        const tf = interval === "5m" ? "15" : "60";
        const rows = await fetchCryptoIdrOHLC(info.symbol, days, tf);
        return rows.map((r) => ({
          date: Math.floor((r.date.getTime() + 7 * 3600 * 1000) / 1000),
          open: r.open,
          high: r.high,
          low: r.low,
          close: r.close,
          volume: r.volume,
          adjClose: null,
        }));
      }
    }

    // 1D weekend/pre-market trap (owner 24 Okt: RUNS.JK "no charts"): subDays(now,1)
    // on Sat evening lands AFTER Friday's close → Yahoo window misses the last
    // session entirely → 0 bars → empty chart. Same Monday pre-open. Fix: widen
    // the fetch window for 1D, then slice to the last trading day (WIB).
    const fetchDays = days === 1 ? 5 : days;
    const period1 = subDays(new Date(), fetchDays);
    let raw;
    try {
      raw = await fetchChart(ticker, {
        period1,
        period2: new Date(),
        interval,
      });
    } catch (err) {
      // fix-2026-11-09: Yahoo "No data found, symbol may be delisted" = ticker tak dikenal
      // (bot/halaman zombie) → 404 bersih (StockNotFoundError), bukan 500 + noise AppErrorLog.
      const msg = err instanceof Error ? err.message : String(err);
      if (/no data found|delisted/i.test(msg)) throw new StockNotFoundError(ticker);
      throw err;
    }

    const mapped = raw.map((row) => ({
      date: (() => {
        const ms = row.date instanceof Date ? row.date.getTime() : new Date(row.date).getTime();
        // Shift UTC→WIB (+7h) so TradingView (which treats all times as UTC) shows Jakarta time
        return Math.floor((ms + 7 * 3600 * 1000) / 1000);
      })(),
      open: row.open,
      high: row.high,
      low: row.low,
      close: row.close,
      volume: row.volume,
      adjClose: row.adjClose ?? null,
    }));

    if (days !== 1 || mapped.length === 0) return mapped;
    // Keep only bars from the last trading day (date field is WIB-shifted).
    const wibDay = (tsSec: number) => new Date(tsSec * 1000).toISOString().slice(0, 10);
    const lastDay = wibDay(mapped[mapped.length - 1].date);
    return mapped.filter((r) => wibDay(r.date) === lastDay);
  },

  /** Tanggal bar EOD terakhir level pasar (basis "sesi terakhir" untuk stale-badge saham). */
  async getMarketLatestPriceDate(): Promise<Date | null> {
    const cached = stockCache.get("market-latest-price-date");
    if (cached instanceof Date) return cached;
    const d = await stockRepository.findLatestPriceDate();
    if (d) stockCache.set("market-latest-price-date", d, 300_000);
    return d ?? null;
  },

  async getMarketOverview(): Promise<{
    gainers: { ticker: string; name: string; sector: string; close: number | null; changePercent: number }[];
    losers: { ticker: string; name: string; sector: string; close: number | null; changePercent: number }[];
    sectors: Record<string, { avgChange: number; count: number }>;
    advancersCount: number;
    declinersCount: number;
    unchangedCount: number;
  }> {
    // ref-2026-10-17-01: SATU PINTU — this method is now a thin adapter over
    // marketSnapshotService (raw-SQL prev-close via JOIN LATERAL, session =
    // last volume>0 date). The old in-memory computeChange/dedupeStalePrices
    // sweep was one of four parallel paths that drifted (PTMR +55,83 vs BSWD
    // +25; 592 vs 593). Public shape kept identical so home/berita/api/market
    // and community-agent keep compiling unchanged.
    const snap = await marketSnapshotService.getSnapshot();
    const result = {
      gainers: snap.gainers,
      losers: snap.losers,
      sectors: snap.sectors,
      advancersCount: snap.breadth.advancers,
      declinersCount: snap.breadth.decliners,
      unchangedCount: snap.breadth.unchanged,
    };
    return result;
  },

  async getSparklines(): Promise<Record<string, number[]>> {
    const cached = stockCache.get("sparklines");
    if (cached) return cached as Record<string, number[]>;

    const since = new Date(Date.now() - 10 * 86400000);
    const prices = await stockRepository.getSparklineData(since);

    const grouped: Record<string, number[]> = {};
    for (const p of prices) {
      const close = decimalToNumber(p.close);
      if (close === null) continue;
      const ticker = p.stock.ticker;
      if (!grouped[ticker]) grouped[ticker] = [];
      grouped[ticker].push(close);
    }

    const sparklines: Record<string, number[]> = {};
    for (const [ticker, arr] of Object.entries(grouped)) {
      sparklines[ticker] = arr.slice(-7);
    }

    stockCache.set("sparklines", sparklines, 300_000);
    return sparklines;
  },

  async stockExists(ticker: string): Promise<boolean> {
    const stock = await stockRepository.findStockByTicker(ticker);
    return !!stock;
  },

  getLatestPriceDate() {
    return stockRepository.getLatestPriceDate();
  },

  async getMarketStatusForPage() {
    const [marketStatus, latestPrice] = await Promise.all([
      getMarketStatusWithFallback(),
      stockRepository.getLatestPriceDate(),
    ]);
    return { marketStatus, latestPrice };
  },

  async backfillStock(ticker: string, days = 500): Promise<number> {
    const stock = await stockRepository.findStockByTicker(ticker);
    if (!stock) throw new StockNotFoundError(ticker);

    const period1 = subDays(new Date(), days);
    const rows = await fetchHistorical(ticker, period1, new Date());

    if (rows.length === 0) return 0;

    return stockRepository.batchUpsertPrices(stock.id, rows);
  },

  async updateLatestPrice(ticker: string): Promise<void> {
    const stock = await stockRepository.findStockByTicker(ticker);
    if (!stock) throw new StockNotFoundError(ticker);

    const quote = await fetchQuote(ticker);
    const price = quote.regularMarketPrice;
    if (price === null) {
      console.warn(`No price data for ${ticker} (marketState: ${quote.marketState})`);
      return;
    }

    // Quote-time stamping — a wall-clock date mints exact-duplicate weekend rows
    // when the market is closed (Yahoo re-serves Friday's quote).
    const marketTime = quote.regularMarketTime;
    const date = marketTime && marketTime > 0 ? new Date(marketTime * 1000) : new Date();
    await stockRepository.upsertStockPrice(stock.id, date, {
      open: quote.regularMarketOpen ?? quote.regularMarketPreviousClose ?? price,
      high: quote.regularMarketDayHigh ?? price,
      low: quote.regularMarketDayLow ?? price,
      close: price,
      volume: BigInt(Math.round(quote.regularMarketVolume ?? 0)),
    });
  },

  async updateAllStocks(): Promise<void> {
    // IDX equities only — crypto has its own 24/7 refresh path (refreshCryptoPrices).
    const stocks = (await stockRepository.findActiveStocks()).filter(
      (s) => s.assetClass !== "CRYPTO",
    );

    const limit = pLimit(5);
    const results = await Promise.allSettled(
      stocks.map((stock) => limit(async () => {
        await this.updateLatestPrice(stock.ticker);
      }))
    );

    const failures = results.filter((r) => r.status === "rejected").length;
    if (failures > 0) console.error(`${failures} stocks failed to update`);
  },

  // Crypto is 24/7 — refresh latest IDR OHLC from Indodax daily (incl. weekends).
  async refreshCryptoPrices(): Promise<void> {
    const stocks = (await stockRepository.findActiveStocks()).filter(
      (s) => s.assetClass === "CRYPTO",
    );
    for (const s of stocks) {
      const info = cryptoPair(s.ticker);
      if (!info) continue;
      try {
        const ohlc = await fetchCryptoIdrOHLC(info.symbol, 3);
        if (ohlc.length === 0) continue;
        await stockRepository.batchUpsertTodayPrices(
          ohlc.map((r) => ({
            stockId: s.id,
            date: r.date,
            open: r.open,
            high: r.high,
            low: r.low,
            close: r.close,
            volume: BigInt(Math.round(r.volume)),
          })),
        );
      } catch (e) {
        console.error(`[crypto-refresh] ${s.ticker}:`, e);
      }
    }
  },

  async getCompareData(tickers: string[], range: DateRange) {
    const days = RANGE_DAYS[range];
    const period1 = subDays(new Date(), days);

    const stocks = await stockRepository.findStocksByTickers(tickers);
    if (stocks.length === 0) throw new StockNotFoundError(tickers.join(","));

    const stockIds = stocks.map((s) => s.id);

    // Batch queries instead of N+1
    const [week52Map, yearStartMap, avgVolumeMap] = await Promise.all([
      stockRepository.batchGetWeek52HighLow(stockIds),
      stockRepository.batchGetYearStartPrices(stockIds),
      stockRepository.findAvgVolumeByStockIds(stockIds),
    ]);

    const perStockData = await Promise.all(
      stocks.map(async (s) => {
        const [priceHistory, indicator, fundamental] = await Promise.all([
          stockRepository.findPricesByTicker(s.ticker, { date: { gte: period1 } }),
          stockRepository.findLatestIndicator(s.id, INTERVAL.DAY),
          stockRepository.findLatestFundamental(s.id),
        ]);
        return { stockId: s.id, priceHistory, indicator, fundamental };
      }),
    );

    // Common start date for fair comparison: latest first-date among all stocks.
    // Without this, a stock with 1 month of data starts at 0% from last month,
    // making its comparison misleading vs a stock with 6 months from January.
    const commonStart = perStockData
      .map((p) => p?.priceHistory?.[0]?.date)
      .filter(Boolean)
      .map((d) => new Date(d as string | Date))
      .sort((a, b) => b.getTime() - a.getTime())[0];

    const results = stocks.map((s, idx) => {
      const prices = dedupeStalePrices(s.prices);
      const latest = prices[0];
      const prev = prices[1];
      const { close, prevClose, change, changePercent } = computeChange(latest, prev);
      const w52 = week52Map.get(s.id);
      const perStock = perStockData[idx];

      const history = (() => {
        const hist = perStock?.priceHistory ?? [];
        if (!hist.length) return [];
        // Trim to common start date so all stocks compare from the same baseline
        const trimmed = commonStart ? hist.filter((p) => new Date(p.date) >= commonStart) : hist;
        if (!trimmed.length) return [];
        const firstClose = decimalToNumber(trimmed[0].close) ?? 0;
        return trimmed.map((p) => {
          const pClose = decimalToNumber(p.close) ?? 0;
          return {
            time: toDateKey(p.date),
            value: firstClose !== 0 ? Number(((marketEngine.pctChange(pClose, firstClose) ?? 0)).toFixed(2)) : 0,
          };
        });
      })();

      const indicatorData = perStock?.indicator ? serializeIndicator(perStock.indicator) : null;

      const tradingPlan = latest && close
        ? technicalAnalysisService.generateTradingPlan({
            currentPrice: close,
            high: decimalToNumber(latest.high) ?? close,
            low: decimalToNumber(latest.low) ?? close,
            close,
            prevClose: prevClose ?? close,
            atr: indicatorData?.atr ?? null,
            rsi14: indicatorData?.rsi14 ?? null,
            sma20: indicatorData?.sma20 ?? null,
            sma50: indicatorData?.sma50 ?? null,
            sma200: indicatorData?.sma200 ?? null,
            macdHist: indicatorData?.macdHist ?? null,
            supertrend: indicatorData?.supertrend ?? null,
            obvTrend: indicatorData?.obvTrend ?? null,
            stochK: indicatorData?.stochK ?? null,
            stochD: indicatorData?.stochD ?? null,
            adx: indicatorData?.adx ?? null,
          })
        : null;

      const jan1Close = yearStartMap.get(s.id);
      const ytdReturn = jan1Close && close ? ((close - jan1Close) / jan1Close) * 100 : null;

      return {
        stockId: s.id,
        ticker: s.ticker,
        name: s.name,
        sector: s.sector,
        color: getCompareColor(idx),
        close,
        change,
        changePercent,
        volume: latest ? bigIntToNumber(latest.volume) : null,
        open: latest ? decimalToNumber(latest.open) : null,
        high: latest ? decimalToNumber(latest.high) : null,
        low: latest ? decimalToNumber(latest.low) : null,
        prevClose,
        week52High: w52?.high52 ?? null,
        week52Low: w52?.low52 ?? null,
        history,
        indicators: indicatorData,
        fundamentals: perStock?.fundamental
          ? {
              pe: decimalToNumber(perStock.fundamental.pe),
              forwardPe: decimalToNumber(perStock.fundamental.forwardPe),
              pb: decimalToNumber(perStock.fundamental.pb),
              eps: decimalToNumber(perStock.fundamental.eps),
              dividendYield: decimalToNumber(perStock.fundamental.dividendYield),
              marketCap: bigIntToNumber(perStock.fundamental.marketCap),
            }
          : null,
        tradingPlan,
        avgVolume: avgVolumeMap.get(s.id) ?? null,
        ytdReturn,
      };
    });

    return results;
  },

  // Passthrough methods for article domain (DDD compliance)
  async findStockByTicker(ticker: string) {
    return stockRepository.findStockByTicker(ticker);
  },

  async findLatestPrices(stockId: number, take: number) {
    return stockRepository.findLatestPrices(stockId, take);
  },

  async findLatestTradingPrices(stockId: number, take: number) {
    return stockRepository.findLatestTradingPrices(stockId, take);
  },

  async findLatestIndicator(stockId: number, interval: string) {
    return stockRepository.findLatestIndicator(stockId, interval);
  },

  async findPrevIndicator(stockId: number, interval: string) {
    return stockRepository.findPrevIndicator(stockId, interval);
  },

  async findLatestFundamental(stockId: number) {
    return stockRepository.findLatestFundamental(stockId);
  },

  async getWeek52HighLow(stockId: number) {
    return stockRepository.getWeek52HighLow(stockId);
  },

  async findStocksByTickersWithIndicators(tickers: string[]) {
    return stockRepository.findStocksByTickersWithIndicators(tickers);
  },

  async findActiveStocksWithPrices(
    where?: { sector?: string; assetClass?: "EQUITY" | "CRYPTO"; includeInactive?: boolean },
    includeIndicators = true
  ) {
    return stockRepository.findActiveStocksWithPrices(where, includeIndicators);
  },

  async findAvgVolumeByStockIds(stockIds: number[]) {
    return stockRepository.findAvgVolumeByStockIds(stockIds);
  },
};
