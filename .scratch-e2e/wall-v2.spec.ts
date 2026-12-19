import { test, expect } from "@playwright/test";

// prd-2026-11-16-01 FASE-A staging sweep (wall-v2)
// (a) guest fresh: TIDAK melihat wall; (b) guest over-limit: wall baru + 2 tombol setara;
// (d) SSR penuh: data-premium tetap di HTML (SEO aman, pola W1b).

test("(a) guest fresh — wall TIDAK tampil di ticker pertama", async ({ page }) => {
  await page.goto("http://127.0.0.1:3100/stocks/BBCA.JK");
  await page.waitForTimeout(2500); // tunggu hidrasi + session resolve
  await expect(page.locator('[data-testid="guest-overlimit-banner"]')).toHaveCount(0);
});

test("(b) guest over-limit — wall value-first + dual-CTA setara", async ({ page }) => {
  await page.addInitScript(() => {
    try {
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      localStorage.setItem("tk_guest_stocks_v1", JSON.stringify({ date: today, tickers: ["BBCA", "BBRI", "BMRI"] }));
      localStorage.setItem("eng_anon", "qa-e2e-night1117");
    } catch {}
  });
  await page.goto("http://127.0.0.1:3100/stocks/ASII.JK");
  const banner = page.locator('[data-testid="guest-overlimit-banner"]');
  await expect(banner).toBeVisible({ timeout: 20000 });
  // value-first copy + tanpa framing hukuman
  await expect(banner).toContainText("3 dari 3 saham gratis");
  await expect(banner).not.toContainText("telah digunakan");
  // preview ticker tergate
  await expect(banner).toContainText("ASII");
  // dual-CTA setara
  // scope ke banner: label reg_free_banner juga dipakai link kecil gate (strict-mode)
  const reg = banner.locator('[data-engagement="reg_free_banner"]');
  const bot = banner.locator('[data-engagement="agent_deeplink_banner"]');
  await expect(reg).toBeVisible();
  await expect(bot).toBeVisible();
  await expect(bot).toHaveAttribute("href", /start=src_gate_ASII/);
  // kelas tombol setara (bukan baris kecil)
  const botClass = await bot.getAttribute("class");
  if (!botClass || !botClass.includes("py-2") || !botClass.includes("font-semibold")) {
    throw new Error("CTA bot bukan tombol setara: " + botClass);
  }
  // tanpa emoji di wall
  const txt = (await banner.innerText()) + (await bot.getAttribute("href")!);
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(txt)) throw new Error("emoji bocor di wall");
});
