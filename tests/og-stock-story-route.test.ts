// Characterisation of GET /api/og/stock-story (T-002, lint pass slice 2). Written BEFORE the route's JSX
// tree moved out of its try/catch: every test pins what the handler builds for a given record, quote and
// file outcome, so the move changes nothing the client can see. `next/og`, the stock service, the quote
// fetcher, the QR library and file reads are replaced: the test reads the element tree handed to
// ImageResponse.
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import type { NextRequest } from "next/server";
import type { StockOgData } from "@/domains/stock/stock-market.service";
import { GET } from "@/app/api/og/stock-story/route";

type Quote = {
  regularMarketPrice: number | null;
  regularMarketChange?: number | null;
  regularMarketChangePercent?: number | null;
};
type QuoteRow = { ticker: string; quote: Quote | null };

const h = vi.hoisted(() => {
  class FakeImageResponse {
    constructor(
      readonly element: unknown,
      readonly options: unknown,
    ) {}
  }
  return {
    FakeImageResponse,
    getStockOgData: vi.fn<(ticker: string) => Promise<StockOgData>>(),
    fetchQuotesBatch: vi.fn<(tickers: string[]) => Promise<QuoteRow[]>>(),
    readFile: vi.fn<(file: string | Buffer | URL) => Promise<string | Buffer>>(),
    toDataURL: vi.fn<(text: string, options?: unknown) => Promise<string>>(),
  };
});

vi.mock("next/og", () => ({ ImageResponse: h.FakeImageResponse }));
vi.mock("@/domains/stock/stock-market.service", () => ({
  stockMarketService: { getStockOgData: h.getStockOgData },
}));
vi.mock("@/lib/yahoo-finance", () => ({ fetchQuotesBatch: h.fetchQuotesBatch }));
vi.mock("qrcode", () => ({ default: { toDataURL: h.toDataURL } }));
vi.mock("fs/promises", () => ({ default: { readFile: h.readFile } }));

type Element = { type: unknown; props: { children?: unknown } & Record<string, unknown> };
type Image = InstanceType<typeof h.FakeImageResponse>;

const CACHE_HEADERS = { "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=600" };
const FULL_OPTIONS = { width: 1080, height: 1920, headers: CACHE_HEADERS };
const FALLBACK_OPTIONS = { width: 1080, height: 1920 };
const QR_URL =
  "https://teknikal.id/stocks/BBCA?utm_source=social&utm_medium=og-qr&utm_campaign=bbca";
const QR_OPTIONS = { margin: 0, width: 480, color: { dark: "#0f172aff", light: "#ffffffff" } };
const QR_PNG = "data:image/png;base64,QR";
const BRAND_LOGO = `data:image/png;base64,${Buffer.from("logo").toString("base64")}`;
const STOCK_LOGO = `data:image/svg+xml;base64,${Buffer.from("emit").toString("base64")}`;
// fixed clock 2026-12-19T04:00:00Z (11:00 WIB): the stamp reads the date in id-ID
const STAMP = "SNAPSHOT 19 DES 2026";

const record: StockOgData = {
  ticker: "BBCA.JK",
  name: "Bank Central Asia",
  sector: "Keuangan",
  logoFile: "/logos/BBCA.svg",
  close: 8000,
  change: 120,
  changePercent: 1.5,
  signalLabel: "Strong Bullish",
  rsi14: 55.4,
  macdHist: 10,
  smaStatus: "Di Atas SMA20",
  isGorengan: true,
  volume: 12_500_000,
  sparkline: [1, 2, 3, 4],
  stochK: 80,
  stochD: 70,
  adx: 25,
  atr: 50,
  supertrend: 7900,
  bbUpper: 8200,
  bbLower: 7800,
  obvTrend: "up",
  tradingStrategy: "Market Entry",
  entryPrice: 7950,
  tp1: 8100,
  tp1Source: "R1",
  tp2: 8200,
  sl: 7850,
  slSource: "ATR",
  riskReward: 2,
  confidence: "Medium",
  tradingWarning: null,
};

function request(query: string): NextRequest {
  return { url: `http://localhost/api/og/stock-story${query}` } as unknown as NextRequest;
}

/** Every element in document order; a function component is listed, then its own tree. */
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (node === null || typeof node !== "object") return [];
  const el = node as Element;
  if (typeof el.type === "function") {
    return [el, ...elements((el.type as (props: unknown) => unknown)(el.props))];
  }
  if (typeof el.type !== "string") return [];
  return [el, ...elements(el.props.children)];
}

/** Every text node of the tree in document order, blank ones included, joined: what the image says. */
function text(node: unknown): string {
  if (Array.isArray(node)) return node.map(text).join("");
  if (typeof node === "string") return node;
  if (node === null || typeof node !== "object") return "";
  const el = node as Element;
  if (typeof el.type === "function") {
    return text((el.type as (props: unknown) => unknown)(el.props));
  }
  return typeof el.type === "string" ? text(el.props.children) : "";
}

function image(tree: unknown, type: string): Element[] {
  return elements(tree).filter((el) => el.type === type);
}

/** True when some element sets `style[key]` to the value (a colour the card draws with). */
function hasStyle(tree: unknown, key: string, value: unknown): boolean {
  return elements(tree).some(
    (el) =>
      !!el.props.style &&
      typeof el.props.style === "object" &&
      (el.props.style as Record<string, unknown>)[key] === value,
  );
}

async function call(query: string): Promise<Image> {
  return (await GET(request(query))) as unknown as Image;
}

describe("GET /api/og/stock-story", () => {
  let error: MockInstance<typeof console.error>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-19T04:00:00Z"));
    h.getStockOgData.mockReset();
    h.fetchQuotesBatch.mockReset();
    h.readFile.mockReset();
    h.toDataURL.mockReset();
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    error.mockRestore();
    vi.useRealTimers();
  });

  it("answers 400 'Missing ticker' and builds no image when the ticker is missing or blank", async () => {
    for (const query of ["", "?ticker="]) {
      const res = await GET(request(query));
      expect(res.status).toBe(400);
      expect(await res.text()).toBe("Missing ticker");
    }
    expect(h.getStockOgData).not.toHaveBeenCalled();
  });

  it("builds the fallback image when the stock service throws", async () => {
    const boom = new Error("db down");
    h.getStockOgData.mockRejectedValueOnce(boom);

    const res = await call("?ticker=BBCA.JK");

    expect(h.fetchQuotesBatch).not.toHaveBeenCalled();
    expect(text(res.element)).toBe("BBCAteknikal.id");
    expect(res.options).toEqual(FALLBACK_OPTIONS);
    expect(error).toHaveBeenCalledWith("[OG stock-story] Failed for ticker:", "BBCA.JK", boom);
  });

  it("overlays the live quote and embeds the QR code, both logos and the live stamp", async () => {
    h.getStockOgData.mockResolvedValueOnce({ ...record });
    h.fetchQuotesBatch.mockResolvedValueOnce([
      { ticker: "BBCA.JK", quote: { regularMarketPrice: 9000, regularMarketChange: 100, regularMarketChangePercent: 1.2 } },
    ]);
    h.toDataURL.mockResolvedValueOnce(QR_PNG);
    h.readFile.mockImplementation(async (file) =>
      String(file) === "public/logo.png" ? Buffer.from("logo") : Buffer.from("emit"),
    );

    const res = await call("?ticker=BBCA.JK");

    expect(h.fetchQuotesBatch).toHaveBeenCalledWith(["BBCA.JK"]);
    expect(h.toDataURL).toHaveBeenCalledWith(QR_URL, QR_OPTIONS);
    expect(h.readFile.mock.calls.map(([file]) => String(file)).sort()).toEqual([
      "public/logo.png",
      "public/logos/BBCA.svg",
    ]);
    expect(res.options).toEqual(FULL_OPTIONS);

    const said = text(res.element);
    for (const part of [
      "teknikal.id",
      "Analisa Saham IDX",
      "SNAPSHOT",
      "BBCA",
      "Bank Central Asia",
      "Keuangan",
      "Strong Bullish",
      "Gorengan",
      "Rp9,000",
      "▲+1.20%+Rp100",
      `${STAMP} · HARGA LIVE`,
      "Chart live · 9 indikator teknikal · Trading plan otomatis",
      "Semua gratis di teknikal.id — tanpa login",
      "Lihat analisa lengkap",
      "teknikal.id/stocks/BBCA",
      "Bukan rekomendasi investasi · Data tertunda ~5 mnt",
      "SCAN ME",
    ]) {
      expect(said).toContain(part);
    }
    expect(said).not.toContain("Rp8,000");
    expect(said).not.toContain("EOD");

    expect(image(res.element, "img").map((img) => img.props.src)).toEqual([BRAND_LOGO, STOCK_LOGO, QR_PNG]);
    expect(image(res.element, "img").map((img) => [img.props.width, img.props.height])).toEqual([
      [44, 44],
      [140, 140],
      [172, 172],
    ]);
    const [svg] = image(res.element, "svg");
    expect(image(svg.props.children, "path")[0].props.d).toBe(
      "M540 880 L770 1160 L610 1160 L610 1330 L470 1330 L470 1160 L310 1160 Z",
    );
    expect(hasStyle(res.element, "color", "#059669")).toBe(true); // changeColor on a rising price
    expect(error).not.toHaveBeenCalled();
  });

  it("keeps the EOD price and hides the QR code and logos when quote, QR and files fail", async () => {
    h.getStockOgData.mockResolvedValueOnce({
      ...record,
      change: -30,
      changePercent: -0.5,
      logoFile: null,
      isGorengan: false,
    });
    h.fetchQuotesBatch.mockRejectedValueOnce(new Error("tradingview down"));
    h.toDataURL.mockRejectedValueOnce(new Error("qr failed"));
    h.readFile.mockRejectedValueOnce(new Error("ENOENT"));

    const res = await call("?ticker=BBCA.JK");

    expect(h.fetchQuotesBatch).toHaveBeenCalledWith(["BBCA.JK"]);
    expect(h.readFile).toHaveBeenCalledTimes(1);
    expect(String(h.readFile.mock.calls[0][0])).toBe("public/logo.png");
    expect(res.options).toEqual(FULL_OPTIONS);

    const said = text(res.element);
    for (const part of ["BBCA", "Rp8,000", "▼-0.50%Rp30", `${STAMP} · EOD`]) {
      expect(said).toContain(part);
    }
    for (const absent of ["Gorengan", "SCAN ME", "HARGA LIVE", "Rp9,000"]) {
      expect(said).not.toContain(absent);
    }
    expect(image(res.element, "img")).toHaveLength(0);
    const [svg] = image(res.element, "svg");
    expect(image(svg.props.children, "path")[0].props.d).toBe(
      "M540 1330 L310 1050 L470 1050 L470 880 L610 880 L610 1050 L770 1050 Z",
    );
    expect(hasStyle(res.element, "color", "#dc2626")).toBe(true); // changeColor on a falling price
    expect(error).not.toHaveBeenCalled();
  });

  it("treats a quote without a price as no quote: EOD price, EOD stamp", async () => {
    h.getStockOgData.mockResolvedValueOnce({ ...record, logoFile: null });
    h.fetchQuotesBatch.mockResolvedValueOnce([{ ticker: "BBCA.JK", quote: { regularMarketPrice: null } }]);
    h.toDataURL.mockResolvedValueOnce(QR_PNG);
    h.readFile.mockRejectedValueOnce(new Error("ENOENT"));

    const res = await call("?ticker=BBCA.JK");

    const said = text(res.element);
    expect(said).toContain("Rp8,000");
    expect(said).toContain(`${STAMP} · EOD`);
    expect(said).not.toContain("HARGA LIVE");
    expect(image(res.element, "img").map((img) => img.props.src)).toEqual([QR_PNG]);
  });
});
