"use client";

import { useSyncExternalStore } from "react";
import { Clock } from "lucide-react";

/**
 * Jam WIB client-side (tuning ISR /pasar 28 Okt): dengan revalidate 60s, jam
 * yang dirender server bisa telat ≤60s di halaman "live". Jam sekarang berdetak
 * di browser (tiap 30s) — SSR me-render placeholder "--:--" agar tidak ada
 * hydration mismatch, lalu terisi instan setelah mount.
 */
function wibNow(): string {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}
function subscribe(onTick: () => void) {
  const t = setInterval(onTick, 30_000);
  return () => clearInterval(t);
}

export function WibClock() {
  // the clock is an external store: null on the server (placeholder), the WIB time on the client, a re-read every 30 s
  const time = useSyncExternalStore(subscribe, wibNow, () => null);

  return (
    <span className="inline-flex items-center gap-1.5 text-text-tertiary text-sm font-mono">
      <Clock className="h-3.5 w-3.5" aria-hidden />
      {time ?? "--:--"} WIB
    </span>
  );
}
