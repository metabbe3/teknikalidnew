import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(process.cwd());
const read = (rel: string) => readFileSync(resolve(ROOT, rel), "utf8");

test("header and footer expose /akademi and /berita in primary SSR nav and label /agent as Bot Telegram", () => {
  const header = read("src/components/layout/header.tsx");
  const footer = read("src/components/layout/footer.tsx");
  assert.match(header, /navLinks\s*=\s*\[[\s\S]*\/akademi[\s\S]*\]/);
  assert.match(header, /navLinks\s*=\s*\[[\s\S]*\/berita[\s\S]*\]/);
  assert.ok(header.includes("Bot Telegram"), "header should label /agent as Bot Telegram");
  assert.ok(!header.includes('"Analisa AI"'), "header should not use unused Analisa AI label");
  assert.ok(footer.includes('"/akademi"'), "footer missing /akademi link");
  assert.ok(footer.includes('"/berita"'), "footer missing /berita link");
  assert.ok(footer.includes('"/broker-saham-terbaik"'), "footer missing /broker-saham-terbaik");
});

test("public pages remove unused Web AI clutter (UhuFab, HeroAiCta, Tanya AI boxes)", () => {
  const pubLayout = read("src/app/(public)/layout.tsx");
  const home = read("src/app/(public)/page.tsx");
  const stockPage = read("src/app/(public)/stocks/[ticker]/page.tsx");
  const hargaPage = read("src/app/(public)/harga/page.tsx");
  const pricingData = read("src/app/(public)/harga/pricing-data.ts");
  assert.ok(!pubLayout.includes("UhuFab"), "PublicLayout should not render UhuFab");
  assert.ok(!home.includes("HeroAiCta"), "homepage should not render HeroAiCta");
  assert.ok(!stockPage.includes("UhuStockTrigger"), "stock detail should not render UhuStockTrigger");
  assert.ok(!stockPage.includes("StockAiPromptChips"), "stock detail should not render StockAiPromptChips");
  assert.ok(!hargaPage.includes("HargaFreeCta"), "harga page should not render HargaFreeCta");
  assert.ok(!pricingData.includes("Tanya AI 150"), "pricing-data should not advertise unused web AI quota");
  assert.ok(!existsSync(resolve(ROOT, "src/components/home/hero-ai-cta.tsx")));
  assert.ok(!existsSync(resolve(ROOT, "src/components/harga/harga-free-cta.tsx")));
  assert.ok(!existsSync(resolve(ROOT, "src/components/ai/ask-ai-fab.tsx")));
  assert.ok(!existsSync(resolve(ROOT, "src/components/uhu/uhu-fab.tsx")));
});

test("homepage surfaces Akademi guides and uses findLatestFeaturedMarketBrief", () => {
  const home = read("src/app/(public)/page.tsx");
  assert.ok(home.includes("findLatestFeaturedMarketBrief"), "homepage still uses stale brief query");
  assert.ok(home.includes("/akademi/${guide.slug}"), "homepage missing Akademi article cards");
});

test("berita/[slug] and akademi/tanya/[slug] do not emit machine-generated system/AI bylines", () => {
  const beritaSlug = read("src/app/(public)/berita/[slug]/page.tsx");
  const faqSlug = read("src/app/(public)/akademi/tanya/[slug]/page.tsx");
  assert.ok(!beritaSlug.includes("Diproduksi oleh sistem TeknikalID"));
  assert.ok(beritaSlug.includes("Tim Editorial TeknikalID"));
  assert.ok(!faqSlug.includes("Dijawab oleh AI"));
  assert.ok(faqSlug.includes("Tim Editorial TeknikalID"));
});

test("thin FAQ (<1500 chars), thin glossary stubs, and /compare are noindexed", () => {
  const faqSlug = read("src/app/(public)/akademi/tanya/[slug]/page.tsx");
  const glosSlug = read("src/app/(public)/akademi/glosarium/[term]/page.tsx");
  const comparePage = read("src/app/(public)/compare/page.tsx");
  assert.ok(faqSlug.includes("answerLen < 1500"));
  assert.ok(faqSlug.includes("index: false"));
  assert.ok(glosSlug.includes("passesDepthGate(entry)"));
  assert.ok(glosSlug.includes("index: false"));
  assert.ok(comparePage.includes("index: false"));
});

test("privacy and terms are localized in Indonesian and disclose AdSense cookies", () => {
  const privacy = read("src/app/(public)/privacy/page.tsx");
  const terms = read("src/app/(public)/terms/page.tsx");
  const kontak = read("src/app/(public)/kontak/page.tsx");
  assert.ok(privacy.includes("Kebijakan Privasi"));
  assert.ok(privacy.includes("Google AdSense"));
  assert.ok(privacy.includes("adssettings.google.com"));
  assert.ok(!privacy.includes("No cookies"));
  assert.ok(terms.includes("Ketentuan Layanan"));
  assert.ok(kontak.includes("mailto:support@teknikal.id"));
});

test("AdSense script is scoped to editorial/landing routes, not global RootLayout", () => {
  const rootLayout = read("src/app/layout.tsx");
  const akademiSlug = read("src/app/(public)/akademi/[slug]/page.tsx");
  assert.ok(!rootLayout.includes("adsbygoogle.js"), "RootLayout should not load adsbygoogle.js globally");
  assert.ok(rootLayout.includes("google-adsense-account"), "RootLayout should keep google-adsense-account meta");
  assert.ok(akademiSlug.includes("<AdSlot"), "akademi/[slug] missing AdSlot");
});

test("proxy CSP includes AdSense traffic-quality and CMP domains", () => {
  const proxy = read("src/proxy.ts");
  assert.ok(proxy.includes("https://*.adtrafficquality.google"));
  assert.ok(proxy.includes("https://fundingchoicesmessages.google.com"));
});

test("sitemap excludes robots-disallowed /paper-trading, filters stockPages, and cron skips dead gen_snapshots", () => {
  const sitemap = read("src/app/sitemap.ts");
  const genCron = read("src/app/api/cron/generate-articles/route.ts");
  assert.ok(!sitemap.includes('`${baseUrl}/paper-trading`'));
  assert.ok(sitemap.includes("IDX_STOCKS.filter((stock) => sitemapTickers.has(stock.ticker))"));
  assert.ok(genCron.includes("gen_snapshots: disabled"));
});

test("broker-saham-terbaik embeds interactive BrokerFeeCalculator", () => {
  const brokerPage = read("src/app/(public)/broker-saham-terbaik/page.tsx");
  assert.ok(brokerPage.includes("BrokerFeeCalculator"));
});
