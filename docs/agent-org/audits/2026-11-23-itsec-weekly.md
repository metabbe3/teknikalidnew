# ITSEC Weekly RED+BLUE — 23 Nov 2026 (Senin 09:00 WIB)

Scope: teknikal.id saja (hivePOS FREEZE). Metode: shift-left review kode baru 7d + OWASP ASVS L1-L2 + STRIDE ringan. Read-only; 0 perubahan sistem.

**Catatan metode:** filter file script pre-run [B] hanya menangkap 3 commit (docs/context-map/queue) — git log penuh menunjukkan **~30 commit kode 20-22 Nov** (sprint weekend: guest AI chat, auto-ban moderation, activation funnel, movers, polish W-series, re-engage pack prd-2026-11-21-01). Semua direview di bawah.

## 🔴 P0: TIDAK ADA

## RED — review sprint weekend 20-22 Nov (~30 commit kode)

| Area | Commit | Verdict |
|---|---|---|
| Guest AI chat dibuka tanpa login | e9a10c4 | ✅ BERSIH — dual-layer rate limit (jam/hari) key `cf-connecting-ip` (CF-set, anti-xff[0]-forgery per audit 28 Okt); anonId regex ketat; question cap 500 char; RT-02 whitelist context + **DB menang atas client** (anti-spoof harga/indikator) |
| Auto-ban scraping temp | ad58a66, 109c65b | ✅ ENFORCED — `auth.service.ts:22-24` bannedAt OR bannedUntil>now → AccountSuspendedError; threshold 12/25 dinaikkan anti-false-positive multi-tab |
| Activation funnel W7/W10 | eadb61a, ed9bf26 | ✅ whitelist event 400-reject; rate 60/min per anonId/IP (GC + cap 5000 entries); PII guard; `/admin/activation` requireAdmin role re-verify |
| Re-engage pack landing_source | a11fcaa, 96b46c1 | ✅ pure fn + zod enum; label cap 64 = VARCHAR(64); refHost URL-parse try/catch; worst case polusi analitik, no PII |
| ?next= return-to-context | 96d7d53 | ✅ sanitizeNextUrl blokir `//`, `/\`, `://`, control-char (semua bypass klasik) + test file |
| Cron routes (muncul di git log api/) | generate-articles, sync-foreign | ✅ KEDUANYA `requireCronSecret` (grep pattern pertama kosong = false alarm, resolved); sync-foreign upsert idempoten |
| JSON-LD / dangerouslySetInnerHTML | W6, W19-W32, layout | ✅ semua via `safeJsonLd()` atau JSON.stringify statis — tanpa input user |
| Movers / breadcrumbs / 404 / harga | 659b40c, 0b5e53e, 53b98dd, a2cc186 | ✅ server-component murni / copy statis; pricing-data satu sumber (angka tidak client-forgeable utk display) |

**Residual (P3, sec-2026-11-23-05):** semua rate limiter baru (ai-rate-limit, activation limiter, engagement rate) = **in-memory Map** → reset tiap container restart + rotasi IPv6/CGNAT bisa melipatgandakan kuota guest 50/hr. Dampak = abuse inferensi MLX lokal (murah, non-kritis). Rekomendasi: persist counter per IP-cidr saat guest traffic naik.

## BLUE — kontrol & infra

- **Headers** teknikal.id: CSP+HSTS(preload)+XFO DENY+nosniff(conditional RSC)+Referrer-Policy+Permissions-Policy — lengkap, tak berubah, masih terbaik. (unsafe-inline di script-src = utbs Cloudflare Insights, known trade-off.)
- **SSL**: teknikal.id s.d. **7 Feb 2027** (76 hari) ✓; hivepos.id Jan 15 2027 = LE cert domain bekas (menuju :8790 auth-gated, bukan service mati).
- **Secret hygiene**: `.env` 600 ✓ untracked ✓; `.env.worker` untracked ✓ tapi **644 world-readable dengan 9 var sensitif** → sec-2026-11-23-03 (chmod 600).
- **Backup**: dump lokal harian SEHAT (db-20261123.sql.gz 64MB, 01:15 WIB + last-success marker). **Offsite = HILANG TOTAL**: job cron 43c3452b406d **terhapus dari jobs.json** (bukan paused — instruksi resume minggu lalu stale) + token rclone masih `empty token found`. → **satu-satunya P1: sec-2026-11-23-01**. DB customer berbayar single-host tanpa copy offsite sejak 3 Nov (hari ke-20).
- **Port scan**: `*:3283` = ARDAgent (Apple Remote Desktop/Management) — **tidak terdokumentasi di skill mac-mini-admin** (hanya AnyDesk + CRD) → sec-2026-11-23-04 konfirmasi disengaja/tidak. `:5000/:7000` ControlCe = AirPlay macOS standar (noise). `:8790` = NICHOLASDASH diketahui. `:9222/:9223` Google/lightpanda = loopback-bound container, bukan host.
- **npm audit prod**: 15 vuln (11 mod, **4 high**) di next — fix menyarankan next@16.4.6 di luar stated range → sec-2026-11-23-02 (upgrade terkontrol, regresi build 142 halaman).
- **Image prod**: app+worker 21 Nov 22:22 — **fresh** (gap deploy minggu lalu tidak terulang; commits 22 Nov b4c482d/a11fcaa setelahnya = docs+1 fitur kecil, standard drift <48j, bukan gap).
- **Auth monitoring gap** (sec-10-29-01): masih open — 401/403 anonim tetap tak terukur (tabel ErrorLog tak ada di DB teknikalid).

## Tren vs minggu lalu

Minggu lalu: 12 fitur bersih + 2 gap tertutup + 1 P1 rclone. Minggu ini: ~30 commit bersih (pace 2.5×), pola keamanan konsisten (whitelist, DB-wins, rate-limit default, sanitize default) — shift-left makin matang. **Kondisi memburuk di satu sumbu**: offsite backup dari "job paused" menjadi "job terhapus" — eskalasi-4 minggu lalu tidak dieksekusi DAN obyeknya hilang; resiko resilience naik level.

## Verdict: AMAN (0 P0, 0 celah baru) — dengan 1 P1 resilience aktif

## Backlog entries (baru)

- `sec-2026-11-23-01` P1 candidate — offsite backup hilang total (job terhapus + token kosong)
- `sec-2026-11-23-02` P3 candidate — npm audit 4 high (next 16.4.6)
- `sec-2026-11-23-03` P3 candidate — .env.worker 644
- `sec-2026-11-23-04` P3 candidate — ARDAgent :3283 undocumented
- `sec-2026-11-23-05` P3 monitor — RED bersih ×~30 + residual in-memory rate limit

## Aksi owner (5 menit)

1. `rclone config reconnect gdrive:` **pakai own client_id** (shared ID retired 2026) → verify `rclone lsd gdrive:backups-macmini/teknikalid-db` → buat ulang cron job offsite (job lama sudah tidak ada).
2. `chmod 600 ~/Documents/teknikalidnew/.env.worker`
3. Konfirmasi Apple Remote Management (ARD :3283) dipakai atau dimatikan.

## Sisa Pertanyaan & Gap

1. Kapan/oleh siapa job 43c3452b406d dihapus dari jobs.json — tidak ada jejak di run-ledger; konfirmasi owner (kemungkinan cleanup manual saat pause 9 Nov).
2. Advisory detail 4 HIGH npm (mana yang menyentuh surface SSR/API) belum dibedah — perlu `npm audit --json` sebelum prioritasi upgrade next.
3. ARD/ScreenSharing aktif: belum dikonfirmasi disengaja (skill hanya mendokumentasikan AnyDesk/CRD).
4. Monitoring 401/403 anonim (sec-10-29-01) masih menunggu slot — butuh instrumentasi app-layer.
5. Rate limiter in-memory (reset on restart + CGNAT rotation) — diputuskan parkir P3 sampai guest traffic naik; belum ada pengukuran abuse aktual.
