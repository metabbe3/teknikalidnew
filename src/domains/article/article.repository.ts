import { prisma } from "@/lib/prisma";
import { ArticleStatus, ArticleType, Prisma } from "@/generated/prisma/client";
import { passesTitleGuard } from "./title-guard";
import { pingIndexNow } from "@/lib/indexnow";

/**
 * URL publik sebuah artikel per articleType (konvensi routing existing):
 * EDUCATIONAL -> /akademi/<slug>; lainnya (NEWS/STOCK_ANALYSIS/DAILY_SNAPSHOT)
 * -> /berita/<slug>. Dipakai IndexNow ping pasca-publish (PRD idea-2026-11-07-2).
 */
function publicUrlFor(articleType: ArticleType | undefined, slug: string): string {
  return articleType === ArticleType.EDUCATIONAL ? `/akademi/${slug}` : `/berita/${slug}`;
}

export const articleRepository = {
  /**
   * The daily market-brief series: listed NEWS articles with no single ticker
   * (tickerTag null = market-wide brief, not a per-stock piece). Featured on
   * /berita; stock pages link the latest brief mentioning their ticker.
   */
  findLatestDailyBrief(includeContent = false) {
    return prisma.article.findFirst({
      where: {
        status: ArticleStatus.PUBLISHED,
        isListed: true,
        articleType: ArticleType.NEWS,
        tickerTag: null,
      },
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        publishedAt: true,
        ...(includeContent ? { content: true } : {}),
      },
    });
  },

  /**
   * Display-surface market brief for / and /berita: includes the newest
   * market-wide brief, daily analyst recap (analis-pagi / analis-sore), or
   * foreign-flow brief so the homepage/berita hero stays current even when
   * brief-pasar-idx-* has not published separately.
   */
  findLatestFeaturedMarketBrief(includeContent = false) {
    return prisma.article.findFirst({
      where: {
        status: ArticleStatus.PUBLISHED,
        isListed: true,
        OR: [
          { articleType: ArticleType.NEWS, tickerTag: null },
          { slug: { startsWith: "analis-pagi-" } },
          { slug: { startsWith: "analis-sore-" } },
          { slug: { startsWith: "aliran-dana-asing-" } },
        ],
      },
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        publishedAt: true,
        ...(includeContent ? { content: true } : {}),
      },
    });
  },

  /**
 * prd-2026-11-19-01: seri artikel harian "Aliran Dana Asing Hari Ini"
 * (DAILY_SNAPSHOT market-wide, slug aliran-dana-asing-YYYY-MM-DD).
 * Dedupe per sesi data — bukan hari kalender — pasca preseden brief WIB-day
 * (qa-2026-10-14-01): generator 17:2x pasca-sync dan fallback pagi hari
 * berikutnya TIDAK boleh double-publish utk data sesi yang sama.
 */
findLatestForeignFlowArticle() {
  return prisma.article.findFirst({
    where: {
      status: ArticleStatus.PUBLISHED,
      isListed: true,
      articleType: ArticleType.DAILY_SNAPSHOT,
      tickerTag: null,
      slug: { startsWith: "aliran-dana-asing-" },
    },
    orderBy: { publishedAt: "desc" },
    select: { id: true, slug: true, title: true, excerpt: true, publishedAt: true, generationMeta: true },
  });
},

/**
 * prd-2026-11-19-01 AC2: artikel terkait utk section pivot /aliran-dana-asing.
 * DAILY_SNAPSHOT seri asing + NEWS analis yang menyentuh tema asing.
 * Fallback pernah-dirender: slug startsWith utk snapshot (slug konten stabil),
 * title/content ILIKE utk NEWS (jembatan kontekstual, bukan ticker match).
 */
findRelatedForeignArticles(limit = 3) {
  return prisma.article.findMany({
    where: {
      status: ArticleStatus.PUBLISHED,
      isListed: true,
      OR: [
        {
          articleType: ArticleType.DAILY_SNAPSHOT,
          tickerTag: null,
          slug: { startsWith: "aliran-dana-asing-" },
        },
        {
          articleType: ArticleType.NEWS,
          tickerTag: null,
          OR: [
            { title: { contains: "asing" } },
            { content: { contains: "/aliran-dana-asing" } },
          ],
        },
      ],
    },
    orderBy: { publishedAt: "desc" },
    take: limit,
    select: { id: true, slug: true, title: true, excerpt: true, publishedAt: true, articleType: true },
  });
},

/** Latest brief (≤3 days old) whose body mentions the ticker — powers the stock-page brief card. */
  findLatestBriefMentioning(ticker: string) {
    const stripped = ticker.replace(/\.JK$/i, "");
    return prisma.article.findFirst({
      where: {
        status: ArticleStatus.PUBLISHED,
        isListed: true,
        articleType: ArticleType.NEWS,
        tickerTag: null,
        content: { contains: stripped },
        publishedAt: { gte: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
      },
      orderBy: { publishedAt: "desc" },
      select: { slug: true, title: true, excerpt: true, publishedAt: true },
    });
  },

  findPublished(tags?: string[], articleType?: ArticleType) {
    return prisma.article.findMany({
      where: {
        status: ArticleStatus.PUBLISHED,
        isListed: true,
        ...(articleType ? { articleType } : {}),
        ...(tags?.length ? { tags: { hasSome: tags } } : {}),
      },
      orderBy: { publishedAt: "desc" },

    });
  },

  findPublishedPaginated(opts: { cursor?: string; limit: number; tag?: string; articleType?: string }) {
    const where = {
      status: ArticleStatus.PUBLISHED as typeof ArticleStatus.PUBLISHED,
      isListed: true,
      articleType: opts.articleType
        ? (opts.articleType as ArticleType)
        : { in: ["STOCK_ANALYSIS", "NEWS", "GENERAL"] as ArticleType[] },
      ...(opts.tag ? { tags: { has: opts.tag } } : {}),
      ...(opts.cursor ? { id: { lt: opts.cursor } } : {}),
    };
    return prisma.article.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: opts.limit + 1,
      include: {
        author: { select: { name: true, username: true } },
      },
    });
  },

  findPublishedTags() {
    return prisma.article
      .findMany({
        where: {
          status: ArticleStatus.PUBLISHED,
          isListed: true,
          articleType: { in: ["STOCK_ANALYSIS", "NEWS", "GENERAL"] },
        },
        select: { tags: true },
      })
      .then((rows) => [...new Set(rows.flatMap((r) => r.tags))].sort());
  },

  findBySlug(slug: string) {
    return prisma.article.findUnique({
      where: { slug },
      include: {
        author: { select: { id: true, username: true, name: true, image: true } },
      },
    });
  },

  findPrevNext(articleId: string, publishedAt: Date, articleType?: ArticleType) {
    const typeFilter = articleType ? { articleType } : {};
    return Promise.all([
      prisma.article.findFirst({
        where: { status: ArticleStatus.PUBLISHED, ...typeFilter, publishedAt: { lt: publishedAt } },
        orderBy: { publishedAt: "desc" },
        select: { slug: true, title: true },
      }),
      prisma.article.findFirst({
        where: { status: ArticleStatus.PUBLISHED, ...typeFilter, publishedAt: { gt: publishedAt } },
        orderBy: { publishedAt: "asc" },
        select: { slug: true, title: true },
      }),
    ]);
  },

  /**
   * PUBLISHED slugs per article-type prefix (EDUCATIONAL → /akademi,
   * NEWS → /berita) — dipakai FactCheckGate Gate-0 internal-link check.
   * fix-2026-10-26-11: pindah dari prisma-langsung di article-fact-check.ts
   * (SATU PINTU repository).
   */
  async findPublishedTypeSlugs(): Promise<{ eduSlugs: Set<string>; newsSlugs: Set<string> }> {
    const rows = await prisma.article.findMany({
      where: {
        status: ArticleStatus.PUBLISHED,
        articleType: { in: [ArticleType.EDUCATIONAL, ArticleType.NEWS] },
      },
      select: { slug: true, articleType: true },
    });
    const eduSlugs = new Set<string>();
    const newsSlugs = new Set<string>();
    for (const r of rows) {
      if (r.articleType === ArticleType.EDUCATIONAL) eduSlugs.add(r.slug);
      else newsSlugs.add(r.slug);
    }
    return { eduSlugs, newsSlugs };
  },

  findAllForAdmin(opts?: { status?: ArticleStatus; type?: ArticleType }) {
    return prisma.article.findMany({
      where: {
        ...(opts?.status ? { status: opts.status } : {}),
        ...(opts?.type ? { articleType: opts.type } : {}),
      },
      orderBy: { createdAt: "desc" },
      // Cap: table was ~1384 rows growing 108/wk — newest 500 (~5 weeks) is the
      // admin working set; older articles stay reachable via preview URLs.
      take: 500,
      // product-audit-2026-10-29 QW4: exclude content dari LIST (payload list jadi ringan);
      // ArticleEditModal fetch content on-demand via GET /api/admin/articles/[id].
      select: {
        id: true, slug: true, title: true, excerpt: true, tags: true, tickerTag: true,
        isListed: true, status: true, articleType: true, createdAt: true, publishedAt: true,
        author: { select: { id: true, username: true, name: true, image: true } },
      },
    });
  },

  findById(id: string) {
    return prisma.article.findUnique({ where: { id } });
  },

  async create(data: {
    slug: string;
    title: string;
    excerpt: string;
    content: string;
    authorId: string;
    tags: string[];
    status: ArticleStatus;
    articleType: ArticleType;
    aiProvider?: string;
    tickerTag?: string;
    generationMeta?: Prisma.InputJsonValue;
    isListed?: boolean;
  }) {
    const article = await prisma.article.create({ data });
    // IndexNow (PRD idea-2026-11-07-2): submit URL baru ke Bing/Yahoo segera
    // setelah publish. Fire-and-forget: kegagalan ping tidak pernah menggagalkan
    // publish (helper resolve-selalu, void di sini = tidak di-await).
    if (data.status === ArticleStatus.PUBLISHED) {
      void pingIndexNow([publicUrlFor(data.articleType, data.slug)]);
    }
    return article;
  },

  async update(id: string, data: Prisma.ArticleUpdateInput) {
    // Defense-in-depth: reject title updates that fail the title guard.
    // Prevents any future code path (agents, admin tools, etc.) from accidentally
    // overwriting a good title with AI-leaked preamble. Callers who legitimately
    // need to bypass this can use `prisma.article.update` directly.
    if (typeof data.title === "string" && !passesTitleGuard(data.title)) {
      throw new Error(
        `ArticleRepository.update: rejected invalid title "${data.title.slice(0, 80)}..." (failed passesTitleGuard)`,
      );
    }
    // IndexNow (PRD idea-2026-11-07-2): baca status lama SEBELUM update agar
    // ping hanya terjadi pada transisi -> PUBLISHED (artikel baru dari DRAFT),
    // bukan re-publish evergreen harian (~40 URL/day, sudah terindeks).
    // 1 query kecil di jalur publish low-frequency — bukan request hot-path.
    const willPublish = data.status === ArticleStatus.PUBLISHED;
    let prevStatus: ArticleStatus | null = null;
    if (willPublish) {
      const prev = await prisma.article.findUnique({ where: { id }, select: { status: true } });
      prevStatus = prev?.status ?? null;
    }
    const updated = await prisma.article.update({ where: { id }, data });
    if (willPublish && prevStatus !== ArticleStatus.PUBLISHED) {
      void pingIndexNow([publicUrlFor(updated.articleType, updated.slug)]);
    }
    return updated;
  },

  delete(id: string) {
    return prisma.article.delete({ where: { id } });
  },

  async getStats() {
    const [total, published, drafts, stockAnalysis, educational, news, general] = await Promise.all([
      prisma.article.count(),
      prisma.article.count({ where: { status: ArticleStatus.PUBLISHED } }),
      prisma.article.count({ where: { status: ArticleStatus.DRAFT } }),
      prisma.article.count({ where: { articleType: ArticleType.STOCK_ANALYSIS } }),
      prisma.article.count({ where: { articleType: ArticleType.EDUCATIONAL } }),
      prisma.article.count({ where: { articleType: ArticleType.NEWS } }),
      prisma.article.count({ where: { articleType: ArticleType.GENERAL } }),
    ]);
    return { total, published, drafts, stockAnalysis, educational, news, general };
  },

  findRecentStockAnalysisSlugs() {
    return prisma.article
      .findMany({
        where: { articleType: ArticleType.STOCK_ANALYSIS, tickerTag: { not: null } },
        orderBy: { createdAt: "desc" },
        select: { slug: true, tickerTag: true, createdAt: true },
      })
      .then((rows) => {
        const map = new Map<string, Date>();
        for (const r of rows) {
          if (r.tickerTag && !map.has(r.tickerTag)) {
            map.set(r.tickerTag, r.createdAt);
          }
        }
        return map;
      });
  },

  findExistingEducationalSlugs() {
    return prisma.article
      .findMany({
        where: { articleType: ArticleType.EDUCATIONAL },
        select: { slug: true },
      })
      .then((rows) => new Set(rows.map((r) => r.slug)));
  },

  findAdminUserId() {
    return prisma.user.findFirst({
      where: { role: "ADMIN" },
      select: { id: true },
    });
  },

  incrementVersion(id: string) {
    return prisma.article.update({
      where: { id },
      data: { version: { increment: 1 }, lastGeneratedAt: new Date() },
    });
  },

  // E-E-A-T review queue — PUBLISHED system-produced articles awaiting editor sign-off.
  listPendingReview() {
    return prisma.article.findMany({
      where: { status: ArticleStatus.PUBLISHED, reviewedById: null },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true, slug: true, title: true, excerpt: true,
        articleType: true, tickerTag: true, updatedAt: true,
      },
      take: 100,
    });
  },

  // Append an honest, append-only review event, then connect the editor.
  // reviewedById != null is the single signal the byline reads: "ditinjau oleh [editor]".
  async markReviewed(id: string, editorId: string): Promise<void> {
    const existing = await prisma.article.findUnique({
      where: { id },
      select: { generationMeta: true },
    });
    const meta = (existing?.generationMeta as Record<string, unknown> | null) ?? {};
    const reviewLog = Array.isArray(meta.reviewLog) ? [...(meta.reviewLog as unknown[])] : [];
    reviewLog.push({ at: new Date().toISOString(), by: editorId, action: "approved" });
    await prisma.article.update({
      where: { id },
      data: {
        reviewedBy: { connect: { id: editorId } },
        generationMeta: { ...meta, reviewLog } as Prisma.InputJsonValue,
      },
    });
    // Phase 3: editor approval of a wave landing promotes it into the sitemap.
    await prisma.waveAssignment.updateMany({
      where: { landingArticleId: id },
      data: { status: "PROMOTED", promotedAt: new Date() },
    });
  },

  // Reject: keluarkan dari antrian review -> DRAFT utk diedit ulang.
  // reviewLog tetap append-only; reviewedById dibiarkan null agar bisa di-review ulang.
  async markRejected(id: string, editorId: string, note?: string): Promise<void> {
    const existing = await prisma.article.findUnique({
      where: { id },
      select: { generationMeta: true },
    });
    const meta = (existing?.generationMeta as Record<string, unknown> | null) ?? {};
    const reviewLog = Array.isArray(meta.reviewLog) ? [...(meta.reviewLog as unknown[])] : [];
    reviewLog.push({ at: new Date().toISOString(), by: editorId, action: "rejected", note: note ?? null });
    await prisma.article.update({
      where: { id },
      data: {
        status: ArticleStatus.DRAFT,
        generationMeta: { ...meta, reviewLog } as Prisma.InputJsonValue,
      },
    });
  },

  /** Fetch recent article titles for dedup checking */
  findRecentTitles(limit: number = 30) {
    return prisma.article
      .findMany({
        where: { status: ArticleStatus.PUBLISHED },
        orderBy: { publishedAt: "desc" },
        select: { title: true },
        take: limit,
      })
      .then((rows) => rows.map((r) => r.title));
  },

  /**
   * ops-2026-11-05-01: jumlah artikel movement PUBLISHED hari ini (UTC) —
   * basis kuota pilot cap 4/hari. Konvensi hari sama dengan cek
   * "Already generated today" di movement-analysis.service.
   */
  async countMovementPublishedToday(): Promise<number> {
    return prisma.article.count({
      where: {
        articleType: ArticleType.MOVEMENT_ANALYSIS,
        status: ArticleStatus.PUBLISHED,
        publishedAt: { gte: new Date(new Date().toISOString().slice(0, 10)) },
      },
    });
  },

  async findTickersNeedingGeneration(batchSize: number, allTickers: string[]): Promise<string[]> {
    const existing = await prisma.article.findMany({
      where: { articleType: ArticleType.STOCK_ANALYSIS, tickerTag: { not: null } },
      select: { tickerTag: true, lastGeneratedAt: true },
    });

    const articleMap = new Map<string, Date>();
    for (const a of existing) {
      if (a.tickerTag) {
        const prev = articleMap.get(a.tickerTag);
        if (!prev || a.lastGeneratedAt > prev) {
          articleMap.set(a.tickerTag, a.lastGeneratedAt);
        }
      }
    }

    const neverGenerated = allTickers.filter((t) => !articleMap.has(t));
    const needsUpdate = allTickers
      .filter((t) => articleMap.has(t))
      .sort((a, b) => articleMap.get(a)!.getTime() - articleMap.get(b)!.getTime());

    return [...neverGenerated, ...needsUpdate].slice(0, batchSize);
  },
};
