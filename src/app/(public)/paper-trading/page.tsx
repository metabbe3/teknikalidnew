import type { Metadata } from "next";
import { PaperTradingClient } from "@/components/paper-trading/paper-trading-client";

export const metadata: Metadata = {
  alternates: { canonical: "/paper-trading" },
  title: "Paper Trading — Latihan Jual Beli Saham Tanpa Risiko | Teknikal.id",
  description:
    "Simulasi jual beli saham IDX dengan harga pasar sesungguhnya. Latih strategi tanpa risiko uang nyata, gratis.",
};

export default function PaperTradingPage() {
  return <PaperTradingClient />;
}
