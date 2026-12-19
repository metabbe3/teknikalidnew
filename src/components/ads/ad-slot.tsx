// Component: AdSlot (AdSense display unit)
// ads-2026-11-26-01 — dipasang atas permintaan owner untuk revenue server.
// PRINSIP: gak ganggu user. Slot hanya di akhir artikel /berita (traffic
// ter-relevan buat iklan finance, paling rendah risiko distraksi tools).
// Tanpa Auto-Ads (owner script = loader saja, BUKAN auto-ads config), tanpa
// interstitial, tanpa ads di halaman tools/stock.
// DORMANT by design: kalau slotId belum diisi dari AdSense console, slot
// render null — nol layout shift (CLS 0), nol ruang kosong di halaman.
// Pasca-aktif: container min-height 280px mencegah reflow saat iklan masuk
// (praktik umum; tinggi diset SETELAH iklan pertama ter-serve).
//
// TANPA useEffect yang mensimulasikan timing Ads bygoogle — versi spesifik:
// page load "load", dan interaksi "interaction" (viewport) untuk lazy load.

"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

export function AdSlot({
  slotId,
  format = "auto",
  minHeight = 280,
  className,
}: {
  slotId?: string;
  format?: "auto" | "horizontal";
  minHeight?: number;
  className?: string;
}) {
  const ref = useRef<HTMLModElement | null>(null);
  const pushed = useRef(false);

  useEffect(() => {
    if (!slotId || !ADSENSE_CLIENT || pushed.current) return;
    if (!ref.current) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushed.current = true;
    } catch {
      // adsbygoogle belum termuat (script async) — biarkan; retry tak perlu,
      // loader sendiri akan scan <ins class="adsbygoogle"> saat termuat.
    }
  }, [slotId]);

  if (!slotId || !ADSENSE_CLIENT) return null;

  return (
    <div
      className={`mt-8 ${className ?? ""}`}
      data-ad-container="berita-bottom"
    >
      <ins
        ref={ref}
        className="adsbygoogle"
        style={{ display: "block", minHeight, textAlign: "center" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slotId}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  );
}
