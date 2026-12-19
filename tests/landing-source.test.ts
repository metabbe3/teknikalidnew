import { test } from "vitest"; // was node:test on main; T-034 runs the unit suites with vitest
import assert from "node:assert/strict";
import { classifyLandingSource } from "../src/lib/landing-source";

// ── classifyLandingSource: grup referrer kanonik (prd-2026-11-21-01 AC1) ──

test("referrer kosong/null/whitespace = direct", () => {
  assert.deepEqual(classifyLandingSource(null), { refGroup: "direct", refHost: null });
  assert.deepEqual(classifyLandingSource(undefined), { refGroup: "direct", refHost: null });
  assert.deepEqual(classifyLandingSource(""), { refGroup: "direct", refHost: null });
  assert.deepEqual(classifyLandingSource("   "), { refGroup: "direct", refHost: null });
});

test("threads/facebook/instagram/tiktok/x = social", () => {
  for (const r of [
    "https://l.threads.com/abc",
    "https://www.threads.net/x",
    "https://threads.net/@user/post/1",
    "https://m.facebook.com/story.php",
    "https://www.instagram.com/",
    "https://www.tiktok.com/@teknikal",
    "https://x.com/teknikalid/status/1",
    "https://t.co/abc",
    "https://t.me/teknikalid",
  ]) {
    const info = classifyLandingSource(r);
    assert.equal(info.refGroup, "social", `harus social: ${r}`);
    assert.ok(info.refHost, `refHost wajib terisi: ${r}`);
  }
});

test("google/bing/duckduckgo/yahoo = organic", () => {
  for (const r of [
    "https://www.google.com/search?q=saham",
    "https://www.google.co.id/search?q=ihsg",
    "https://news.google.com/articles/abc",
    "https://www.bing.com/search?q=saham",
    "https://duckduckgo.com/",
    "https://search.yahoo.com/search?p=ihsg",
  ]) ref: {
    const info = classifyLandingSource(r);
    assert.equal(info.refGroup, "organic", `harus organic: ${r}`);
    assert.ok(info.refHost, `refHost wajib terisi: ${r}`);
  }
});

test("referrer teknikal.id sendiri (nav internal) = direct, refHost null", () => {
  assert.deepEqual(classifyLandingSource("https://teknikal.id/stocks"), { refGroup: "direct", refHost: null });
  assert.deepEqual(classifyLandingSource("https://www.teknikal.id/"), { refGroup: "direct", refHost: null });
});

test("host tak dikenal (referral) = direct tapi refHost tercatat", () => {
  const info = classifyLandingSource("https://kaskus.co.id/thread/1");
  assert.equal(info.refGroup, "direct");
  assert.equal(info.refHost, "kaskus.co.id");
});

test("referrer non-URL string = direct", () => {
  assert.deepEqual(classifyLandingSource("bukan-url"), { refGroup: "direct", refHost: null });
});

test("host lowercase + strip www", () => {
  const info = classifyLandingSource("https://WWW.Instagram.COM/p/1");
  assert.equal(info.refGroup, "social");
  assert.equal(info.refHost, "instagram.com");
});
