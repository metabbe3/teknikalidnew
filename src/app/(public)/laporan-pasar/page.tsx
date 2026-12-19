import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/page-hero";
import { weeklyReportService } from "@/domains/stock/weekly-report.service";
import { SITE_URL } from "@/lib/constants";
import { Search, TrendingUp } from "lucide-react";
import { AdsenseScript } from "@/components/ads/adsense-script";

export const revalidate = 3600;

const MONTHS_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const metadata: Metadata = {
  title: "Laporan Pasar Saham IDX Mingguan — IHSG, Breadth & Sinyal",
  description:
    "Laporan pasar saham Indonesia setiap minggu dari data asli TeknikalID: pergerakan IHSG, market breadth, sektor terkuat-terlemah, top movers, dan sinyal golden cross / death cross.",
  alternates: { canonical: "/laporan-pasar" },
  keywords: [
    "laporan pasar saham mingguan",
    "ringkasan ihsg minggu ini",
    "market breadth idx",
    "sektor saham terkuat minggu ini",
    "golden cross saham minggu ini",
  ],
  openGraph: {
    title: "Laporan Pasar Saham IDX Mingguan",
    description: "Ringkasan mingguan pasar IDX dari data asli — IHSG, breadth, sektor, movers, sinyal.",
    url: `${SITE_URL}/laporan-pasar`,
    images: [{ url: `${SITE_URL}/api/og?title=Laporan+Pasar+Saham+IDX+Mingguan&type=berita`, width: 1200, height: 630 }],
  },
};

export default async function LaporanPasarHubPage() {
  const weeks = await weeklyReportService.getRecentWeeks(8);

  return (
    <>
      <AdsenseScript />
      <PageHero
        eyebrow="Data asli TeknikalID"
        title="Laporan Pasar Saham IDX Mingguan"
        description="Setiap minggu, dihitung langsung dari 1,5 tahun data harga dan indikator TeknikalID. Bukan opini — murni angka: IHSG, breadth, sektor, movers, dan sinyal SMA."
      />
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="space-y-2">
          {weeks.map((w, i) => {
            const slug = `minggu-${w.toISOString().slice(0, 10)}`;
            const isLatest = i === 0;
            return (
              <Link
                key={slug}
                href={`/laporan-pasar/${slug}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-bg-card p-4 hover:depth-shadow-hover transition-all"
              >
                <span>
                  <span className="text-sm font-semibold text-text-primary">
                    Minggu {w.getUTCDate()} {MONTHS_ID[w.getUTCMonth()]} {w.getUTCFullYear()}
                  </span>
                  {isLatest && (
                    <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-bold text-accent">
                      TERBARU
                    </span>
                  )}
                </span>
                <span className="text-xs text-text-tertiary">IHSG · breadth · sinyal →</span>
              </Link>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/stocks?view=screener" className="rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white hover:bg-accent/90">
            <Search className="inline h-4 w-4" /> Screener Saham
          </Link>
          <Link href="/saham-golden-cross" className="rounded-lg border border-border px-4 py-3 text-sm font-semibold hover:bg-bg-hover">
            <TrendingUp className="inline h-4 w-4" /> Saham Golden Cross
          </Link>
        </div>

        <section className="mt-10 space-y-6 rounded-xl border border-border bg-bg-card p-6">
          <div>
            <h2 className="text-lg font-bold text-text-primary">
              Cara Membaca Laporan Pasar Mingguan TeknikalID
            </h2>
            <p className="mt-2 text-sm text-text-secondary leading-relaxed">
              Setiap edisi mingguan merangkum kesehatan pasar Bursa Efek Indonesia (BEI) dari data
              harga dan indikator historis, bukan opini subjektif. Fokus utama laporan ini adalah
              membantu trader melihat apakah kenaikan IHSG ditopang oleh mayoritas saham atau hanya
              segelintir emiten berkapitalisasi besar.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-text-secondary leading-relaxed">
            <div className="rounded-lg border border-border/60 p-4">
              <h3 className="font-semibold text-text-primary mb-1">1. Market Breadth &amp; Rotasi Sektor</h3>
              <p>
                Perhatikan rasio saham di atas SMA50 dan SMA200 serta sektor dengan imbal hasil
                terkuat. Breadth yang melebar menandakan tren naik yang sehat untuk strategi swing
                trading, sedangkan breadth yang menyempit mengingatkan trader untuk memperketat
                manajemen risiko.
              </p>
            </div>
            <div className="rounded-lg border border-border/60 p-4">
              <h3 className="font-semibold text-text-primary mb-1">2. Sinyal Golden Cross &amp; Death Cross</h3>
              <p>
                Jumlah saham yang baru mencetak persilangan MA50 di atas MA200 menunjukkan pergeseran
                tren jangka menengah. Gabungkan pembacaan ini dengan{" "}
                <Link href="/aliran-dana-asing" className="text-accent hover:underline">
                  aliran dana asing
                </Link>{" "}
                dan{" "}
                <Link href="/market-structure" className="text-accent hover:underline">
                  struktur pasar harian
                </Link>
                .
              </p>
            </div>
          </div>
          <p className="text-xs text-text-tertiary">
            Ingin mempelajari dasar indikator yang dipakai di laporan ini? Baca{" "}
            <Link href="/akademi" className="text-accent hover:underline">
              panduan lengkap di Akademi TeknikalID
            </Link>{" "}
            atau tinjau{" "}
            <Link href="/metodologi" className="text-accent hover:underline">
              metodologi perhitungan indikator
            </Link>
            .
          </p>
        </section>
      </div>
    </>
  );
}
