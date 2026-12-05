import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(process.cwd());
const read = (rel: string) => readFileSync(resolve(ROOT, rel), "utf8");

test("header and footer expose /akademi and /berita in primary SSR nav", () => {
  const header = read("src/components/layout/header.tsx");
  const footer = read("src/components/layout/footer.tsx");
  assert.match(header, /navLinks\s*=\s*\[[\s\S]*\/akademi[\s\S]*\]/);
  assert.match(header, /navLinks\s*=\s*\[[\s\S]*\/berita[\s\S]*\]/);
  assert.ok(footer.includes('"/akademi"'), "footer missing /akademi link");
  assert.ok(footer.includes('"/berita"'), "footer missing /berita link");
  assert.ok(footer.includes('"/broker-saham-terbaik"'), "footer missing /broker-saham-terbaik");
});

test("homepage surfaces Akademi guides and uses findLatestFeaturedMarketBrief", () => {
  const home = read("src/app/(public)/page.tsx");
  assert.ok(home.includes("findLatestFeaturedMarketBrief"), "homepage still uses stale brief query");
  assert.ok(home.includes("/akademi/${guide.slug}"), "homepage missing Akademi article cards");
});

test("berita/[slug] does not emit machine-generated system byline", () => {
  const beritaSlug = read("src/app/(public)/berita/[slug]/page.tsx");
  assert.ok(
    !beritaSlug.includes("Diproduksi oleh sistem TeknikalID"),
    "machine-generated YMYL byline still present",
  );
  assert.ok(beritaSlug.includes("Tim Editorial TeknikalID"));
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

test("sitemap excludes robots-disallowed /paper-trading and filters stockPages", () => {
  const sitemap = read("src/app/sitemap.ts");
  assert.ok(!sitemap.includes('`${baseUrl}/paper-trading`'));
  assert.ok(sitemap.includes("IDX_STOCKS.filter((stock) => sitemapTickers.has(stock.ticker))"));
});
