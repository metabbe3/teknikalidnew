import Link from "next/link";
import { Bell, BookOpen } from "lucide-react";

/**
 * Blok CTA Screener, Akademi & Alert Telegram untuk landing SEO — server component.
 */
export function AskAiCta({ question }: { question: string }) {
  return (
    <div className="mt-8 rounded-lg border border-border bg-accent/5 p-5">
      <div className="flex items-start gap-3">
        <Bell className="mt-0.5 h-6 w-6 text-accent shrink-0" aria-hidden />
        <div className="flex-1">
          <p className="font-semibold text-text-primary">
            Pantau Sinyal &amp; Pelajari Strateginya
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {question} — saring saham sesuai kriteria teknikal Anda secara gratis, atau pasang
            notifikasi otomatis di Telegram saat level harga penting tercapai.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/stocks?view=screener"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent/90"
            >
              Buka Screener Lengkap →
            </Link>
            <Link
              href="/akademi"
              className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 text-sm font-semibold text-accent hover:bg-accent/20"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" /> Belajar di Akademi
            </Link>
            <Link
              href="/agent"
              className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-text-primary hover:bg-bg-hover"
            >
              Alert Telegram 24/7
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
