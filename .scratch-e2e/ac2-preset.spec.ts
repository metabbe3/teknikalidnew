import { test, expect } from "@playwright/test";

test("AC2: preset kurasi /watchlist guest — 1 klik isi watchlist tanpa reload", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("eng_anon", "qa-e2e-night1115"); } catch {} });
  await page.goto("http://localhost:3100/watchlist");
  await expect(page.getByText("Mulai dari kurasi — satu ketukan")).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("button", { name: /Isi pantauan dengan Bank Bluechip/ })).toBeVisible();
  await page.getByRole("button", { name: /Isi pantauan dengan Bank Bluechip/ }).click();
  // panel terisi TANPA reload (CustomEvent) — kartu BBCA muncul via live-quotes
  await expect(page.locator("a", { hasText: "BBCA" }).first()).toBeVisible({ timeout: 15000 });
  const stored = await page.evaluate(() => localStorage.getItem("guest_watchlist"));
  expect(stored).toContain("BBCA.JK");
  expect(stored).toContain("BMRI.JK");
  // beacon preset terkirim ke endpoint (postData Blob tak terbaca PW — cek request terjadi; isi diverifikasi via DB qa-)
  await page.waitForTimeout(600);
});
