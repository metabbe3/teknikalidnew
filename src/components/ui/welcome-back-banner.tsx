"use client";

import { useState, useEffect } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { useSession } from "next-auth/react";
import { StockLogo } from "@/components/stock/stock-logo";
import Link from "next/link";
import { getAnonIdSafe } from "@/lib/anon-id-safe";

interface VisitorState {
  firstVisitAt: number;
  totalPageViews: number;
  stockVisits: Record<string, number>;
  lastVisitedTickers: string[];
  lastVisitAt: number;
  dismissedSheetAt: number | null;
}

const VISITOR_KEY = "teknikal:visitor";
const DISMISSED_KEY = "teknikal:welcome_dismissed";

function stripJkSuffix(ticker: string): string {
  return ticker.replace(/\.JK$/i, "");
}

/** The ticker the banner is about and the list to fetch the morning note for: derived from localStorage
 * during render; null when there is nothing to show (signed-in reader, first visit under 24 h, snoozed today). */
function pickCandidate(status: string): { ticker: string; query: string } | null {
  if (status === "authenticated") return null;
  try {
    // ret-qw2: snooze per-hari-bursa (WIB) — bukan mati permanen lagi
    const wibToday = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    if (localStorage.getItem(DISMISSED_KEY) === wibToday) return null;
    const raw = localStorage.getItem(VISITOR_KEY);
    if (!raw) return null;
    const visitor: VisitorState = JSON.parse(raw);
    const now = Date.now();
    const twentyFourHours = 24 * 60 * 60 * 1000;
    // Must be a returning visitor (first visit > 24h ago)
    if (!visitor.firstVisitAt || now - visitor.firstVisitAt < twentyFourHours) return null;
    // ret-qw2: prioritas guest_watchlist (memori aktif), lalu kunjungan terakhir
    const watched: string[] = JSON.parse(localStorage.getItem("guest_watchlist") ?? "[]");
    const candidates = Array.from(new Set([...watched, ...(visitor.lastVisitedTickers ?? [])]));
    if (!candidates.length) return null;
    return { ticker: candidates[0], query: candidates.slice(0, 15).map(encodeURIComponent).join(",") };
  } catch {
    return null; // localStorage unavailable or parse error — silently skip
  }
}

export function WelcomeBackBanner() {
  const { status } = useSession();
  const hydrated = useHydrated();
  // the X hides it for this mount; the snooze stamp it writes covers the next mounts
  const [hidden, setHidden] = useState(false);
  const candidate = hydrated ? pickCandidate(status) : null;
  const ticker = candidate?.ticker ?? null;
  const query = candidate?.query ?? null;
  // ret-qw2: delta semalam nyata (sinyal berbalik/cross/lonjakan) via mode publik — keyed by the list
  const [delta, setDelta] = useState<{ key: string; text: string } | null>(null);
  useEffect(() => {
    if (!query) return;
    let cancelled = false;
    fetch(`/api/me/morning-delta?tickers=${query}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const b = j?.data?.bullets?.[0];
        if (!cancelled && b?.text) setDelta({ key: query, text: b.text });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [query]);

  const visible = !hidden && ticker !== null;
  const note = delta?.key === query ? delta.text : null;
  if (!visible || !ticker) return null;

  // tracking-audit G5: impresi banner delta — sekali per sesi
  try {
    if (!sessionStorage.getItem("eng_wb_seen")) {
      sessionStorage.setItem("eng_wb_seen", "1");
      const body = JSON.stringify({ anonId: getAnonIdSafe(), events: [{ type: "cta_click", label: "delta_pantauan_tampil", path: location.pathname }] });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/public/engagement", new Blob([body], { type: "application/json" }));
    }
  } catch { /* silent */ }

  const displayTicker = stripJkSuffix(ticker);

  return (
    <div className="bg-accent/5 border border-accent/10 rounded-xl p-3 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="shrink-0 w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center overflow-hidden">
          <StockLogo name="" ticker={ticker} size={30} />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-text-secondary truncate">
            {note ? "Kabar pantauanmu:" : "Selamat datang kembali! Terakhir Anda melihat"}{" "}
            <span className="font-mono font-semibold text-text-primary tabular-nums">{displayTicker}</span>
          </p>
          {note && (
            <p className="text-[13px] text-text-primary font-medium truncate">{note}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <Link
          href={`/stocks/${ticker}`}
          data-engagement="delta_pantauan_klik"
          className="text-xs font-semibold text-accent hover:underline whitespace-nowrap"
        >
          Lihat {displayTicker}
        </Link>
        <button
          type="button"
          onClick={() => {
            try {
              // ret-qw2: snooze sampai besok (hari-bursa WIB), bukan permanen
              const wibToday = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
              localStorage.setItem(DISMISSED_KEY, wibToday);
            } catch {
              // Silently ignore if localStorage is unavailable
            }
            setHidden(true);
          }}
          className="shrink-0 p-1 rounded-md text-text-tertiary hover:text-text-secondary hover:bg-accent/5 transition-colors"
          aria-label="Tutup"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-4 h-4"
          >
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}