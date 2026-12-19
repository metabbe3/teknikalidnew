"use client";

/**
 * RepeatVisitHint — nudge pasif non-blocking utk guest yang sering balik ke saham yang sama.
 * Owner 27 Okt: "kalau user suka check saham tertentu, kasih pop up tambahkan ke watchlist?"
 * → keputusan: BUKAN popup (annoying), tapi hint kecil sekali-muncul dekat bintang.
 *
 * Mekanisme: counter visit per ticker di localStorage (key teknikal_visits_<TICKER>).
 * Visit ke-3 saham yang sama → tampil label "Sering kembali ke BBCA? Simpan biar cepat" + bintang ⭐.
 * Hilang otomatis 8 detik / saat diklik / selamanya setelah diklik (flag dismissed).
 * Gayanya = micro-feedback pasif (👍/👎 verdict), bukan modal.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { useSession } from "next-auth/react";
import { readGuestWatchlist } from "@/lib/guest-storage";

const VISITS_KEY = (ticker: string) => `teknikal_visits_${ticker}`;
const DISMISS_KEY = (ticker: string) => `teknikal_visits_dismissed_${ticker}`;
const DWELL_MS = 45_000; // ret-qw8: kunjungan-1 = tunggu bukti serius membaca
const TRIGGER_AT = 2; // ret-qw8: kunjungan ke-2 = langsung tampil

function safeGet(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function safeSet(key: string, val: string) {
  try { window.localStorage.setItem(key, val); } catch { /* private mode */ }
}

// The per-ticker visit counter is an external store (localStorage): the effect below only writes it;
// the hint is derived from the count during render (was a show flag set in the effect).
const VISITS_EVENT = "teknikal:visits-changed";
const visitListeners = new Set<() => void>();
function subscribeVisits(onChange: () => void) {
  visitListeners.add(onChange);
  window.addEventListener(VISITS_EVENT, onChange);
  return () => {
    visitListeners.delete(onChange);
    window.removeEventListener(VISITS_EVENT, onChange);
  };
}
function readVisits(ticker: string): number {
  const n = Number(safeGet(VISITS_KEY(ticker)) ?? "0");
  return Number.isFinite(n) ? n : 0;
}
function inWatchlist(ticker: string): boolean {
  try {
    return readGuestWatchlist().includes(ticker);
  } catch {
    return false; // storage bermasalah → diam
  }
}
function dismissedBefore(ticker: string): boolean {
  return !!safeGet(DISMISS_KEY(ticker));
}

export function RepeatVisitHint({ ticker }: { ticker: string }) {
  const { status } = useSession();
  const isGuest = status === "unauthenticated";
  const visits = useSyncExternalStore(subscribeVisits, () => readVisits(ticker), () => 0);
  const [dismissedNow, setDismissedNow] = useState<string | null>(null); // clicked this mount, per ticker
  const [dwelled, setDwelled] = useState<string | null>(null); // ret-qw8: first visit, stayed >= 45 s

  // Count the visit (an unauthenticated reader who does not watch the ticker yet and never dismissed it).
  useEffect(() => {
    if (!isGuest) return;
    if (inWatchlist(ticker)) return; // Sudah di watchlist → tidak perlu nudge
    if (dismissedBefore(ticker)) return;
    safeSet(VISITS_KEY(ticker), String(readVisits(ticker) + 1));
    for (const listener of visitListeners) listener();
  }, [ticker, isGuest]);

  // ret-qw8: kunjungan pertama — tampil hanya jika user betah >=45 detik
  useEffect(() => {
    if (!isGuest || visits !== 1 || inWatchlist(ticker) || dismissedBefore(ticker)) return;
    const t = window.setTimeout(() => setDwelled(ticker), DWELL_MS);
    return () => window.clearTimeout(t);
  }, [ticker, isGuest, visits]);

  const eligible = isGuest && dismissedNow !== ticker && !inWatchlist(ticker) && !dismissedBefore(ticker);
  // tanpa auto-hide (ret-qw8): jangan lenyap saat user sedang serius membaca
  const show = eligible && (visits >= TRIGGER_AT || dwelled === ticker);
  if (!show) return null;

  const handleStar = () => {
    safeSet(DISMISS_KEY(ticker), "1");
    setDismissedNow(ticker);
    // ret-qw8: 1-ketuk langsung simpan — bukan scroll ke tombol lain
    const btn = document.querySelector<HTMLElement>(
      'button[aria-label*="Pantau ' + ticker + '"]',
    );
    if (btn) btn.click();
  };

  return (
    <button
      onClick={handleStar}
      className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 border border-accent/25 px-3 py-1.5 text-[11px] font-medium text-accent transition-all cursor-pointer animate-[fadeIn_200ms_ease-out]"
      aria-label={`Sering kembali ke ${ticker}? Ketuk untuk lihat tombol simpan pantauan`}
    >
      <span aria-hidden="true">⭐</span>
      <span>
        Suka memantau {ticker}? Simpan sekali ketuk — biar besok cepat ditemukan
      </span>
      <span className="text-accent/60" aria-hidden="true">✕</span>
    </button>
  );
}
