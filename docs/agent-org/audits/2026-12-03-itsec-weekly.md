# ITSEC Audit Mingguan (Deep Pentest Kamis) — 2026-12-03 21:30

Shift: Kamis 21:30 WIB · Auditor: ITSEC RED+BLUE (itsec-deep-thu-2130) · Scope: teknikal.id saja (hivePOS FREEZE 1 Nov). Metode: OWASP ASVS L1-L2 + STRIDE, pasif + aktif-light (ZAP baseline QA, gitleaks full-history, npm audit).
Kontinuitas: vs 30 Nov (Senin). Delta kode sejak 30 Nov = 0 commit baru (HEAD tetap 4109d5c); satu perubahan working-tree `src/components/stock/saham-view.tsx` (mtime 22 Nov, bukan baru).

## 🔴 P0 — ADA (pertama sejak pembentukan korps ITSEC)

**sec-2026-12-03-01 · TikTok session private-key terekspos di repo GitHub PUBLIC.**
- gitleaks full-history (PERTAMA kali dijalankan — gap metodologi: audit2 sebelumnya hanya grep working-tree) menemukan rule `private-key`: `social-auto-poster/sessions/tiktok-session.json` line ~180 (`ec_privateKey`) di commit `e5322610` (14 Okt 2026).
- Blob tetap dapat diunduh ANONIM: `raw.githubusercontent.com/metabbe3/teknikalidnew/e5322610/social-auto-poster/sessions/tiktok-session.json` → HTTP 200. Repo = **public** (GitHub API `private:false`), 66 branch terekspos.
- File sudah dihapus dari working tree + `.gitignore` "sec-purge 15 Okt" — tapi purge git-history tidak pernah dilakukan; commit-hash tetap membuka blob.
- Session kemungkinan MASIH VALID: cron `TT insights collector (Tebar)` enabled & jalan sampai hari ini → kunci EC itu hidup. Dampak = account takeover TikTok teknikal.id.
- Remediasi owner-only: revoke/logout-all TikTok + relogin Tebar → baru purge history (filter-repo/BFG, force-push semua branch).

## RED (per fitur baru [B])
- [B] minggu ini = 2 commit docs audit saja → tidak ada kode baru untuk di-RED-review. Verifikasi ulang pasif: tidak ada secret baru di working tree (gitleaks clean kecuali 4 temuan history di atas; 2 dari 4 = false-positive konstanta cache-key `signal-counts-v1`/nama fungsi di selftest — bukan secret).
- CRON_SECRET hardcoded (sec-2026-12-03-02): `scripts/cron-curl.sh` L8 masih tracked; md5 vs `.env` = BEDA → nilai lama pasca-rotasi; script dead-code (tak direferensikan). Eksploitasi sedang (nilai lama; endpoint proxy `admin/trigger` + `ai/screener` memakai CRON_SECRET env baru).

## BLUE
| # | Temuan | Status |
|---|---|---|
| 1 | **P1 offsite backup hari-38**: rclone gdrive masih `CRITICAL empty token` (3 Des 21:32) — eskalasi minggu-5. Lokal SEHAT: `~/backups/teknikalid/db-20261203.sql.gz` 67MB gzip-OK (cron 01:15 ok). CATATAN: `~/backups/db/` = lokasi lama stale sejak Jun — path sudah pindah, bukan regresi. | 🔴 blocked_owner_action |
| 2 | **40 commit unpushed** (39 → 40; origin stale b0a10ce 21 Nov). GitHub = public + stale → bukan DR. | 🟠 kauptik owner |
| 3 | **npm audit 15 → 26 vuln** (1 critical `cross-spawn` GHSA-ghv9-86vm-4v8m — Windows batch injection, dev-chain; +10 high effect/prisma ReDoS + xlsx). First critical sejak Okt. `npm audit fix` non-breaking tersedia. | 🟠 sec-2026-12-03-03 |
| 4 | **ZAP baseline QA :3100 (utang 27 Nov DIBAYAR)**: FAIL-NEW **0**, PASS 55, WARN 13. "PII Disclosure High" = email corsec korporat publik (mis. corsec@bumiresources.com) — benign flag.unsafe-inline CSP (known trade-off Next), X-Powered-By + COOP/COEP/CORP missing di staging. Prod headers kembali diverifikasi ✓ (HSTS preload, XFO DENY, nosniff, Referrer-Policy, Permissions-Policy). | ✅ ditutup |
| 5 | **Docs internal terekspos anon** di repo public: `docs/agent-org/audits/2026-11-16/19-itsec-weekly.md` + `handoff.md` fetchable tanpa auth (berisi port ARDAgent :3283/ControlCenter, jadwal, riwayat insiden) = gratis recon attacker. (Audit 23/30 Nov = 404, hanya yang ter-push ke main.) | 🟡 gabung keputusan repo-private |
| 6 | Infra: .env/.env.worker 600 ✓ · SSL Feb-2027+Jan-2027 >60hr ✓ · ports ARDAgent/ControlCenter tak berubah (hold) · 401/403 gap tetap (instrumentasi koridor). | ✓ |

## Tren vs 30 Nov
- RED: dari "bersih ×4" → **P0 pertama** — bukan karena kode baru, tapi karena metodologi naik (gitleaks full-history pertama). Leson: deklarasi "bersih" tanpa scan history = false assurance.
- BLUE: P1 offsite stagnan minggu-5 (satu2nya item berulang); +1 P1 deps (critical baru); ZAP utang LUNAS; backup lokal sehat.
- Resilience: repo public + stale + token kosong = cluster DR yang sama memburuk.

## Verdict: 🔴 KRITIS — 1 P0 (TikTok key publik, session aktif) + 2 P1 aktif. Butuh aksi owner malam ini: revoke session TikTok.

## Backlog baru
- `sec-2026-12-03-01` (P0, itsec-red, exploitability tinggi): TikTok EC private-key di repo public.
- `sec-2026-12-03-02` (P1, itsec-red, sedang): CRON_SECRET lama di cron-curl.sh.
- `sec-2026-12-03-03` (P1, itsec-blue, sedang): deps 26 vuln / critical cross-spawn.
- `sec-2026-12-03-04` (P2, itsec-blue, rendah): hasil ZAP QA (utang dibayar).
- `sec-2026-12-03-05` (P1, itsec-blue, sedang): offsite minggu-5 + unpushed 40 + docs internal publik.

## Sisa Pertanyaan & Gap
1. Apakah session TikTok di blob e5322610 masih valid → tidak dapat diverifikasi tanpa mencobanya (dilarang, sisi owner). Asumsi: valid (collector aktif) — revoke tetap wajib.
2. Purge history (filter-repo + force-push 66 branch) = perubahan destruktif repo → owner/CTO gate, auditor hanya rekomendasi.
3. Repo public: apakah ada fork publik yang sudah menyalap blob (purge tidak menarik kembali) — belum dicek (butuh API search fork; bisa run berikutnya).
4. `docs/agent-org/` di repo publik: keputusan private-kan repo vs pindahkan docs — owner.
5. 401/403 anonim monitoring gap (korridor instrumentasi) — tetap terbuka sejak Okt.
6. ZAP menandai sektor pages 500 di QA (build staging stale) — fungsional, sudah diketahui via parity SRE; bukan sekuriti.

STATUS: ok — P0 ditemukan & didokumentasikan lengkap (backlog 5 entry + file audit); semua probe pasif/aktif-light sukses; tidak ada perubahan sistem (read-only dijaga).
