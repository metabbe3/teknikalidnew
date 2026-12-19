"use client";

import { useState } from "react";
import { Calculator } from "lucide-react";

interface FeePreset {
  label: string;
  buyPct: number;
  sellPct: number;
}

const FEE_PRESETS: FeePreset[] = [
  { label: "Standar Sekuritas (0,15% / 0,25%)", buyPct: 0.15, sellPct: 0.25 },
  { label: "Diskon / Ritel Aktif (0,10% / 0,20%)", buyPct: 0.10, sellPct: 0.20 },
  { label: "Premium / Full Service (0,20% / 0,30%)", buyPct: 0.20, sellPct: 0.30 },
];

function formatIdr(n: number): string {
  return `Rp${Math.round(n).toLocaleString("id-ID")}`;
}

export function BrokerFeeCalculator() {
  const [nominal, setNominal] = useState(10_000_000);
  const [presetIdx, setPresetIdx] = useState(0);
  const preset = FEE_PRESETS[presetIdx] ?? FEE_PRESETS[0];

  const safeNominal = Number.isFinite(nominal) && nominal > 0 ? nominal : 0;
  const buyFee = safeNominal * (preset.buyPct / 100);
  const sellFee = safeNominal * (preset.sellPct / 100);
  const totalFee = buyFee + sellFee;
  const breakEvenPct = safeNominal > 0 ? (totalFee / safeNominal) * 100 : 0;

  return (
    <section className="mt-8 rounded-xl border border-border bg-bg-card p-6">
      <div className="flex items-center gap-2 mb-2">
        <Calculator className="h-5 w-5 text-accent" aria-hidden="true" />
        <h2 className="text-lg font-bold text-text-primary">
          Kalkulator Biaya Transaksi &amp; Titik Impas (BEP)
        </h2>
      </div>
      <p className="text-sm text-text-secondary mb-5">
        Hitung estimasi fee beli, fee jual (termasuk pajak PPh final 0,1%), dan kenaikan minimal
        yang dibutuhkan agar transaksi Anda balik modal.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-text-secondary">
            Nilai Transaksi (Rp)
          </span>
          <input
            type="number"
            min={100_000}
            step={500_000}
            value={nominal}
            onChange={(e) => setNominal(Math.max(0, Number(e.target.value) || 0))}
            className="w-full rounded-lg border border-border bg-bg-primary px-3 py-2 text-sm font-mono text-text-primary"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-text-secondary">
            Skema Fee Sekuritas
          </span>
          <select
            value={presetIdx}
            onChange={(e) => setPresetIdx(Number(e.target.value))}
            className="w-full rounded-lg border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary"
          >
            {FEE_PRESETS.map((p, i) => (
              <option key={p.label} value={i}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border border-border/60 bg-bg-surface p-3">
          <p className="text-[11px] text-text-tertiary">Fee Beli ({preset.buyPct}%)</p>
          <p className="mt-1 font-mono text-sm font-bold text-text-primary">{formatIdr(buyFee)}</p>
        </div>
        <div className="rounded-lg border border-border/60 bg-bg-surface p-3">
          <p className="text-[11px] text-text-tertiary">Fee Jual ({preset.sellPct}%)</p>
          <p className="mt-1 font-mono text-sm font-bold text-text-primary">{formatIdr(sellFee)}</p>
        </div>
        <div className="rounded-lg border border-border/60 bg-bg-surface p-3">
          <p className="text-[11px] text-text-tertiary">Total Biaya Pulang-Pergi</p>
          <p className="mt-1 font-mono text-sm font-bold text-accent">{formatIdr(totalFee)}</p>
        </div>
        <div className="rounded-lg border border-border/60 bg-bg-surface p-3">
          <p className="text-[11px] text-text-tertiary">Kenaikan Minimal BEP</p>
          <p className="mt-1 font-mono text-sm font-bold text-text-primary">
            +{breakEvenPct.toFixed(2).replace(".", ",")}%
          </p>
        </div>
      </div>
    </section>
  );
}
