// Characterisation of GET /api/og/stock (T-002, lint pass slice 2). Written BEFORE the route's JSX tree
// moved out of its try/catch: every test pins what the handler builds from a given stock record, so the
// move changes nothing the client can see. `next/og` and the stock service are replaced, so nothing renders
// and no database is touched: the test reads the element tree handed to ImageResponse.
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import type { NextRequest } from "next/server";
import type { StockOgData } from "@/domains/stock/stock-market.service";
import { GET } from "@/app/api/og/stock/route";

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
  };
});

vi.mock("next/og", () => ({ ImageResponse: h.FakeImageResponse }));
vi.mock("@/domains/stock/stock-market.service", () => ({
  stockMarketService: { getStockOgData: h.getStockOgData },
}));

type Element = { type: unknown; props: { children?: unknown } & Record<string, unknown> };
type Image = InstanceType<typeof h.FakeImageResponse>;

const CACHE_HEADERS = { "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=600" };
const FULL_OPTIONS = { width: 1200, height: 630, headers: CACHE_HEADERS };
const FALLBACK_OPTIONS = { width: 1200, height: 630 };

// prices [1, 2, 3, 4] on the 1100x120 sparkline box with padding 10: step 360, y 110 -> 10
const SPARK_LINE = "M10.0,110.0 L370.0,76.7 L730.0,43.3 L1090.0,10.0";
const SPARK_FILL = `${SPARK_LINE} L1090.0,110.0 L10.0,110.0 Z`;

const full: StockOgData = {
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

const bare: StockOgData = {
  ...full,
  ticker: "NOPE.JK",
  name: "No Data",
  sector: "",
  logoFile: null,
  close: null,
  change: null,
  changePercent: null,
  signalLabel: null,
  rsi14: null,
  macdHist: null,
  smaStatus: "Netral",
  isGorengan: false,
  volume: null,
  sparkline: [],
  stochK: null,
  stochD: null,
  adx: null,
  atr: null,
  supertrend: null,
  bbUpper: null,
  bbLower: null,
  obvTrend: null,
  tradingStrategy: null,
  entryPrice: null,
  tp1: null,
  tp1Source: "",
  tp2: null,
  sl: null,
  slSource: "",
  riskReward: null,
  confidence: null,
};

function request(query: string): NextRequest {
  return { url: `http://localhost/api/og/stock${query}` } as unknown as NextRequest;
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

function pill(tree: unknown, label: string): Element | undefined {
  return elements(tree).find((el) => typeof el.type === "function" && el.props.label === label);
}

function image(tree: unknown, type: string): Element[] {
  return elements(tree).filter((el) => el.type === type);
}

async function call(query: string): Promise<Image> {
  return (await GET(request(query))) as unknown as Image;
}

describe("GET /api/og/stock", () => {
  let error: MockInstance<typeof console.error>;

  beforeEach(() => {
    h.getStockOgData.mockReset();
    error = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    error.mockRestore();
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

    expect(h.getStockOgData).toHaveBeenCalledWith("BBCA.JK");
    expect(text(res.element)).toBe("BBCAteknikal.id");
    expect(res.options).toEqual(FALLBACK_OPTIONS);
    expect(error).toHaveBeenCalledWith("[OG stock] Failed for ticker:", "BBCA.JK", boom);
  });

  it("builds the full card: identity, prices, pills, sparkline and cache headers", async () => {
    h.getStockOgData.mockResolvedValueOnce(full);

    const res = await call("?ticker=BBCA.JK");

    expect(res.options).toEqual(FULL_OPTIONS);
    const said = text(res.element);
    for (const part of [
      "TeknikalID",
      "Analisis Teknikal",
      "BBCA▲▲ Strong BullishGorengan",
      "Bank Central Asia",
      "Keuangan",
      "Rp8,000",
      "+1.50%(+Rp120)",
      "RSI55",
      "MACD▲ Bullish",
      "SMADi Atas SMA20",
      "Vol12.5M",
      "teknikal.id/stocks/BBCA.JK",
      "Data tertunda ~5mnt",
    ]) {
      expect(said).toContain(part);
    }
    expect(said).not.toContain("—");

    const [svg] = image(res.element, "svg");
    expect(svg.props).toMatchObject({ width: "1104", height: "140", viewBox: "0 0 1104 140" });
    const paths = image(svg.props.children, "path");
    expect(paths.map((p) => p.props.d)).toEqual([SPARK_FILL, SPARK_LINE]);
    expect(paths[0].props.fill).toBe("url(#sg)");
    expect(paths[1].props).toMatchObject({ fill: "none", stroke: "#0d9488", strokeWidth: "2.5" });
    expect(image(svg.props.children, "circle")[0].props).toMatchObject({ cx: 1090, cy: 10, r: "4", fill: "#0d9488" });
    const stops = image(svg.props.children, "stop");
    expect(stops.map((s) => [s.props.stopColor, s.props.stopOpacity])).toEqual([
      ["#0d9488", "0.3"],
      ["#0d9488", "0.02"],
    ]);

    expect(pill(res.element, "RSI")).toMatchObject({ props: { value: "55", color: "#94a3b8" } });
    expect(pill(res.element, "MACD")).toMatchObject({ props: { value: "▲ Bullish", color: "#34d399" } });
    expect(pill(res.element, "SMA")).toMatchObject({ props: { value: "Di Atas SMA20", color: "#94a3b8" } });
    expect(pill(res.element, "Vol")).toMatchObject({ props: { value: "12.5M", color: "#94a3b8" } });
    expect(error).not.toHaveBeenCalled();
  });

  it("builds the bare card when every optional field is null: dashes, Netral, no sparkline, no volume", async () => {
    h.getStockOgData.mockResolvedValueOnce(bare);

    const res = await call("?ticker=NOPE.JK");

    expect(res.options).toEqual(FULL_OPTIONS);
    const said = text(res.element);
    for (const part of ["NOPE-- Netral", "No Data", "RSI—", "MACD—", "SMANetral", "teknikal.id/stocks/NOPE.JK"]) {
      expect(said).toContain(part);
    }
    expect(said).not.toContain("Gorengan");
    expect(said).not.toContain("Vol");
    expect(said).not.toContain("%");
    expect(said.match(/—/g)).toHaveLength(3); // the close price, the RSI pill and the MACD pill

    expect(image(res.element, "svg")).toHaveLength(0);
    expect(image(res.element, "circle")).toHaveLength(0);
    const spacers = elements(res.element).filter(
      (el) => el.props.style && (el.props.style as Record<string, unknown>).flex === 1,
    );
    expect(spacers).toHaveLength(1);
    expect(pill(res.element, "RSI")).toMatchObject({ props: { value: "—", color: "#94a3b8" } });
    expect(pill(res.element, "MACD")).toMatchObject({ props: { value: "—", color: "#f87171" } });
    expect(pill(res.element, "Vol")).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
  });

  it("keeps the minus sign and draws the red line on a negative change", async () => {
    h.getStockOgData.mockResolvedValueOnce({
      ...full,
      close: 7900,
      change: -50,
      changePercent: -0.8,
      signalLabel: "Bearish",
      isGorengan: false,
    });

    const res = await call("?ticker=BBCA.JK");

    const said = text(res.element);
    expect(said).toContain("BBCA▼ Bearish");
    expect(said).toContain("Rp7,900");
    expect(said).toContain("-0.80%(Rp50)");
    expect(said).not.toContain("+");
    expect(said).not.toContain("Gorengan");
    const [svg] = image(res.element, "svg");
    expect(image(svg.props.children, "circle")[0].props.fill).toBe("#dc2626");
    expect(image(svg.props.children, "path")[1].props.stroke).toBe("#dc2626");
  });
});
