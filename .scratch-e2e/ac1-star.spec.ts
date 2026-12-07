import { test, expect } from "@playwright/test";

test("AC1: bintang top-30 /stocks — klik isi panel + klik ke-2 hapus", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("eng_anon", "qa-e2e-night1115"); } catch {} });
  await page.goto("http://localhost:3100/stocks");
  // panel guest muncul setelah klik (noise-zero by design)
  const star = page.locator('table button[aria-label^="Pantau"]').first();
  await star.waitFor({ state: "visible", timeout: 15000 });
  await star.click();
  await expect(page.locator('[data-engagement="guest_watchlist_panel"]')).toBeVisible({ timeout: 10000 });
  // klik ke-2 = hapus
  const unstar = page.locator('table button[aria-label^="Hapus"]').first();
  await unstar.click();
  await page.waitForTimeout(400);
});
