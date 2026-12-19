"use client";

/**
 * PaperTradingClient — shell client untuk /paper-trading.
 * Dipisah dari page.tsx (server) supaya halaman bisa punya metadata
 * + canonical untuk SEO (audit GSC 22 Nov: /paper-trading NO-CANONICAL).
 * Cross-link riset (prd-2026-11-19-01 AC4) tetap dirender di sini.
 */
import { Suspense } from "react";
import { ToastProvider } from "@/components/paper-trading/toast";
import { PaperTradingDashboard } from "@/components/paper-trading/paper-trading-dashboard";

export function PaperTradingClient() {
  return (
    <ToastProvider>
      <Suspense fallback={<div className="max-w-2xl mx-auto px-4 pt-6 pb-24"><div className="skeleton-shimmer h-40 rounded-2xl" /></div>}>
        <PaperTradingDashboard />
      </Suspense>
      {/* prd-2026-11-19-01 AC4: cross-cluster wiring — riset arus dana asing utk
          pengguna simulasi (guest & login sama-sama lihat blok ini). */}
      <p className="max-w-2xl mx-auto px-4 pb-8 text-sm text-text-secondary leading-relaxed">
        Butuh ide posisi? Cek{" "}
        <a href="/aliran-dana-asing" className="text-accent hover:underline">aliran dana asing BEI hari ini</a>{" "}
        — saham yang sedang diborong investor asing, gratis tanpa login.
      </p>
    </ToastProvider>
  );
}
