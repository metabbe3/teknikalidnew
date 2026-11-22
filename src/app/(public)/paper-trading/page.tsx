import type { Metadata } from "next";
import { PaperTradingClient } from "@/components/paper-trading/paper-trading-client";
import { ReturnTomorrowCta } from "@/components/return-tomorrow-cta";

export const metadata: Metadata = {
  alternates: { canonical: "/paper-trading" },
  title: "Paper Trading — Latihan Jual Beli Saham Tanpa Risiko | Teknikal.id",
  description:
    "Simulasi jual beli saham IDX dengan harga pasar sesungguhnya. Latih strategi tanpa risiko uang nyata, gratis.",
};

export default function PaperTradingPage() {
  return (
    <>
      <PaperTradingClient />
      {/* prd-2026-11-21-01 AC2: follow-up SSR utk landing panas one-visit (/paper-trading 10 first-seen 7d) */}
      <ReturnTomorrowCta variant="paper-trading" />
    </>
  );
}
