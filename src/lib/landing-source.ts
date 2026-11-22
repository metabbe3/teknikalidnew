/**
 * landing-source — grouping referrer utk event `landing_source` (prd-2026-11-21-01 AC1).
 *
 * DENOMINATOR FLOOD: 149 anonId baru 7d (98,7% one-visit) mengencerkan
 * returning-ratio; event ini memberi label referrer-grup PER-DEVICE pertama
 * kali beacon engagement terkirim, sehingga cohort baru bisa dianalisa
 * per-source tanpa menyentuh PageView/User (0 migrasi, freeze-safe).
 *
 * Murni (no React/no DOM) supaya bisa diuji node:test.
 */

/** Grup kanonik — dipakai sebagai label event (cap 64 ok). */
export type LandingRefGroup =
  | "social"
  | "organic"
  | "direct";

/** Hasil klasifikasi utk satu beacon pertama. */
export interface LandingSourceInfo {
  refGroup: LandingRefGroup;
  /** Host referrer (lowercase, tanpa www) — utk label `landing_source_host`; null = direct. */
  refHost: string | null;
}

const SOCIAL_HOSTS = new Set([
  "threads.net",
  "l.threads.com",
  "instagram.com",
  "www.instagram.com",
  "l.instagram.com",
  "facebook.com",
  "m.facebook.com",
  "l.facebook.com",
  "lm.facebook.com",
  "twitter.com",
  "x.com",
  "t.co",
  "tiktok.com",
  "www.tiktok.com",
  "linkedin.com",
  "www.linkedin.com",
  "lnkd.in",
  "reddit.com",
  "www.reddit.com",
  "t.me",
  "telegram.me",
]);

const ORGANIC_HOSTS = new Set([
  "google.com",
  "www.google.com",
  "google.co.id",
  "www.google.co.id",
  "bing.com",
  "www.bing.com",
  "duckduckgo.com",
  "duckduckgo.com",
  "search.yahoo.com",
  "yandex.com",
  "yandex.ru",
]);

const SELF_HOSTS = new Set(["teknikal.id", "www.teknikal.id"]);

/**
 * Klasifikasi referrer beacon pertama. Referrer teknikal.id sendiri
 * (nav internal) = direct — first landing device, bukan acquisition baru.
 */
export function classifyLandingSource(referrer: string | null | undefined): LandingSourceInfo {
  const raw = (referrer ?? "").trim();
  if (!raw) return { refGroup: "direct", refHost: null };
  try {
    const u = new URL(raw);
    let host = u.hostname.toLowerCase();
    if (host.startsWith("www.")) host = host.slice(4);
    if (SELF_HOSTS.has(host)) return { refGroup: "direct", refHost: null };
    if (SOCIAL_HOSTS.has(host)) return { refGroup: "social", refHost: host };
    if (ORGANIC_HOSTS.has(host)) return { refGroup: "organic", refHost: host };
    // Yahoo regional (id.search.yahoo.com dsb.) tanpa daftar eksplisit
    if (/(^|\.)search\.yahoo\.[a-z.]+$/.test(host)) return { refGroup: "organic", refHost: host };
    // Threads lintas TLD (share-link l.threads.com vs app threads.net)
    if (/(^|\.)threads\.(net|com)$/.test(host)) return { refGroup: "social", refHost: host };
    // Google subdomain pencarian (news.google.com, images.google.com)
    if (/(^|\.)google\.[a-z.]+$/.test(host)) return { refGroup: "organic", refHost: host };
    // Bing subdomain (cn.bing.com)
    if (/(^|\.)bing\.com$/.test(host)) return { refGroup: "organic", refHost: host };
    return { refGroup: "direct", refHost: host };
  } catch {
    // Referrer non-URL (document.referrer kosong/aneh) = direct
    return { refGroup: "direct", refHost: null };
  }
}
