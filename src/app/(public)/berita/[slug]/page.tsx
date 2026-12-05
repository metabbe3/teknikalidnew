import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/safe-json-ld";
import { notFound, permanentRedirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { SITE_URL, IDX40_TICKERS } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { ArticleContent, extractHeadings, estimateReadingTime, splitMidArticle } from "@/components/article/article-renderer";
import { extractArticleTickers } from "@/lib/rehype-stock-linker";
import { formatDecimalId } from "@/lib/format-number";
import { ArrowLeft, Clock, ChevronRight, MessageCircle } from "lucide-react";
import { ShareButtons } from "@/components/ui/share-buttons";
import { ArticleType } from "@/generated/prisma/client";
import { stockMarketService } from "@/domains/stock/stock-market.service";
import { StockArticleCard } from "@/components/stock/stock-article-card";
import { stripMarkdown, stripJk, changeColor } from "@/lib/utils";
import { SnapshotBriefing, type SnapshotBriefingData } from "@/components/berita/snapshot-briefing";
import { RelatedSignals } from "@/components/berita/related-signals";
import { TelegramSubscribeCta } from "@/components/telegram/subscribe-cta";
import { GuestSellModal } from "@/components/telegram/guest-sell-modal";
import { UhuAskCtaLink } from "@/components/uhu/uhu-provider";
import { AdSlot } from "@/components/ads/ad-slot";
import { AdsenseScript } from "@/components/ads/adsense-script";
import { decimalToNumber, bigIntToNumber } from "@/lib/serialize";
import { isStaleArticle, DATA_SOURCE_LABEL } from "@/domains/article/article-freshness";

// Renderable at /berita/<slug>. Per-ticker types (STOCK_ANALYSIS, DAILY_SNAPSHOT,
// MOVEMENT_ANALYSIS) 308 to /stocks via proxy.ts — kept renderable for direct
// edge cases but never linked internally (see LINKABLE_TYPES).
const BERITA_TYPES: ArticleType[] = [ArticleType.STOCK_ANALYSIS, ArticleType.NEWS, ArticleType.GENERAL, ArticleType.DAILY_SNAPSHOT, ArticleType.MOVEMENT_ANALYSIS];

// Internal links (prev/next/related) point only at types with live /berita pages.
const LINKABLE_TYPES: ArticleType[] = [ArticleType.NEWS, ArticleType.GENERAL];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await prisma.article.findUnique({
    where: { slug },
    select: { title: true, excerpt: true, articleType: true, tickerTag: true, publishedAt: true, updatedAt: true },
  });
  if (!article || !BERITA_TYPES.includes(article.articleType)) return {};

  const ogImage = `${SITE_URL}/api/og?title=${encodeURIComponent(article.title)}&type=berita${article.tickerTag ? `&ticker=${article.tickerTag.replace(".JK", "")}` : ""}`;

  // noindex non-IDX40 DAILY_SNAPSHOT pages — reduces "scaled content" signal (spam update recovery)
  const isLongTailSnapshot = article.articleType === ArticleType.DAILY_SNAPSHOT
    && article.tickerTag != null
    && !IDX40_TICKERS.includes(article.tickerTag);
  // E-E-A-T: noindex stale articles so time-sensitive queries don't rank on old data
  const isStale = isStaleArticle(article);

  return {
    title: article.title,
    description: article.excerpt,
    alternates: { canonical: `/berita/${slug}` },
    ...((isLongTailSnapshot || isStale) ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: article.title,
      description: article.excerpt ?? undefined,
      type: "article",
      url: `${SITE_URL}/berita/${slug}`,
      publishedTime: article.publishedAt.toISOString(),
      modifiedTime: article.updatedAt.toISOString(),
      images: [{ url: ogImage, width: 1200, height: 630, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.excerpt ?? undefined,
    },
  };
}

export default async function BeritaArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await prisma.article.findUnique({
    where: { slug },
    include: {
      author: { select: { name: true, username: true, image: true } },
      reviewedBy: { select: { name: true, username: true } },
    },
  });

  // EDUCATIONAL articles are canonical at /akademi/<slug>. Legacy /berita/<slug>
  // URLs (indexed/shared pre-reorg qa-2026-09-21-03) get a 308 to the canonical
  // page instead of a hard 404 — link equity + user trust preserved.
  // qa-2026-10-30-03
  if (article && article.status === "PUBLISHED" && article.articleType === ArticleType.EDUCATIONAL) {
    permanentRedirect(`/akademi/${article.slug}`);
  }

  if (!article || article.status !== "PUBLISHED" || !BERITA_TYPES.includes(article.articleType)) notFound();

  const headings = extractHeadings(article.content, article.title);
  const readingTime = estimateReadingTime(article.content);
  const mentionedTickers = extractArticleTickers(article, 6);
  const relatedSignalTicker = article.tickerTag ?? mentionedTickers[0] ?? null;
  const primaryTicker = article.tickerTag ?? mentionedTickers[0] ?? null;
  const primaryClean = primaryTicker ? stripJk(primaryTicker) : null;
  // ux-2026-11-11-02 (PRD prd-2026-11-12-01 OPSI A): slot retensi mid-article —
  // setelah H2 ke-2 (fallback paragraf-4). Kedua bagian dirender lewat
  // ArticleContent (pipeline remark/rehype identik — sanitasi & TOC tak berubah).
  const midSplit = splitMidArticle(article.content, article.title);

  // DAILY_SNAPSHOT → hydrate live stock data by ticker for the briefing dashboard
  const isSnapshot = article.articleType === ArticleType.DAILY_SNAPSHOT && !!article.tickerTag;
  let briefingData: SnapshotBriefingData | null = null;
  if (isSnapshot && article.tickerTag) {
    try {
      const d = await stockMarketService.getStockDetailForPage(article.tickerTag);
      const ind = d.indicator;
      briefingData = {
        ticker: d.stock.ticker,
        name: d.stock.name,
        sector: d.stock.sector ?? null,
        close: d.close,
        change: d.change,
        changePercent: d.changePercent,
        sparkline: d.prices
          .slice(0, 30)
          .map((p) => decimalToNumber(p.close))
          .filter((v): v is number => v !== null)
          .reverse(),
        latest: d.latest
          ? {
              open: decimalToNumber(d.latest.open),
              high: decimalToNumber(d.latest.high),
              low: decimalToNumber(d.latest.low),
              volume: bigIntToNumber(d.latest.volume),
            }
          : null,
        week52High: d.week52High,
        week52Low: d.week52Low,
        indicator: ind
          ? {
              signalScore: ind.signalScore,
              signalLabel: ind.signalLabel,
              rsi14: ind.rsi14,
              macdHist: ind.macdHist,
              sma20: ind.sma20,
              sma50: ind.sma50,
              sma200: ind.sma200,
              stochK: ind.stochK,
              stochD: ind.stochD,
              adx: ind.adx,
              bbUpper: ind.bbUpper,
              bbLower: ind.bbLower,
              supertrend: ind.supertrend,
              obvTrend: ind.obvTrend,
              isGorengan: ind.isGorengan,
            }
          : null,
      };
    } catch {
      briefingData = null;
    }
  }

  // 5 artikel terkait per ticker di halaman artikel (query artikel dengan ticker overlap terbaru)
  const tickersToMatch = Array.from(
    new Set([
      ...(article.tickerTag ? [article.tickerTag, article.tickerTag.replace(/\.JK$/i, "")] : []),
      ...mentionedTickers,
      ...mentionedTickers.map((t) => t.replace(/\.JK$/i, "")),
    ]),
  );

  const [prevArticle, nextArticle, stockCards] = await Promise.all([
    prisma.article.findFirst({
      where: { status: "PUBLISHED", articleType: { in: LINKABLE_TYPES }, publishedAt: { lt: article.publishedAt } },
      orderBy: { publishedAt: "desc" },
      select: { slug: true, title: true },
    }),
    prisma.article.findFirst({
      where: { status: "PUBLISHED", articleType: { in: LINKABLE_TYPES }, publishedAt: { gt: article.publishedAt } },
      orderBy: { publishedAt: "asc" },
      select: { slug: true, title: true },
    }),
    mentionedTickers.length > 0
      ? stockMarketService.getStockBatchWithIndicators(mentionedTickers).catch(() => [])
      : Promise.resolve([]),
  ]);

  let relatedArticles = tickersToMatch.length > 0
    ? await prisma.article.findMany({
        where: {
          status: "PUBLISHED",
          articleType: { in: LINKABLE_TYPES },
          id: { not: article.id },
          OR: [
            { tickerTag: { in: tickersToMatch } },
            { tags: { hasSome: tickersToMatch } },
          ],
        },
        orderBy: { publishedAt: "desc" },
        take: 3,
        select: { id: true, slug: true, title: true, publishedAt: true, articleType: true, tickerTag: true },
      })
    : [];

  if (relatedArticles.length === 0) {
    relatedArticles = await prisma.article.findMany({
      where: {
        status: "PUBLISHED",
        articleType: { in: LINKABLE_TYPES },
        id: { not: article.id },
      },
      orderBy: { publishedAt: "desc" },
      take: 3,
      select: { id: true, slug: true, title: true, publishedAt: true, articleType: true, tickerTag: true },
    });
  }

  const ogImageUrl = `${SITE_URL}/api/og?title=${encodeURIComponent(article.title)}&type=berita${article.tickerTag ? `&ticker=${article.tickerTag.replace(".JK", "")}` : ""}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["NewsArticle", "Article"],
        headline: article.title,
        description: article.excerpt,
        datePublished: (article.publishedAt ?? article.createdAt).toISOString(),
        dateModified: article.updatedAt.toISOString(),
        image: ogImageUrl,
        author: {
          // E-E-A-T wave-5: YMYL finansial — Person dipertanggungjawabkan (reviewer agent tetap tercatat sebagai editor kalau ada)
          "@type": "Person",
          name: "Nicholas Andrian Surjadi",
          url: `${SITE_URL}/about`,
          jobTitle: "Founder & Technical Risk Engineer",
        },
        ...(article.reviewedBy
          ? { editor: { "@type": "Person", name: article.reviewedBy.name, url: `${SITE_URL}/berita` } }
          : {}),
        publisher: {
          "@type": "Organization",
          name: "TeknikalID",
          url: SITE_URL,
          logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` },
        },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": `${SITE_URL}/berita/${slug}`,
        },
        ...(article.tickerTag
          ? { about: { "@type": "Corporation", tickerSymbol: article.tickerTag } }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Berita", item: `${SITE_URL}/berita` },
          ...(article.tickerTag
            ? [{ "@type": "ListItem" as const, position: 2, name: article.tickerTag.replace(".JK", ""), item: `${SITE_URL}/stocks/${article.tickerTag}` }]
            : []),
          { "@type": "ListItem", position: article.tickerTag ? 3 : 2, name: article.title, item: `${SITE_URL}/berita/${slug}` },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      <div className="min-h-screen bg-bg-primary">
        <div className="max-w-7xl mx-auto px-4 py-10">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-1.5 text-xs font-mono text-text-tertiary mb-8">
            <Link href="/berita" className="hover:text-accent transition-colors flex items-center gap-1">
              <ArrowLeft className="h-3 w-3" />
              Berita
            </Link>
            {article.tickerTag && (
              <>
                <ChevronRight className="h-3 w-3 opacity-40" />
                <Link
                  href={`/stocks/${article.tickerTag}`}
                  className="text-accent hover:underline transition-colors"
                >
                  {article.tickerTag.replace(".JK", "")}
                </Link>
              </>
            )}
            <ChevronRight className="h-3 w-3 opacity-40" />
            <span className="text-text-secondary truncate max-w-[200px] sm:max-w-none">
              {stripMarkdown(article.title)}
            </span>
          </nav>

          {/* Two-column layout */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-10">
            {/* Main content */}
            <div>
              {/* Article header */}
              <header className="mb-10">
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  {article.tickerTag ? (
                    <Link
                      href={`/stocks/${article.tickerTag}`}
                      className="relative text-xs font-mono font-semibold text-accent bg-accent/10 px-2 py-0.5 rounded hover:bg-accent/20 transition-colors before:absolute before:-inset-x-1 before:-inset-y-3 before:content-['']"
                    >
                      {article.tickerTag.replace(".JK", "")}
                    </Link>
                  ) : mentionedTickers.length > 0 ? (
                    mentionedTickers.slice(0, 4).map((t) => (
                      <Link
                        key={t}
                        href={`/stocks/${t}`}
                        className="relative text-xs font-mono font-semibold text-accent bg-accent/10 px-2 py-0.5 rounded hover:bg-accent/20 transition-colors before:absolute before:-inset-x-1 before:-inset-y-3 before:content-['']"
                      >
                        {t.replace(".JK", "")}
                      </Link>
                    ))
                  ) : null}
                </div>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-text-primary mb-5">
                  {stripMarkdown(article.title)}
                </h1>

                {article.coverImageUrl && (
                  <div className="rounded-xl overflow-hidden mb-6 aspect-[2/1] max-h-[400px]">
                    <img src={article.coverImageUrl} alt={article.title} width={1200} height={600} className="w-full h-full object-cover" loading="eager" fetchPriority="high" />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-4 text-sm text-text-tertiary">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-accent/10 text-accent text-xs font-semibold flex items-center justify-center">
                      T
                    </div>
                    <div className="flex flex-col leading-tight">
                      <span className="text-text-secondary font-medium">
                        Tim Editorial TeknikalID · Ditinjau oleh{" "}
                        <Link href="/about" className="hover:text-accent underline-offset-2 hover:underline">
                          {article.reviewedBy?.name ?? "Nicholas Andrian Surjadi"}
                        </Link>
                      </span>
                      <span className="font-mono text-[11px] text-text-tertiary">
                        Data terakhir: {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(article.updatedAt))} · Sumber: {DATA_SOURCE_LABEL} ·{" "}
                        <Link href="/metodologi" className="hover:text-accent underline-offset-2 hover:underline">
                          Metodologi
                        </Link>
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-xs">
                    {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(article.publishedAt))}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-xs">
                    <Clock className="h-3 w-3" />
                    {readingTime} menit baca
                  </span>
                </div>

                {article.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-4">
                    {article.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs bg-accent-muted text-accent border-0">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </header>

              {/* Share bar */}
              <div className="flex items-center gap-3 py-3 mb-6 border-y border-border">
                <ShareButtons
                  url={`${SITE_URL}/berita/${slug}`}
                  title={article.title}
                  text={article.excerpt ?? undefined}
                />
              </div>

              {/* Strip Saham Terkait Hari Ini + CTA Bot di Atas Body (<25% Scroll, T3) */}
              <div className="mb-6 rounded-xl border border-border bg-bg-card p-3.5 depth-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-xs font-semibold text-text-secondary mr-1">
                    Saham Terkait Hari Ini:
                  </span>
                  {stockCards.length > 0 ? (
                    stockCards.map((s) => {
                      const clean = stripJk(s.ticker);
                      const scoreStr =
                        s.signalScore !== null
                          ? `${s.signalScore > 0 ? "+" : ""}${formatDecimalId(s.signalScore, 2)}`
                          : null;
                      return (
                        <Link
                          key={s.ticker}
                          href={`/stocks/${s.ticker}`}
                          data-engagement="chip_beritaHeaderTicker"
                          data-nav-label="nav_newsTickerChip_click"
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-border bg-bg/80 px-2 py-0.5 font-mono text-xs font-semibold hover:border-accent/40 hover:bg-bg-hover transition-colors"
                        >
                          <span className="text-text-primary">{clean}</span>
                          {s.changePercent !== null && (
                            <span className={changeColor(s.changePercent)}>
                              {s.changePercent >= 0 ? "+" : ""}
                              {formatDecimalId(s.changePercent, 1)}%
                            </span>
                          )}
                          {scoreStr && (
                            <span className="rounded bg-accent/10 px-1 py-0.2 text-[10px] font-bold text-accent">
                              {scoreStr}
                            </span>
                          )}
                        </Link>
                      );
                    })
                  ) : mentionedTickers.length > 0 ? (
                    mentionedTickers.map((t) => (
                      <Link
                        key={t}
                        href={`/stocks/${t}`}
                        data-engagement="chip_beritaHeaderTicker"
                        data-nav-label="nav_newsTickerChip_click"
                        className="inline-flex min-h-11 items-center rounded-md border border-accent/25 bg-accent/10 px-2 py-0.5 font-mono text-xs font-semibold text-accent hover:bg-accent/20 transition-colors"
                      >
                        {stripJk(t)}
                      </Link>
                    ))
                  ) : (
                    <Link
                      href="/stocks"
                      data-engagement="chip_beritaHeaderTicker"
                      data-nav-label="nav_newsTickerChip_click"
                      className="inline-flex min-h-11 items-center rounded-md border border-accent/25 bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent hover:bg-accent/20 transition-colors"
                    >
                      Lihat Radar Saham →
                    </Link>
                  )}
                </div>
                <UhuAskCtaLink
                  guestHref="/agent"
                  data-engagement="funnel_beritaTopBotCta"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20 transition-colors shrink-0"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Tanya dampak berita ini ke AI — gratis 3x
                </UhuAskCtaLink>
              </div>

              {/* Snapshot briefing dashboard (DAILY_SNAPSHOT only) */}
              {briefingData && <SnapshotBriefing data={briefingData} />}

              {/* Analysis body — ux-2026-11-11-02: RelatedSignals mid-article
                  (setelah H2 ke-2; fallback paragraf-4). Modul bawah TETAP ada
                  (AC3 no-regresi-SEO). 0 ticker → RelatedSignals null (no empty state). */}
              {midSplit.insertAt !== null ? (
                <>
                  <ArticleContent content={midSplit.before} title={article.title} />
                  <RelatedSignals ticker={relatedSignalTicker} variant="mid" />
                  <ArticleContent content={midSplit.after} title={article.title} />
                </>
              ) : (
                <ArticleContent content={article.content} title={article.title} />
              )}

              {/* CTA Bot di Akhir Artikel (T3) */}
              <div className="mt-6 rounded-xl border border-accent/30 bg-gradient-to-br from-accent/10 via-accent/5 to-transparent p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                    Tanya AI via Telegram
                  </p>
                  <p className="text-sm font-semibold text-text-primary mt-0.5">
                    {primaryClean
                      ? `Ingin tahu strategi entry, support-resistance, & dampak berita ini pada ${primaryClean}?`
                      : "Ingin tahu saham apa yang diuntungkan dari berita pasar hari ini?"}
                  </p>
                  <p className="text-xs text-text-secondary mt-1">
                    Tanya langsung ke Agent AI TeknikalID di Telegram — respons instan berbasis data teknikal &amp; fundamental (3 pertanyaan pertama gratis).
                  </p>
                </div>
                <UhuAskCtaLink
                  guestHref="/agent"
                  data-engagement="funnel_newsBotCta_click"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-xs font-bold text-white hover:bg-accent/90 transition-colors shrink-0"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {primaryClean ? `Analisa ${primaryClean} di Bot` : "Tanya AI di Bot Telegram"}
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </UhuAskCtaLink>
              </div>

              {/* Slot iklan bawah artikel — ads-2026-11-26-01. Dormant sampai
                  NEXT_PUBLIC_ADSENSE_SLOT_BERITA diisi dari AdSense console;
                  slot belum ada di console = render null (nol CLS, nol ruang
                  kosong). */}
              <AdsenseScript />
              <AdSlot slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_BERITA} />

              {/* Jembatan analisa teknikal emiten yang dibahas (Batch C) */}
              <div className="mt-8 p-4 sm:p-5 rounded-xl border border-border bg-bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-tertiary">
                    Analisa Saham
                  </p>
                  <p className="text-sm font-semibold text-text-primary mt-0.5">
                    {mentionedTickers.length > 0
                      ? `Lihat analisa teknikal emiten yang dibahas: ${mentionedTickers.map((t) => t.replace(".JK", "")).slice(0, 4).join(", ")}`
                      : "Lihat analisa teknikal emiten yang dibahas"}
                  </p>
                  <p className="text-xs text-text-secondary mt-1">
                    Cek skor sinyal, support-resistance, dan indikator teknikal lengkap tanpa login.
                  </p>
                </div>
                <Link
                  href={mentionedTickers.length === 1 ? `/stocks/${mentionedTickers[0]}` : "/stocks"}
                  className="inline-flex min-h-11 sm:min-h-0 items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent/90 transition-colors shrink-0"
                >
                  <span>Lihat Analisa Saham</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {/* Stock cards for mentioned tickers — first: direct continuation of reading intent */}
              {stockCards.length > 0 && (
                <div className="mt-8 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-tertiary">Saham Terkait</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {stockCards.map((stock) => (
                      <StockArticleCard key={stock.ticker} {...stock} />
                    ))}
                  </div>
                </div>
              )}

              {/* Contextual signal links (server-rendered, SEO/discovery) */}
              <RelatedSignals ticker={relatedSignalTicker} />

              {/* Pantau via Telegram — aktif untuk semua artikel berita */}
              <div className="mt-6">
                <TelegramSubscribeCta
                  ticker={article.tickerTag ?? (mentionedTickers[0] ?? undefined)}
                  startParam={
                    article.tickerTag
                      ? `web_${article.tickerTag.replace(/\.JK$/, "")}`
                      : mentionedTickers[0]
                      ? `web_${mentionedTickers[0].replace(/\.JK$/, "")}`
                      : "web_berita"
                  }
                />
              </div>

              {/* Related articles */}
              {relatedArticles.length > 0 && (
                <div className="mt-8 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-tertiary">Artikel Terkait</p>
                  <div className="space-y-2">
                    {relatedArticles.map((ra) => (
                      <Link key={ra.id} href={`/berita/${ra.slug}`} className="group block bg-bg-card rounded-xl depth-shadow p-4 hover:depth-shadow-hover transition-all">
                        <div className="flex items-start gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-text-primary group-hover:text-accent transition-colors line-clamp-2">
                              {ra.title}
                            </p>
                            <p className="text-xs text-text-tertiary mt-1 font-mono">
                              {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(ra.publishedAt))}
                            </p>
                          </div>
                          {ra.tickerTag && (
                            <span className="text-xs font-mono font-semibold text-accent bg-accent/10 px-2 py-0.5 rounded shrink-0">
                              {ra.tickerTag.replace(".JK", "")}
                            </span>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Source attribution */}
              {article.generationMeta && typeof article.generationMeta === "object" && "sourceUrl" in article.generationMeta && (
                <div className="mt-8 p-4 bg-bg-card rounded-xl depth-shadow border-l-4 border-accent/30">
                  <p className="text-xs text-text-tertiary font-medium mb-1">Referensi</p>
                  <a href={String(article.generationMeta.sourceUrl)} target="_blank" rel="noopener noreferrer" className="text-sm text-accent hover:underline">
                    {String(article.generationMeta.sourceName ?? "Baca selengkapnya")}
                  </a>
                </div>
              )}

              {/* Prev / Next navigation */}
              {(prevArticle || nextArticle) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8">
                  {prevArticle ? (
                    <Link href={`/berita/${prevArticle.slug}`} className="group bg-bg-card rounded-xl depth-shadow p-5 hover:depth-shadow-hover transition-all">
                      <p className="text-xs text-text-tertiary font-medium mb-1">Analisa Sebelumnya</p>
                      <p className="text-sm font-semibold text-text-primary group-hover:text-accent transition-colors line-clamp-2">{prevArticle.title}</p>
                    </Link>
                  ) : (
                    <div />
                  )}
                  {nextArticle && (
                    <Link href={`/berita/${nextArticle.slug}`} className="group bg-bg-card rounded-xl depth-shadow p-5 hover:depth-shadow-hover transition-all text-right">
                      <p className="text-xs text-text-tertiary font-medium mb-1">Analisa Selanjutnya</p>
                      <p className="text-sm font-semibold text-text-primary group-hover:text-accent transition-colors line-clamp-2">{nextArticle.title}</p>
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* TOC sidebar */}
            {headings.length > 0 && (
              <aside className="hidden lg:block">
                <div className="toc-sidebar">
                  <div className="bg-bg-card rounded-xl depth-shadow p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-text-tertiary mb-3">Daftar Isi</p>
                    <nav className="space-y-0.5">
                      {headings.map((h) => (
                        <a key={h.id} href={`#${h.id}`} className="toc-link">{h.text}</a>
                      ))}
                    </nav>
                  </div>
                </div>
              </aside>
            )}
          </div>
        </div>
        <GuestSellModal />
      </div>
    </>
  );
}
