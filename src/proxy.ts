import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { timingSafeEqual } from "crypto";
import { auth } from "@/lib/auth";
import { ALL_TICKERS } from "@/lib/constants";
import { isBlocked, block as blockIp } from "@/lib/ip-blocklist";
import { recordApiRequest } from "@/lib/api-traffic-log";
import { recordApiLatency } from "@/lib/api-latency-log";
import { accessLimitedResponse, shouldEscalateCgnat } from "@/lib/access-limit";

// ads-2026-11-26-01: domain Google AdSense dibuka di CSP (auto-ads + display).
// Google menyarankan script + connect + frame; adsbygoogle juga lazy-load
// worker/iframe dari domain *.googlesyndication.com dan googleads.g.doubleclick.net.
const ADSENSE_DIRECTIVES = [
  "https://pagead2.googlesyndication.com",
  "https://*.googlesyndication.com",
  "https://googleads.g.doubleclick.net",
  "https://*.doubleclick.net",
  "https://tpc.googlesyndication.com",
  "https://*.adtrafficquality.google",
  "https://fundingchoicesmessages.google.com",
  "https://www.google.com",
];

const cspScriptSrc = process.env.NODE_ENV === "production"
  ? `script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com ${ADSENSE_DIRECTIVES.join(" ")}`
  : `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com ${ADSENSE_DIRECTIVES.join(" ")}`;

const securityHeaders = {
  "Content-Security-Policy": [
    "default-src 'self'",
    cspScriptSrc,
    "style-src 'self' 'unsafe-inline'",
    // lh3.googleusercontent.com = Google account avatars (NextAuth profile images).
    // + Google AdSense creatives (img-src ads-2026-11-26-01).
    "img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.googlesyndication.com https://*.doubleclick.net https://*.adtrafficquality.google https://www.google.com",
    "font-src 'self'",
    "connect-src 'self' ws: wss: https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://*.adtrafficquality.google https://fundingchoicesmessages.google.com https://www.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // frame-src: iframe Google AdSense (ads-2026-11-26-01). X-Frame-Options DENY
    // hanya mengatur HALAMAN kita di-embed orang; tidak memblokir kita menampilkan
    // iframe pihak ketiga.
    "frame-src https://tpc.googlesyndication.com https://googleads.g.doubleclick.net https://*.doubleclick.net https://*.adtrafficquality.google https://fundingchoicesmessages.google.com https://www.google.com",
    "frame-ancestors 'none'",
  ].join("; "),
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Frame-Options": "DENY",
  // X-Content-Type-Options: nosniff di-set CONDITIONAL di bawah (bukan konstan global):
  // semua respons dapat nosniff KECUALI RSC payload (text/x-component) — nosniff di sana
  // memicu dialog download di Safari iOS (insiden BIKE.JK, 12 Okt).
  "X-XSS-Protection": "1; mode=block",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
} as const;

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 120;
const RATE_WINDOW = 60_000;
const MAX_ENTRIES = 10_000;

const authRateLimitMap = new Map<string, { count: number; resetAt: number }>();
const AUTH_RATE_LIMIT = 10;
const AUTH_RATE_WINDOW = 60_000;

const registerRateLimitMap = new Map<string, { count: number; resetAt: number }>();
const REGISTER_RATE_LIMIT = 5;  // 5 registrations per hour per IP
const REGISTER_RATE_WINDOW = 60 * 60_000;

// Stricter limit on scrape-prone stock data APIs + repeat-offender IP cooldown
// OWNER 16 Okt: limits DIHAPUS utk browsing saham ("views kecil, jangan di-limit,
// biar potensi tidak terblok — kalau lagi crash pasti semua orang check banyak saham").
// CGNAT Indonesia = ribuan user share 1 IP; limit 60 req/mnt mem-block manusia asli.
// Yang tersisa hanya blocklist manual (blockedIps oleh admin) — auto-escalation dimatikan.
const stockApiRateLimitMap = new Map<string, { count: number; resetAt: number }>();
const STOCK_API_RATE_LIMIT = 3000; // req/min/IP — dinaikkan 19 Okt (owner kena limit via CGNAT shared; 600 masih kepenuhan ribuan user/IP)
const stockApiViolations = new Map<string, { count: number; resetAt: number }>();
const STOCK_API_VIOLATION_WINDOW = 10 * 60_000;
const STOCK_API_BLOCK_WINDOW = 60 * 60_000;
const blockedIps = new Map<string, number>(); // ip → unblockAt (ms)

// Rate-limit + blocklist for the public /stocks/* HTML pages (the scrape surface).
const stockPageRateLimitMap = new Map<string, { count: number; resetAt: number }>();
const STOCK_PAGE_RATE_LIMIT = 3000; // req/min/IP — dinaikkan 19 Okt (owner-directed; CGNAT shared ribuan user, 600 masih kena)
const stockPageViolations = new Map<string, { count: number; resetAt: number }>();
const STOCK_PAGE_VIOLATION_WINDOW = 10 * 60_000; // track repeat offenders over 10 min
const STOCK_PAGE_BLOCK_WINDOW = 60 * 60_000; // 1h cooldown after 3 violations

// Dev/member scrape whitelist: IPs listed here (anon dev scripts) bypass the /stocks/*
// IP block. Logged-in users bypass it too (see the gate in proxy()). Comma-split env.
const WHITELIST_IPS = new Set(
  (process.env.SCRAPER_WHITELIST_IPS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

// /watchlist dihapus 22 Okt (ux-2026-10-22-01): guest kini render device-watchlist
// (localStorage) di page itu; jalur DB user login tetap auth-gated server-side di page.tsx.
const PROTECTED_PREFIXES = ["/profile"];
const ADMIN_LOGIN_ROUTE = "/admin/login";

// Known tickers for the /berita/saham-<ticker> → /stocks/<TICKER>.JK redirect.
const KNOWN_TICKERS = new Set(ALL_TICKERS);

// Old dashboard routes → new public routes
const DASHBOARD_REDIRECTS: Record<string, string> = {
  "/dashboard/billing": "/billing",
  "/dashboard/bottom-fishing": "/bottom-fishing",
  "/dashboard/market-structure": "/market-structure",
  "/dashboard/settings": "/settings",
  "/dashboard/trading-plan": "/trading-plan",
};

function isTrustedServiceRequest(request: NextRequest): boolean {
  const token = process.env.SERVICE_TOKEN;
  if (!token) return false;
  const incoming =
    request.headers.get("mService-Token") ??
    request.headers.get("mservice-token") ??
    (request.headers.get("authorization")?.startsWith("Bearer ")
      ? request.headers.get("authorization")!.slice(7)
      : null);
  if (!incoming) return false;
  const a = Buffer.from(incoming);
  const b = Buffer.from(token);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function rateLimited(map: Map<string, { count: number; resetAt: number }>, ip: string, limit: number, window: number): boolean {
  const now = Date.now();

  if (map.size > MAX_ENTRIES) {
    for (const [key, val] of map) {
      if (now > val.resetAt) map.delete(key);
    }
  }

  const entry = map.get(ip);

  if (!entry || now > entry.resetAt) {
    map.set(ip, { count: 1, resetAt: now + window });
    return false;
  }

  entry.count++;
  return entry.count > limit;
}

function isAuthRoute(pathname: string): boolean {
  return pathname.startsWith("/api/auth/") && !pathname.includes("session");
}

/**
 * Canonical URL enforcement — ensures all traffic resolves to a single
 * origin (https://teknikal.id) to prevent duplicate-content issues in
 * Google's index. Acts as defense-in-depth alongside Cloudflare redirects.
 *
 * Order: www→apex first, then http→https, so at most one redirect hop.
 */
const CANONICAL_HOST = "teknikal.id";

function buildCanonicalUrl(request: NextRequest): URL | null {
  const { hostname, pathname, search } = request.nextUrl;
  // Use x-forwarded-host (set by Cloudflare) — falls back to request hostname
  const forwardedHost = request.headers.get("x-forwarded-host");
  const effectiveHost = forwardedHost ?? hostname;
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");

  // Skip canonical enforcement for non-production hosts (localhost, Docker container IDs, etc.)
  const isProdHost = effectiveHost === CANONICAL_HOST || effectiveHost === `www.${CANONICAL_HOST}`;
  if (!isProdHost) return null;

  const isWww = effectiveHost.startsWith("www.");
  const isHttp = proto === "http";

  // No redirect needed if already canonical + https
  if (!isWww && !isHttp) return null;

  const targetHost = isWww ? effectiveHost.slice(4) : effectiveHost; // strip "www."
  const url = new URL(`${pathname}${search}`, `https://${targetHost}`);
  return url;
}

export async function proxy(request: NextRequest) {
  // adm-2026-11-09: latency per endpoint — t0 di awal, durasi diukur saat response jadi.
  const __t0 = Date.now();
  // ── Canonical redirect (www→apex, http→https) ──
  const canonicalUrl = buildCanonicalUrl(request);
  if (canonicalUrl) {
    return NextResponse.redirect(canonicalUrl, 308); // permanent
  }

  const response = NextResponse.next();

  for (const [key, value] of Object.entries(securityHeaders)) {
    response.headers.set(key, value);
  }

  // nosniff untuk semua respons KECUALI RSC payload (header RSC: 1) — text/x-component
  // + nosniff memicu dialog download di Safari iOS (insiden BIKE.JK 12 Okt).
  // RSC payload hanya dikonsumsi internal oleh router Next di halaman yang sah
  // (same-origin, JS aktif), jadi nosniff tidak menambah keamanan di sana.
  // HTML utama, JSON API, dan static assets tetap dapat nosniff (parity hivepos.id).
  if (!request.headers.get("rsc")) {
    response.headers.set("X-Content-Type-Options", "nosniff");
  }

  const pathname = request.nextUrl.pathname;

  // CSRF protection: verify Origin/Referer for state-changing requests
  // Allow same-origin requests, reject cross-site POST/PUT/PATCH/DELETE
  const method = request.method.toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && pathname.startsWith("/api/")) {
    const origin = request.headers.get("origin");
    const referer = request.headers.get("referer");
    const host = request.headers.get("host");
    const allowedHosts = [host, "teknikal.id", "www.teknikal.id"];

    const isAllowed = (checkUrl: string | null) => {
      if (!checkUrl) return false;
      try {
        const parsed = new URL(checkUrl);
        return allowedHosts.some(h => h && parsed.host === h);
      } catch {
        return false;
      }
    };

    // Skip CSRF for payment webhooks (verified by signature), auth callbacks,
    // and cron endpoints (verified by Bearer CRON_SECRET, not cookies)
    const isExempt = pathname.startsWith("/api/payment/notification") ||
                     pathname.startsWith("/api/auth/") ||
                     pathname.startsWith("/api/cron/");

    if (!isExempt && !isAllowed(origin) && !isAllowed(referer)) {
      return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
    }
  }

  // SW update-check jangan pernah diblokir HTTP cache (24h browser check + 4h cache = lambat)
  if (pathname === "/sw.js") {
    response.headers.set("Cache-Control", "no-cache, must-revalidate");
  }

  // Cache immutable static assets (fonts, images with hashes)
  if (pathname.match(/\.\w{8,}\.(js|css|woff2?|ttf|ico|png|jpg|svg|webp)$/)) {
    response.headers.set("Cache-Control", "public, max-age=31536000, immutable");
  }

  // CDN cache for public HTML pages (5 min shared, stale-while-revalidate 10 min)
  // Browsers always revalidate (no max-age) but CDNs like Cloudflare cache aggressively
  const isHtmlPage = !pathname.startsWith("/api/") && !pathname.startsWith("/_next/") && !pathname.includes(".");
  const isAdminPage = pathname.startsWith("/admin") || pathname.startsWith("/profile/edit");
  if (isHtmlPage && !isAdminPage) {
    // HTML no-cache: 12 Okt — HTML stale di edge POP (3 deploy beruntun) menunjuk chunk 404
    // → iPhone white screen. CF serve DYNAMIC; HTML gzip ~30KB, biaya kecil.
    response.headers.set("Cache-Control", "no-cache, must-revalidate");
  }

  const ip = request.headers.get("cf-connecting-ip")?.trim()
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? request.headers.get("x-real-ip")
    ?? "unknown";

  if (isAuthRoute(request.nextUrl.pathname)) {
    if (rateLimited(authRateLimitMap, ip, AUTH_RATE_LIMIT, AUTH_RATE_WINDOW)) {
      return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
    }
  }

  // Stricter rate limit for registration endpoint
  if (request.nextUrl.pathname === "/api/auth/register") {
    if (rateLimited(registerRateLimitMap, ip, REGISTER_RATE_LIMIT, REGISTER_RATE_WINDOW)) {
      return NextResponse.json({ error: "Too many registration attempts" }, { status: 429 });
    }
  }

  const isTrustedService = isTrustedServiceRequest(request);

  if (request.nextUrl.pathname.startsWith("/api/") && !request.nextUrl.pathname.includes("/api/auth/session")) {
    if (!isTrustedService && rateLimited(rateLimitMap, ip, RATE_LIMIT, RATE_WINDOW)) {
      recordApiRequest(ip, request.nextUrl.pathname, 429);
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    recordApiRequest(ip, request.nextUrl.pathname, 200);
  }

  // Blocked-IP gate (DB-backed cache) — banned scrapers + escalated HTML violators.
  // Covers the whole data-scrape surface: stock/crypto/screener pages + their APIs.
  const isDataRoute =
    pathname === "/stocks" || pathname.startsWith("/stocks/") ||
    pathname.startsWith("/screener") || pathname.startsWith("/crypto") ||
    pathname.startsWith("/api/stocks") || pathname.startsWith("/api/screener") ||
    pathname.startsWith("/api/crypto");
  if (isDataRoute && !isTrustedService && (await isBlocked(ip))) {
    // Dev/member whitelist: forgive a blocked IP if it's allowlisted (anon dev scripts)
    // or the request is authenticated (devs/members). Authed scrapers are still caught
    // by the pageview route's account-ban; the session revalidates from DB within ~60s.
    if (!WHITELIST_IPS.has(ip ?? "")) {
      const session = await auth();
      // bug-2026-10-12-01: white screen → /akses-dibatasi (authed bypass dipertahankan)
      if (!session?.user) return accessLimitedResponse(request, 403);
    }
  }

  // Stricter limit on scrape-prone stock data endpoints (+ IP cooldown for repeat offenders)
  const isStockApi = pathname.startsWith("/api/stocks/") || pathname.startsWith("/api/screener");
  if (isStockApi && !isTrustedService) {
    const blockedUntil = blockedIps.get(ip);
    if (blockedUntil && blockedUntil > Date.now()) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    if (blockedUntil) blockedIps.delete(ip); // expired block — clean up
    if (rateLimited(stockApiRateLimitMap, ip, STOCK_API_RATE_LIMIT, RATE_WINDOW)) {
      // record violation; escalate to a 1h block on 3 violations within 10 min
      const now = Date.now();
      const v = stockApiViolations.get(ip);
      const entry = !v || now > v.resetAt
        ? { count: 1, resetAt: now + STOCK_API_VIOLATION_WINDOW }
        : { count: v.count + 1, resetAt: v.resetAt };
      stockApiViolations.set(ip, entry);
      // OWNER 16 Okt: auto-block 1 jam DIMATIKAN — manusia CGNAT jangan terkunci
      // (dengan limit 600/mnt, violation hanya scraper agresif; blocklist admin cukup)
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
  }

  // Rate-limit public /stocks/* HTML pages per IP (the scrape surface — previously unlimited).
  if (pathname.startsWith("/stocks/")) {
    if (rateLimited(stockPageRateLimitMap, ip, STOCK_PAGE_RATE_LIMIT, RATE_WINDOW)) {
      const now = Date.now();
      const v = stockPageViolations.get(ip);
      const entry = !v || now > v.resetAt
        ? { count: 1, resetAt: now + STOCK_PAGE_VIOLATION_WINDOW }
        : { count: v.count + 1, resetAt: v.resetAt };
      stockPageViolations.set(ip, entry);
      // OWNER 16 Okt: eskalasi blokir CGNAT 1 jam DIMATIKAN (82% BlockedIp ternyata
      // manusia CGNAT). Soft-limit window 1 menit saja; tanpa block otomatis.
      const retryMs = RATE_WINDOW; // soft-limit: tunggu window 1 menit ini berakhir
      return accessLimitedResponse(request, 429, retryMs);
    }
  }

  // Protected user routes — redirect to login if no session
  if (PROTECTED_PREFIXES.some(p => request.nextUrl.pathname.startsWith(p))) {
    const sessionToken =
      request.cookies.get("authjs.session-token") ??
      request.cookies.get("__Secure-authjs.session-token");
    if (!sessionToken) {
      const signInUrl = new URL("/auth/signin", request.url);
      signInUrl.searchParams.set("callbackUrl", request.nextUrl.pathname);
      return NextResponse.redirect(signInUrl);
    }
  }

  // Admin routes — check NextAuth session + ADMIN role
  const isAdminRoute =
    request.nextUrl.pathname.startsWith("/admin") &&
    request.nextUrl.pathname !== ADMIN_LOGIN_ROUTE;

  const isAdminApi =
    request.nextUrl.pathname.startsWith("/api/admin");

  if (isAdminRoute || isAdminApi) {
    const session = await auth();

    if (!session?.user) {
      if (request.nextUrl.pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }

    // Always verify role from DB (JWT may be stale after role changes)
    if (session.user.role !== "ADMIN") {
      const { prisma } = await import("@/lib/prisma");
      const dbUser = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { role: true },
      });
      if (!dbUser || dbUser.role !== "ADMIN") {
        if (request.nextUrl.pathname.startsWith("/api/")) {
          return NextResponse.json({ error: "Not found" }, { status: 404 });
        }
        const denyUrl = new URL("/admin/login?error=access_denied", request.url);
        return NextResponse.redirect(denyUrl);
      }
    }

    // Enforce session timeout based on rememberMe choice
    // Admin sessions expire after 4 hours regardless of rememberMe
    const su = session.user as { loginAt?: number; rememberMe?: boolean };
    const loginAt = su.loginAt;
    const rememberMe = su.rememberMe;
    if (loginAt) {
      const maxMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 4 * 60 * 60 * 1000;
      if (Date.now() - loginAt > maxMs) {
        if (request.nextUrl.pathname.startsWith("/api/")) {
          return NextResponse.json({ error: "Not found" }, { status: 404 });
        }
        return NextResponse.redirect(new URL("/admin/login", request.url));
      }
    }
  }

  // ── Stock page canonical: force /stocks/{TICKER}.JK (IDX only) ──
  // Crypto now lives under /crypto/*; a crypto ticker landing at /stocks/{X} is caught by
  // findStockByTicker's .JK-strip fallback + redirected to /crypto/{X} at the page level.
  const stockMatch = pathname.match(/^\/stocks\/([A-Z]{2,5})(\.(JK))?$/i);
  if (stockMatch) {
    const ticker = stockMatch[1].toUpperCase();
    const hasSuffix = !!stockMatch[2];
    const isCanonical = hasSuffix && stockMatch[1] === ticker && stockMatch[2] === ".JK";
    if (!isCanonical) {
      const url = request.nextUrl.clone();
      url.pathname = `/stocks/${ticker}.JK`;
      // Strip query on canonical redirect — RSC prefetch tokens (_rsc=…) must not
      // leak into the address bar when a client-side nav hits the 301 (owner 20 Okt).
      // tracking-audit G6: jangan hapus seluruh query — UTM/fbclid harus selamat redirect
      url.searchParams.delete("_rsc");
      return NextResponse.redirect(url, 301);
    }
  }

  // Redirect old /dashboard/* routes → new public routes (308 permanent)
  if (pathname === "/dashboard" || pathname === "/dashboard/") {
    return NextResponse.redirect(new URL("/", request.url), 308);
  }
  const dashTarget = DASHBOARD_REDIRECTS[pathname];
  if (dashTarget) {
    return NextResponse.redirect(new URL(dashTarget, request.url), 308);
  }
  // Catch-all: any other legacy /dashboard/* (e.g. /dashboard/portfolio) → home.
  // Without this, old indexed dashboard URLs that aren't in DASHBOARD_REDIRECTS 404.
  if (pathname.startsWith("/dashboard")) {
    return NextResponse.redirect(new URL("/", request.url), 308);
  }

  // Redirect snapshot article URLs → stock pages (301/308 permanent).
  // The daily snapshot prose now renders ON /stocks/{TICKER}.JK, so the per-ticker
  // signals consolidate on the money page instead of cannibalizing it. All 824
  // stale non-IDX40 snapshot rows were purged (2026-09-12) — their URLs land here too.
  // Old dated form (/berita/saham-bbca-5-september-2026) skips the evergreen hop.
  const datedSnapshotMatch = pathname.match(/^\/berita\/saham-([a-z0-9]+)-\d+-[a-z]+-\d{4}$/);
  const snapshotMatch = datedSnapshotMatch ? null : pathname.match(/^\/berita\/saham-([a-z0-9]+)$/);
  const snapshotTicker = (datedSnapshotMatch ?? snapshotMatch)?.[1];
  if (snapshotTicker) {
    const ticker = `${snapshotTicker.toUpperCase()}.JK`;
    if (KNOWN_TICKERS.has(ticker)) {
      const url = request.nextUrl.clone();
      url.pathname = `/stocks/${ticker}`;
      return NextResponse.redirect(url, datedSnapshotMatch ? 301 : 308);
    }
  }

  // Movement-analysis articles (gen retired 2026-09-10, rows purged) → the live
  // deterministic page serving the same "kenapa naik/turun" intent.
  const movementMatch = pathname.match(/^\/berita\/kenapa-saham-([a-z0-9]+)-(naik|turun)-hari-ini$/);
  if (movementMatch) {
    const url = request.nextUrl.clone();
    url.pathname = `/saham/${movementMatch[1]}/kenapa-naik-hari-ini`;
    return NextResponse.redirect(url, 308);
  }

  // product-audit-2026-10-29 QW2: /saham/:ticker (pola alami dari /saham/:ticker/kenapa-naik-hari-ini)
  // dulu 404 — redirect permanen ke halaman saham kanonik.
  const sahamBareMatch = pathname.match(/^\/saham\/([a-z0-9]+)$/i);
  if (sahamBareMatch) {
    const ticker = `${sahamBareMatch[1].toUpperCase()}.JK`;
    if (KNOWN_TICKERS.has(ticker)) {
      const url = request.nextUrl.clone();
      url.pathname = `/stocks/${ticker}`;
      return NextResponse.redirect(url, 308);
    }
  }

  // seo-dr-3 (deep-research 641c019): /harga-saham-hari-ini (197 kata) kanibal /stocks → 308.
  if (pathname === "/harga-saham-hari-ini") {
    return NextResponse.redirect(new URL("/stocks", request.url), 308);
  }

  // product-audit-2026-10-29 QW2: /landing (11 views 404 minggu ini — sisa eksperimen) → beranda.
  if (pathname === "/landing" || pathname === "/landing-test") {
    return NextResponse.redirect(new URL("/", request.url), 308);
  }

  // Stock-analysis articles (stale ones purged 2026-09-12) → the stock page.
  // Surviving fresh articles render normally; purged slugs land here.
  const analysisMatch = pathname.match(/^\/berita\/analisa-teknikal-([a-z0-9]+)$/i);
  if (analysisMatch) {
    const ticker = `${analysisMatch[1].toUpperCase()}.JK`;
    if (KNOWN_TICKERS.has(ticker)) {
      const url = request.nextUrl.clone();
      url.pathname = `/stocks/${ticker}`;
      return NextResponse.redirect(url, 308);
    }
  }

  // /laporan-pasar week URLs are keyed by Monday — normalize mid-week dates to
  // the Monday slug with a real 308 (the page component can only emit an in-band
  // meta-refresh once streaming has started).
  const weekMatch = pathname.match(/^\/laporan-pasar\/minggu-(\d{4})-(\d{2})-(\d{2})$/);
  if (weekMatch) {
    const d = new Date(`${weekMatch[1]}-${weekMatch[2]}-${weekMatch[3]}T00:00:00Z`);
    if (!Number.isNaN(d.getTime())) {
      const day = d.getUTCDay(); // 0=Sun
      if (day !== 1) {
        const mon = new Date(d);
        mon.setUTCDate(mon.getUTCDate() + (day === 0 ? -6 : 1 - day));
        const url = request.nextUrl.clone();
        url.pathname = `/laporan-pasar/minggu-${mon.toISOString().slice(0, 10)}`;
        return NextResponse.redirect(url, 308);
      }
    }
  }

  // FASE T5: UTM pass-through untuk landing dari bot Telegram (?ref=telegram atau ?utm_source=telegram)
  const refParam = request.nextUrl.searchParams.get("ref")?.toLowerCase();
  const utmSourceParam = request.nextUrl.searchParams.get("utm_source")?.toLowerCase();
  if (refParam === "telegram" || refParam === "tg" || utmSourceParam === "telegram" || utmSourceParam === "tg") {
    const medium = request.nextUrl.searchParams.get("utm_medium") || "bot";
    const campaign = request.nextUrl.searchParams.get("utm_campaign") || (refParam ? "bot_ref" : "bot_link");
    response.cookies.set("utm_source", "telegram", { path: "/", maxAge: 86400, sameSite: "lax" });
    response.cookies.set("utm_medium", medium.slice(0, 32), { path: "/", maxAge: 86400, sameSite: "lax" });
    response.cookies.set("utm_campaign", campaign.slice(0, 64), { path: "/", maxAge: 86400, sameSite: "lax" });
  }

  // adm-2026-11-09: latency per endpoint (non-blocking, never throws)
  try {
    recordApiLatency(request.nextUrl.pathname, response.status, Date.now() - __t0);
  } catch { /* observability best-effort */ }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
