"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  createChart,
  CandlestickSeries,
  LineSeries,
  AreaSeries,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  ColorType,
} from "lightweight-charts";
import { formatPrice, formatVolume } from "@/lib/utils";
import { clampTooltipLeft } from "@/lib/chart-tooltip";

interface CandleData {
  date: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface SwingPoint {
  type: "HIGH" | "LOW";
  price: number;
  date: string;
}

interface ComparePoint {
  date: string | number;
  value: number;
}

interface CandlestickChartProps {
  data: CandleData[];
  chartType?: "candlestick" | "line" | "area";
  sma20?: (number | null)[];
  sma50?: (number | null)[];
  sma200?: (number | null)[];
  ema12?: (number | null)[];
  ema26?: (number | null)[];
  showSma20?: boolean;
  showSma50?: boolean;
  showSma200?: boolean;
  showEma12?: boolean;
  showEma26?: boolean;
  supportLevel?: number | null;
  resistanceLevel?: number | null;
  swingPoints?: SwingPoint[];
  unconfirmedLeg?: SwingPoint | null;
  showZigzag?: boolean;
  bbUpper?: (number | null)[];
  bbMiddle?: (number | null)[];
  bbLower?: (number | null)[];
  showBb?: boolean;
  compareData?: ComparePoint[];
  compareLabel?: string;
  isTimeVisible?: boolean;
  onVisibleTimeRangeChange?: (from: number, to: number) => void;
  parentVisibleRange?: { from: number; to: number } | null;
  logScale?: boolean;
}

interface ChartState {
  chart: IChartApi;
  candleSeries: ISeriesApi<"Candlestick">;
  lineSeries: ISeriesApi<"Line">;
  areaSeries: ISeriesApi<"Area">;
  volumeSeries: ISeriesApi<"Histogram">;
  sma20Series: ISeriesApi<"Line">;
  sma50Series: ISeriesApi<"Line">;
  sma200Series: ISeriesApi<"Line">;
  ema12Series: ISeriesApi<"Line">;
  ema26Series: ISeriesApi<"Line">;
  supportSeries: ISeriesApi<"Line">;
  resistanceSeries: ISeriesApi<"Line">;
  zigzagSeries: ISeriesApi<"Line">;
  zigzagUnconfirmedSeries: ISeriesApi<"Line">;
  bbUpperSeries: ISeriesApi<"Line">;
  bbMiddleSeries: ISeriesApi<"Line">;
  bbLowerSeries: ISeriesApi<"Line">;
  compareSeries: ISeriesApi<"Line">;
}

interface TooltipData {
  x: number;
  y: number;
  date: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  change: number;
  compareValue?: number;
}

export function CandlestickChart({
  data,
  chartType = "candlestick",
  sma20,
  sma50,
  sma200,
  ema12,
  ema26,
  showSma20 = false,
  showSma50 = false,
  showSma200 = false,
  showEma12 = false,
  showEma26 = false,
  supportLevel,
  resistanceLevel,
  swingPoints,
  unconfirmedLeg,
  showZigzag = false,
  bbUpper,
  bbMiddle,
  bbLower,
  showBb = false,
  compareData,
  compareLabel,
  isTimeVisible = false,
  onVisibleTimeRangeChange,
  parentVisibleRange,
  logScale = false,
}: CandlestickChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<ChartState | null>(null);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [containerWidth, setContainerWidth] = useState<number | null>(null);
  const dataMapRef = useRef<Map<string, CandleData>>(new Map());
  const compareMapRef = useRef<Map<string, number>>(new Map());

  const toKey = (d: string | number) => typeof d === "number" ? String(d) : d;

  // Keep data maps in sync
  useEffect(() => {
    const map = new Map<string, CandleData>();
    for (const d of data) {
      const key = toKey(d.date);
      map.set(key, d);
    }
    dataMapRef.current = map;
  }, [data]);

  useEffect(() => {
    const map = new Map<string, number>();
    if (compareData) {
      for (const d of compareData) {
        const key = toKey(d.date);
        map.set(key, d.value);
      }
    }
    compareMapRef.current = map;
  }, [compareData]);

  const handleCrosshairMove = useCallback((param: MouseEventParams) => {
    if (!param.point || !param.time) {
      setTooltip(null);
      return;
    }

    const timeStr = String(param.time);
    const candle = dataMapRef.current.get(timeStr);
    if (!candle) {
      setTooltip(null);
      return;
    }

    const prevClose = data.length > 1 ? data[data.indexOf(candle) - 1]?.close ?? candle.open : candle.open;
    const change = ((candle.close - prevClose) / prevClose) * 100;

    setTooltip({
      x: param.point.x,
      y: param.point.y,
      date: candle.date,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
      change,
      compareValue: compareMapRef.current.get(timeStr),
    });
  }, [data]);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: "#928b85",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(0,0,0,0.03)" },
        horzLines: { color: "rgba(0,0,0,0.03)" },
      },
      rightPriceScale: { borderColor: "rgba(0,0,0,0.06)", mode: logScale ? 1 : 0 },
      timeScale: { borderColor: "rgba(0,0,0,0.06)", timeVisible: isTimeVisible, secondsVisible: false },
      crosshair: { mode: 0 },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#0d9488",
      downColor: "#dc2626",
      borderUpColor: "#0d9488",
      borderDownColor: "#dc2626",
      wickUpColor: "#0d9488",
      wickDownColor: "#dc2626",
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
      lastValueVisible: false,
    });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    const sma20Series = chart.addSeries(LineSeries, {
      color: "#d97706",
      lineWidth: 2,
      visible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const sma50Series = chart.addSeries(LineSeries, {
      color: "#0369a1",
      lineWidth: 2,
      visible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const sma200Series = chart.addSeries(LineSeries, {
      color: "#0ea5e9",
      lineWidth: 2,
      visible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const ema12Series = chart.addSeries(LineSeries, {
      color: "#06b6d4",
      lineWidth: 2,
      visible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const ema26Series = chart.addSeries(LineSeries, {
      color: "#ec4899",
      lineWidth: 2,
      visible: false,
      priceLineVisible: false,
      lastValueVisible: false,
    });

    const supportSeries = chart.addSeries(LineSeries, {
      color: "rgba(13,148,136,0.35)",
      lineWidth: 1,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    const resistanceSeries = chart.addSeries(LineSeries, {
      color: "rgba(220,38,38,0.35)",
      lineWidth: 1,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    });

    const zigzagSeries = chart.addSeries(LineSeries, {
      color: "#f59e0b",
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      visible: false,
    });

    const zigzagUnconfirmedSeries = chart.addSeries(LineSeries, {
      color: "rgba(245,158,11,0.4)",
      lineWidth: 2,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      visible: false,
    });

    const lineSeries = chart.addSeries(LineSeries, {
      color: "#2563eb",
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      visible: false,
    });

    const areaSeries = chart.addSeries(AreaSeries, {
      topColor: "rgba(37,99,235,0.25)",
      bottomColor: "rgba(37,99,235,0.02)",
      lineColor: "#2563eb",
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      visible: false,
    });

    const compareSeries = chart.addSeries(LineSeries, {
      color: "#0d9488",
      lineWidth: 2,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: true,
      title: compareLabel ?? "",
      visible: false,
    });

    // Bollinger Bands
    const bbUpperSeries = chart.addSeries(LineSeries, {
      color: "rgba(59, 130, 246, 0.5)",
      lineWidth: 1,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      visible: false,
    });
    const bbMiddleSeries = chart.addSeries(LineSeries, {
      color: "rgba(59, 130, 246, 0.7)",
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      visible: false,
    });
    const bbLowerSeries = chart.addSeries(LineSeries, {
      color: "rgba(59, 130, 246, 0.5)",
      lineWidth: 1,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      visible: false,
    });

    // Crosshair tooltip subscription
    chart.subscribeCrosshairMove(handleCrosshairMove);

    // Sync visible time range with parent (for multi-pane)
    if (onVisibleTimeRangeChange) {
      chart.timeScale().subscribeVisibleTimeRangeChange((range) => {
        if (range && onVisibleTimeRangeChange) {
          onVisibleTimeRangeChange(range.from as unknown as number, range.to as unknown as number);
        }
      });
    }

    stateRef.current = {
      chart, candleSeries, lineSeries, areaSeries, volumeSeries,
      sma20Series, sma50Series, sma200Series, ema12Series, ema26Series,
      supportSeries, resistanceSeries, zigzagSeries, zigzagUnconfirmedSeries,
      bbUpperSeries, bbMiddleSeries, bbLowerSeries,
      compareSeries,
    };

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        chart.applyOptions({ width, height });
        setContainerWidth(width); // tooltip clamping reads this from state, never the ref during render
      }
    });
    observer.observe(containerRef.current);

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
      observer.disconnect();
      chart.remove();
      stateRef.current = null;
    };
  }, [isTimeVisible, handleCrosshairMove]);

  // Log-scale toggle — live applyOptions, no chart recreation (price scale mode 1 = logarithmic)
  useEffect(() => {
    stateRef.current?.chart.priceScale("right").applyOptions({ mode: logScale ? 1 : 0 });
  }, [logScale]);

  // Update data when it changes
  useEffect(() => {
    const s = stateRef.current;
    if (!s || data.length === 0) return;

    const unique = data.filter((d, i) => i === 0 || d.date !== data[i - 1].date);
    const dateToOrigIdx = new Map(data.map((d, i) => [d.date, i]));

    s.candleSeries.setData(
      unique.map((d) => ({ time: d.date as import("lightweight-charts").Time, open: d.open, high: d.high, low: d.low, close: d.close }))
    );

    const closeData = unique.map((d) => ({ time: d.date as import("lightweight-charts").Time, value: d.close }));
    s.lineSeries.setData(closeData);
    s.areaSeries.setData(closeData);

    s.volumeSeries.setData(
      unique.map((d) => ({
        time: d.date as import("lightweight-charts").Time,
        value: d.volume,
        color: d.close >= d.open ? "rgba(13,148,136,0.35)" : "rgba(220,38,38,0.35)",
      }))
    );

    const toLineData = (values: (number | null)[] | undefined) =>
      values
        ? unique.map((d) => {
            const origIdx = dateToOrigIdx.get(d.date)!;
            return { time: d.date as import("lightweight-charts").Time, value: values[origIdx] };
          }).filter((d): d is { time: import("lightweight-charts").Time; value: number } => d.value !== null && d.value !== undefined)
        : [];

    if (sma20) s.sma20Series.setData(toLineData(sma20));
    if (sma50) s.sma50Series.setData(toLineData(sma50));
    if (sma200) s.sma200Series.setData(toLineData(sma200));
    if (ema12) s.ema12Series.setData(toLineData(ema12));
    if (ema26) s.ema26Series.setData(toLineData(ema26));

    // Bollinger Bands data
    s.bbUpperSeries.setData(toLineData(bbUpper));
    s.bbMiddleSeries.setData(toLineData(bbMiddle));
    s.bbLowerSeries.setData(toLineData(bbLower));

    if (supportLevel != null && data.length > 0) {
      s.supportSeries.setData([
        { time: data[0].date as import("lightweight-charts").Time, value: supportLevel },
        { time: data[data.length - 1].date as import("lightweight-charts").Time, value: supportLevel },
      ]);
    } else {
      s.supportSeries.setData([]);
    }

    if (resistanceLevel != null && data.length > 0) {
      s.resistanceSeries.setData([
        { time: data[0].date as import("lightweight-charts").Time, value: resistanceLevel },
        { time: data[data.length - 1].date as import("lightweight-charts").Time, value: resistanceLevel },
      ]);
    } else {
      s.resistanceSeries.setData([]);
    }

    if (swingPoints && swingPoints.length > 0) {
      s.zigzagSeries.setData(
        swingPoints.map((sp) => ({ time: sp.date, value: sp.price }))
      );
    } else {
      s.zigzagSeries.setData([]);
    }

    if (swingPoints && swingPoints.length > 0 && unconfirmedLeg
        && unconfirmedLeg.date !== swingPoints[swingPoints.length - 1].date) {
      const last = swingPoints[swingPoints.length - 1];
      s.zigzagUnconfirmedSeries.setData([
        { time: last.date, value: last.price },
        { time: unconfirmedLeg.date, value: unconfirmedLeg.price },
      ]);
    } else {
      s.zigzagUnconfirmedSeries.setData([]);
    }

    s.chart.timeScale().fitContent();
  }, [data, sma20, sma50, sma200, ema12, ema26, supportLevel, resistanceLevel, swingPoints, unconfirmedLeg, bbUpper, bbMiddle, bbLower]);

  // Update compare data — normalized to % change
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;

    if (compareData && compareData.length > 0 && data.length > 0) {
      const mainBase = data[0].close;
      const compareBase = compareData[0].value;

      if (mainBase && compareBase) {
        // Normalize both to % change from first data point
        const mainPct = data
          .map((d) => ({ time: d.date as import("lightweight-charts").Time, value: ((d.close - mainBase) / mainBase) * 100 }));

        const comparePct = compareData
          .filter((d) => d.value !== 0)
          .map((d) => ({ time: d.date as import("lightweight-charts").Time, value: ((d.value - compareBase) / compareBase) * 100 }));

        s.compareSeries.applyOptions({
          visible: true,
          priceScaleId: "compare",
          title: compareLabel ?? "",
        });
        s.compareSeries.setData(comparePct);

        // Update main chart to also show % on compare scale
        // Keep original price on right scale, compare gets its own left scale
        s.chart.priceScale("compare").applyOptions({
          scaleMargins: { top: 0.1, bottom: 0.2 },
          visible: true,
        });
      }
    } else {
      s.compareSeries.setData([]);
      s.compareSeries.applyOptions({ visible: false });
    }
  }, [compareData, compareLabel, data]);

  // Toggle SMA visibility
  useEffect(() => {
    stateRef.current?.sma20Series.applyOptions({ visible: showSma20 });
  }, [showSma20]);

  useEffect(() => {
    stateRef.current?.sma50Series.applyOptions({ visible: showSma50 });
  }, [showSma50]);

  useEffect(() => {
    stateRef.current?.sma200Series.applyOptions({ visible: showSma200 });
  }, [showSma200]);

  useEffect(() => {
    stateRef.current?.ema12Series.applyOptions({ visible: showEma12 });
  }, [showEma12]);

  useEffect(() => {
    stateRef.current?.ema26Series.applyOptions({ visible: showEma26 });
  }, [showEma26]);

  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;
    s.zigzagSeries.applyOptions({ visible: showZigzag });
    s.zigzagUnconfirmedSeries.applyOptions({ visible: showZigzag });
  }, [showZigzag]);

  // Toggle Bollinger Bands
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;
    s.bbUpperSeries.applyOptions({ visible: showBb });
    s.bbMiddleSeries.applyOptions({ visible: showBb });
    s.bbLowerSeries.applyOptions({ visible: showBb });
  }, [showBb]);

  // Sync parent visible time range
  useEffect(() => {
    const s = stateRef.current;
    if (!s || !parentVisibleRange) return;
    s.chart.timeScale().setVisibleRange({
      from: parentVisibleRange.from as import("lightweight-charts").Time,
      to: parentVisibleRange.to as import("lightweight-charts").Time,
    });
  }, [parentVisibleRange]);

  // Toggle chart type visibility
  useEffect(() => {
    const s = stateRef.current;
    if (!s) return;
    s.candleSeries.applyOptions({ visible: chartType === "candlestick" });
    s.lineSeries.applyOptions({ visible: chartType === "line" });
    s.areaSeries.applyOptions({ visible: chartType === "area" });
  }, [chartType]);

  const formatDate = (dateStr: string | number) => {
    if (typeof dateStr === "number") {
      // Intraday: timestamps are pre-shifted UTC→WIB, so use UTC methods to avoid double-shifting
      const d = new Date(dateStr * 1000);
      const day = String(d.getUTCDate()).padStart(2, "0");
      const month = d.toLocaleDateString("id-ID", { month: "short", timeZone: "UTC" });
      if (isTimeVisible) {
        const hh = String(d.getUTCHours()).padStart(2, "0");
        const mm = String(d.getUTCMinutes()).padStart(2, "0");
        return `${day} ${month} ${hh}:${mm}`;
      }
      const year = d.getUTCFullYear();
      return `${day} ${month} ${year}`;
    }
    // Daily: YYYY-MM-DD string
    const d = new Date(dateStr);
    if (isTimeVisible) {
      return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" }) + " " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  };

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="w-full h-[320px] sm:h-[400px] lg:h-[450px]"
        role="img"
        aria-label="Stock price candlestick chart"
      />
      {tooltip && (
        <div
          className="absolute pointer-events-none z-10 bg-gray-900/95 text-white rounded-lg px-3 py-2 text-[11px] font-mono leading-relaxed shadow-lg backdrop-blur-sm border border-gray-700/50"
          style={{
            left: clampTooltipLeft(tooltip.x, containerWidth),
            top: Math.max(tooltip.y - 80, 8),
          }}
        >
          <div className="text-gray-400 mb-1">{formatDate(tooltip.date)}</div>
          <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            <span className="text-gray-500">O</span>
            <span className="tabular-nums">{formatPrice(tooltip.open)}</span>
            <span className="text-gray-500">H</span>
            <span className="tabular-nums">{formatPrice(tooltip.high)}</span>
            <span className="text-gray-500">L</span>
            <span className="tabular-nums">{formatPrice(tooltip.low)}</span>
            <span className="text-gray-500">C</span>
            <span className={`tabular-nums ${tooltip.change >= 0 ? "text-emerald-400" : "text-red-400"}`}>
              {formatPrice(tooltip.close)}
              <span className="ml-1 text-[10px]">
                ({tooltip.change >= 0 ? "+" : ""}{tooltip.change.toFixed(2)}%)
              </span>
            </span>
            <span className="text-gray-500">Vol</span>
            <span className="tabular-nums">{formatVolume(tooltip.volume)}</span>
          </div>
          {tooltip.compareValue != null && (
            <div className="mt-1 pt-1 border-t border-gray-700/50">
              <span className="text-bullish">{compareLabel}: {formatPrice(tooltip.compareValue)}</span>
            </div>
          )}
        </div>
      )}
      {/* Compare legend */}
      {compareData && compareData.length > 0 && compareLabel && (
        <div className="absolute top-2 left-3 flex items-center gap-2 bg-white/80 backdrop-blur-sm rounded px-2 py-1 text-[11px]">
          <span className="w-4 h-0.5 border-t-2 border-dashed border-bullish" />
          <span className="text-text-secondary font-medium">{compareLabel}</span>
        </div>
      )}
    </div>
  );
}
