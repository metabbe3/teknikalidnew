import { test } from "vitest"; // was node:test on main (T-022); T-034 runs the unit suites with vitest
import assert from "node:assert/strict";

// T-022 (2026-12-19): /akademi/tanya/[slug] route was removed (2d1eaac2), but the
// sitemap kept emitting its URLs from the Question table: 16 live URLs -> 404.
// Criterion: a page whose route is gone is never written into the sitemap, even
// when the table still holds rich ANSWERED questions.

function fakePrisma() {
  const rich = "x".repeat(2000); // >= 1500 char: passes the old "rich answer" filter
  return {
    stockPrice: {
      findFirst: async () => ({ date: new Date("2026-12-18") }),
      findMany: async () => [],
    },
    $queryRaw: async () => [],
    stockIndicator: { groupBy: async () => [] },
    stock: { findMany: async () => [] },
    waveAssignment: { findMany: async () => [] },
    article: { findMany: async () => [] },
    question: {
      findMany: async () => [
        { slug: "apa-itu-emiten", updatedAt: new Date(), shortAnswer: rich, longAnswer: null },
        { slug: "apa-itu-backdoor-listing", updatedAt: new Date(), shortAnswer: null, longAnswer: rich },
      ],
    },
  };
}

test("sitemap never lists /akademi/tanya/ pages (route removed)", async () => {
  (globalThis as unknown as { prisma: unknown }).prisma = fakePrisma();
  const { stockMarketService } = await import("../src/domains/stock/stock-market.service");
  stockMarketService.getStockList = async () => [];
  const { buildSitemap } = await import("../src/app/sitemap");

  const entries = await buildSitemap();
  const urls = entries.map((e) => e.url);

  const tanya = urls.filter((u) => u.includes("/akademi/tanya/"));
  assert.deepEqual(tanya, [], `gone pages in sitemap: ${tanya.join(", ")}`);
  // the rest of the sitemap is still built
  assert.ok(urls.some((u) => u.endsWith("/akademi/glosarium")), "glossary index missing");
  assert.ok(urls.some((u) => u.endsWith("/stocks")), "/stocks missing");
});
