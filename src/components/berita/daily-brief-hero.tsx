import Link from "next/link";
import { wibDayKey } from "@/lib/datetime-wib";
import { stripJk } from "@/lib/utils";
import { extractArticleTickers } from "@/lib/rehype-stock-linker";

export interface DailyBriefHeroData {
  slug: string;
  title: string;
  excerpt: string | null;
  publishedAt: Date;
}

function relativeDayId(d: Date): string {
  // WIB calendar-day diff (raw UTC-day math mislabels across the 00:00 WIB line)
  const diff = Math.round(
    (new Date(wibDayKey(new Date())).getTime() - new Date(wibDayKey(d)).getTime()) / 86400000,
  );
  if (diff <= 0) return "Hari ini";
  if (diff === 1) return "Kemarin";
  if (diff < 7) return `${diff} hari lalu`;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
}

function briefBadgeLabel(slug: string): string {
  if (slug.startsWith("analis-sore-")) return "Analis Sore";
  if (slug.startsWith("analis-pagi-")) return "Analis Pagi";
  if (slug.startsWith("aliran-dana-asing-")) return "Aliran Dana Asing";
  return "Brief Pagi";
}

/**
 * Featured daily-brief card on /berita — market-wide brief or latest daily
 * analyst recap. Hidden entirely when no brief exists.
 */
export function DailyBriefHero({
  brief,
  variant = "full",
}: {
  brief: DailyBriefHeroData | null;
  variant?: "full" | "compact";
}) {
  if (!brief) return null;
  const badgeLabel = briefBadgeLabel(brief.slug);

  if (variant === "compact") {
    return (
      <Link
        href={`/berita/${brief.slug}`}
        data-engagement="brief_open"
        className="group flex items-center gap-3 rounded-xl border border-accent/25 bg-gradient-to-br from-accent/5 to-transparent px-4 py-3 hover:depth-shadow-hover transition-all"
        aria-label={`Baca brief pasar hari ini: ${brief.title}`}
      >
        <span className="shrink-0 rounded-full bg-accent/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
          {badgeLabel}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-text-primary group-hover:text-accent transition-colors">
            {brief.title}
          </span>
          <span className="block text-xs text-text-tertiary">
            {relativeDayId(new Date(brief.publishedAt))} · Rekap pasar IDX terbaru
          </span>
        </span>
        <span className="shrink-0 text-text-tertiary group-hover:text-accent group-hover:translate-x-0.5 transition-all" aria-hidden>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </span>
      </Link>
    );
  }

  const heroTickers = extractArticleTickers(
    { title: brief.title, excerpt: brief.excerpt },
    4,
  );

  return (
    <section aria-label="Brief pasar hari ini" className="mb-6">
      <article className="rounded-xl border border-accent/25 bg-gradient-to-br from-accent/5 to-transparent p-5 hover:depth-shadow-hover transition-all">
        <Link
          href={`/berita/${brief.slug}`}
          data-engagement="brief_open"
          className="group block"
        >
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
              {badgeLabel}
            </span>
            <span className="text-xs text-text-tertiary">{relativeDayId(new Date(brief.publishedAt))}</span>
          </div>
          <h2 className="mt-2.5 font-heading text-lg sm:text-xl font-bold text-text-primary leading-snug group-hover:text-accent transition-colors">
            {brief.title}
          </h2>
          {brief.excerpt && (
            <p className="mt-1.5 text-sm text-text-secondary leading-relaxed line-clamp-2">{brief.excerpt}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <span className="text-sm font-semibold text-accent group-hover:underline">
              Baca brief lengkap →
            </span>
            <span className="text-xs text-text-tertiary">
              Semua saham yang disebut otomatis terhubung ke chart-nya
            </span>
          </div>
        </Link>
        {heroTickers.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-accent/15 pt-2.5">
            <span className="text-[11px] font-medium text-text-tertiary mr-0.5">Saham disebut:</span>
            {heroTickers.map((t) => (
              <Link
                key={t}
                href={`/stocks/${t}`}
                data-engagement="chip_beritaArchiveTicker"
                data-nav-label="nav_newsTickerChip_click"
                className="inline-flex items-center min-h-11 rounded-md border border-accent/25 bg-accent/10 px-2 py-0.5 font-mono text-xs font-semibold text-accent hover:bg-accent/20 transition-colors"
              >
                {stripJk(t)}
              </Link>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
