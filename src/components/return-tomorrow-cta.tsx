/**
 * ReturnTomorrowCta — prd-2026-11-21-01 AC2 (INTERVENSI KONTEN).
 *
 * DENOMINATOR FLOOD: 149 anonId baru 7d, 98,7% sekali-kunjung; satu-satunya
 * jalur freeze-safe menaikkan returning-ratio = memberi visitor baru alasan
 * eksplisit kembali di HARI BERBEDA (bukan goodhart numerator).
 *
 * Server component murni (SSR, 0 client-JS, 0 migrasi). Copy jujur: janji
 * nilai konkret "besok" (sinyal pagi / radar / jurnal posisi), bukan clickbait.
 * Preseden pola: ChannelCta (stock/channel-cta.tsx) + tap-target 44px (ux-1120-02).
 */
import Link from "next/link";
import { CalendarClock } from "lucide-react";

interface ReturnTomorrowCtaProps {
  /** Varian pesan sesuai konteks landing. */
  variant: "home" | "stocks" | "paper-trading";
}

const COPY: Record<ReturnTomorrowCtaProps["variant"], { text: string; cta: string; href: string }> = {
  home: {
    text: "Pasar buka lagi besok 09:00 WIB — brief pagi terbit ~06:30, sebelum bel ketiga.",
    cta: "Besok balik baca brief pagi",
    href: "/berita",
  },
  stocks: {
    text: "Sinyal golden cross & oversold dihitung ulang tiap sesi tutup — kondisi saham favorit bisa berubah besok.",
    cta: "Besok cek lagi sinyal hari ini",
    href: "/saham-golden-cross",
  },
  "paper-trading": {
    text: "Posisi simulasi bergerak tiap sesi — cek harga penutupan besok supaya jurnal kamu tidak tertinggal.",
    cta: "Besok cek posisi kamu lagi",
    href: "/paper-trading",
  },
};

export function ReturnTomorrowCta({ variant }: ReturnTomorrowCtaProps) {
  const c = COPY[variant];
  return (
    <div
      className="mt-6 flex flex-col gap-3 rounded-xl border border-border bg-bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
      data-return-tomorrow={variant}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0 text-text-tertiary" aria-hidden="true">
          <CalendarClock size={20} strokeWidth={2} />
        </span>
        <p className="text-sm leading-relaxed text-text-secondary">
          {c.text}
        </p>
      </div>
      <Link
        href={c.href}
        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-border bg-bg-hover px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-bg-card"
        data-engagement="cta_return_tomorrow"
      >
        {c.cta}
      </Link>
    </div>
  );
}
