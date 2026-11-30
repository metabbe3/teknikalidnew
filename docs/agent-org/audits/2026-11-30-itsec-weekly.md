# ITSEC Audit Mingguan — 2026-11-30 (Senin 09:00)

Shift: Senin 09:00 WIB · Auditor: ITSEC RED+BLUE (d677bd5dfd45) · Scope: teknikal.id saja (hivePOS FREEZE 1 Nov). Metode: OWASP ASVS L1-L2 + STRIDE ringan, pasif.
Kontinuitas: seluruh fitur [B] brief (825cf5c, fb3c15a, 9b921f3, e4681d0) SUDAH di-RED-review penuh oleh run Kamis 27 Nov (itsec-2026-11-27.md, verdict BERSIH ×3+1) — run ini fokus verifikasi BLUE + delta sejak 27 Nov.

## 🔴 P0
Tidak ada. Tidak ada commit kode baru sejak 27 Nov (HEAD tetap 825cf5c, hanya perubahan docs/org-worktree).

## RED
Tidak ada target RED baru — 0 commit kode sejak audit 27 Nov. Verifikasi pasif ulang tetap positif:
- AdSense LIVE dan sesuai desain: `ads.txt` = `google.com, pub-5918604159012066, DIRECT, f08c47fec0942fa0` ✓; slot bawah artikel render `adsbygoogle` ×2 di berita live; CSP ter-serve dgn allowlist googlesyndication/doubleclick sesuai fb3c15a ✓.
- Tidak ada secret baru di git (`git ls-files` env-pattern: hanya `.env.example`, `src/config/env.ts` — benign).

## BLUE

| # | Temuan | Status |
|---|---|---|
| 1 | **P1 — offsite backup hari-27**: `rclone lsd gdrive:` → `CRITICAL empty token` (30 Nov 09:02). Token masih kosong sejak ~3 Nov. Backup lokal sehat: db-20261130.sql.gz 63MB, `gunzip -t` INTACT, last-success 2026-11-30T01:15. | 🔴 eskalasi minggu-3, blocked_owner_action |
| 2 | **P1 BARU — 39 commit unpushed**: origin/main stale `b0a10ce` (21 Nov 13:35). Push terakhir ke remote mana pun = 23 Nov 09:10 (branch night/prd-2026-11-21-01). Branch kerja `hs/ai-linkify-pasar-1124` (guest AI chat, auto-ban bannedUntil, activation funnel + safe-redirect, AdSense, linkify lapis-9, + audit docs) ada HANYA di disk Mac mini. GitHub = bukan DR kode. | 🟠 baru, exploitability sedang |
| 3 | **Review deps terjadwal HARI INI** (CEO DEFER 24 Nov → review 30 Nov): 4 HIGH = keluarga prisma/@prisma/config/effect (ReDoS `Schema.TemplateLiteral`, range `>=6.13.0-dev.1`, fix = downgrade 6.12.0 — non-trivial, prisma 7.10.1 terpasang) + follow-redirects 1.16.1 (fix available, trivial). `next` 16.4.3 kini turun jadi **moderate ×7** (advisory cache-leak class) — 23 Nov sempat tercatat HIGH; total vuln stagnan 15. | 🟡 rekomendasi: `npm audit fix` untuk follow-redirects saja; prisma/effect parkir |
| 4 | Worker image parity: app = 25 Nov 09:20 (AdSense+linkify live, BUILD_ID mhHJiTTzq4sUXcodAkzQL), worker = 23 Nov 22:29 — sre-2026-11-28-02 sudah menangkap; bukan scope sekuriti tambahan. | ℹ️ tumpang tindih SRE |
| 5 | `.env` 600 ✓, `.env.worker` **kini 600** (perbaikan temuan 23 Nov — FIXED). SSL Feb 2027 + Jan 2027 >60 hari ✓. ARDAgent :3283 / ControlCenter :5000/:7000 tak berubah (hold, sec-2026-11-23-04). 401/403 anonim gap tetap (sec korridor instrumentasi). | ✓ |
| 6 | Disk DATA 87% (SRE 28 Nov) — relevan kepatuhan retensi backup lokal; sudah ada entry sre-2026-11-28-2 kelas P1. | ℹ️ SRE |

## Tren vs 23/27 Nov
- RED: bersih beruntun ke-4 (×30 → ×3 → 0-commit minggu ini). Pace kode turun drastis pasca-sprint.
- BLUE: P1 offsite **stagnan minggu-3** (satu-satunya eskalasi aktif); +1 P1 baru (unpushed repo). `.env.worker` FIXED. Deps stagnan 15 vuln.
- Resilience (backup+repo DR) kini dua item P1 — keduanya blocked aksi owner/CTO, bukan celah attack surface.

## Verdict: ⚠️ WASPADA — 0 P0, attack surface stabil, tapi 2 P1 resilience menggantung (offsite hari-27 + repo GitHub stale 9 hari).

## Backlog baru
- `sec-2026-11-30-01` (P1, blocked_owner_action, itsec-blue): offsite backup minggu-3.
- `sec-2026-11-30-02` (P1, candidate, itsec-blue): 39 commit unpushed / origin stale.
- `sec-2026-11-30-03` (P3, candidate, itsec-blue): review deps hasil bedah per-advisory.

## Sisa Pertanyaan & Gap
1. Kapan/mengapa push berhenti 23 Nov — apakah sengaja (branch hs/ menunggu merge gate) atau terlupakan? Butuh keputusan owner/CTO: push + merge atau biarkan.
2. follow-redirects 1.16.1 fix tersedia tapi tidak dipatch otomatis (butuh `npm audit fix` = perubahan lockfile) — menunggu slot CTO karena rule read-only auditor.
3. Worker image stale (parity gap sre-2026-11-28-2) berarti `linkifyBoldTickers` lapis-9 belum tentu aktif di jalur MLX-fallback worker; dampak fungsional, bukan sekuriti.
4. Monitoring 401/403 anonim (sec-10-29-01 korridor) tetap belum terinstrumentasi.
5. ZAP baseline QA staging (:3100) tetap ditunda dari 27 Nov — kandidat run Kamis berikutnya.
