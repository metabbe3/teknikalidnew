/**
 * verify screenshot <page>: one full-page PNG of the local build, printed with its
 * sha256. Same viewport, locale, time zone and fixed clock as the flows; the
 * browser cannot leave the machine either. Every mask is named with its reason.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { chromium, type Browser, type Page as PlaywrightPage } from "playwright";
import { BROWSER, SCREENS_DIR } from "./config";
import { FIXED_NOW_ISO } from "./dataset";
import type { AppServer } from "./server";

export type ScreenPage = "home" | "stocks";

export const SCREEN_PAGES: Record<ScreenPage, string> = { home: "/", stocks: "/stocks" };

/** Elements that cannot be pixel-stable and why. Empty until a difference is proven. */
export const MASKS: Record<ScreenPage, ReadonlyArray<{ selector: string; reason: string }>> = { home: [], stocks: [] };

const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

export interface Shot {
  path: string;
  sha256: string;
  masks: string[];
}

async function settle(page: PlaywrightPage): Promise<void> {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 40));
    }
    window.scrollTo(0, 0);
    await document.fonts.ready;
  });
  await page.waitForLoadState("networkidle");
}

async function shoot(browser: Browser, server: AppServer, page: ScreenPage, file: string): Promise<Shot> {
  const ctx = await browser.newContext({
    viewport: { width: BROWSER.width, height: BROWSER.height },
    deviceScaleFactor: 1,
    locale: BROWSER.locale,
    timezoneId: BROWSER.timezoneId,
    reducedMotion: "reduce",
  });
  try {
    await ctx.route("**/*", (route) => (LOOPBACK.has(new URL(route.request().url()).hostname) ? route.continue() : route.abort()));
    const tab = await ctx.newPage();
    await tab.clock.setFixedTime(new Date(FIXED_NOW_ISO));
    await tab.goto(server.url + SCREEN_PAGES[page], { waitUntil: "load", timeout: 300_000 });
    await settle(tab);
    const masks = MASKS[page];
    const png = await tab.screenshot({ fullPage: true, animations: "disabled", timeout: 120_000, mask: masks.map((m) => tab.locator(m.selector)), maskColor: "#ff00ff" });
    writeFileSync(file, png);
    return { path: file, sha256: createHash("sha256").update(png).digest("hex"), masks: masks.map((m) => `${m.selector} — ${m.reason}`) };
  } finally {
    await ctx.close();
  }
}

export interface ShotTwice {
  shots: [Shot, Shot];
  identical: boolean;
}

/** Two independent captures (fresh context and page load each) of the same page, one browser. */
export async function screenshotTwice(server: AppServer, page: ScreenPage): Promise<ShotTwice> {
  mkdirSync(SCREENS_DIR, { recursive: true });
  const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    const a = await shoot(browser, server, page, path.join(SCREENS_DIR, `${page}-1.png`));
    const b = await shoot(browser, server, page, path.join(SCREENS_DIR, `${page}-2.png`));
    return { shots: [a, b], identical: a.sha256 === b.sha256 };
  } finally {
    await browser.close();
  }
}
