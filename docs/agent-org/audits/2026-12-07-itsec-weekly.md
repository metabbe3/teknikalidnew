# ITSEC Weekly — Senin 7 Des 2026, 09:00 WIB

Shift: Senin 09:00 WIB (job d577bd5dfd45) · Auditor: ITSEC RED+BLUE · Scope: teknikal.id saja (hivePOS FREEZE 1 Nov).
Kontinuitas: vs weekly 30 Nov (`2026-11-30-itsec-weekly.md`) + deep pentest Kamis 3 Des (`2026-12-03-itsec-weekly.md`).

## 🔴 RED — fitur baru [B] commit 50a7eec (5 Des) + 509ac94

Satu-satunya commit kode baru minggu ini: `50a7eec` "refactor(ux,seo): remove unused web AI clutter, noindex thin pages, add broker calculator, disable dead snapshots" (+ `509ac94` AdSense content fixes, docs-adjacent). Review per file:

1. **`src/components/broker/broker-fee-calculator.tsx` (BARU, 100 baris)** — kalkulator fee client-side murni. Input nominal divalidasi (`Number.isFinite`, clamp ≥0), preset fee hardcoded konstanta (bukan dari server/pricing). **Bukan attack surface**: tidak ada endpoint, DB, auth, atau uang nyata — angka bisa dimanipulasi user di console hanya untuk menipu diri sendiri. `dangerouslySetInnerHTML` tidak ada. ✅ BERSIH.
2. **`src/app/api/cron/generate-articles/route.ts`** — diubah tapi guard tidak disentuh: `requireCronSecret` fail-closed + `timingSafeEqual` (cron-guard.ts diverifikasi ulang baris-per-baris, tetap solid). Perubahan hanya men-disable dispatch lama (gen_snapshots/trending/movement) — pengurangan permukaan, bukan penambahan. ✅ BERSIH.
3. **Hapus komponen (`ask-ai-fab` −324, `uhu-fab` −149, `harga-free-cta`, `hero-ai-cta`)** — penghapusan kode = pengurangan attack surface.✅
4. **`ask-ai-cta.tsx`** — sekarang server-component Link murni ke `/stocks?view=screener` + `/akademi`; `encodeURIComponent(question)` tetap benar. ✅
5. **pricing-data.ts** — hanya copy deskriptif fitur, tidak ada harga transaksi/server. ✅

**Verifikasi live**: `/broker-saham-terbaik` 200 + kalkulator render; `/compare` menyajikan `<meta name="robots" content="noindex, follow">` ✓ (sesuai intent noindex thin pages); ads.txt ✓; CSP AdSense allowlist ter-serve ✓.

**Kesimpulan RED: 0 celah baru dari kode minggu ini.** Tapi status RED keseluruhan TETAP KRITIS karena P0 warisan:

### 🔴 P0 — TikTok EC private-key: HARI-4 TANPA REMEDIASI (sec-2026-12-03-01 → di-update sec-2026-12-07-01)
- Blob masih bisa diunduh **anonim HTTP 200** (diprobe ulang hari ini): `raw.githubusercontent.com/metabbe3/teknikalidnew/e5322610/social-auto-poster/sessions/tiktok-session.json`
- Repo tetap **public** (`private: false`, GitHub API), pushed_at 7-Des (branch sosmed-media).
- `TT insights collector (Tebar)` **masih enabled** → asumsi session EC masih hidup.
- **Fakta baru minggu ini (menjawab gap #3 audit 3-Des): 0 fork publik** → belum ada salinan independen; purge masih viable SETELAH revoke.
- Ini murni aksi owner (revoke/logout-all TikTok). Auditor read-only tidak bisa dan tidak boleh.

## 🔵 BLUE

- **Unpushed 43 commit (hari-14, P1)** — origin/main stale `b0a10ce` (21 Nov); branch kerja `fix/adsense-konten-manhaat` (typo di branch name) menampung seluruh sprint akhir Nov + 50a7eec. App-image 5-Des **di-deploy dari kode unpushed** = satu-satunya copy produksi ada di disk Mac mini. Sebagian jalan: `sosmed-media` ter-push 7-Des 02:04 UTC. Aksi: `git push origin fix/adsense-konten-manfaat` + merge.
- **Offsite backup gdrive: hari-41 masih CRITICAL empty token** (`rclone lsd gdrive:` gagal). Ditambah NOTICE rclone: shared client_id akan mati sepanjang 2026 → reconnect WAJIB pakai own client_id. Lokal SEHAT via dua jalur: `~/backups/teknikalid/db-20261207.sql.gz` (job teknikalid_db_backup.sh, ran 01:15 hari ini OK) + `~/backups/db/teknikalid_*` (job lama db-backup.sh — berhenti di 21 Juni, housekeeping cleanup +7d menjelaskan mengingatan "63MB 30-Nov" minggu lalu tidak terlihat lagi; tidak ada masalah, tapi 2 skrip backup paralel = kebingungan audit — kandidat konsolidasi).
- **Deps membaik 26→19** (9 moderate, 9 high, 1 critical cross-spawn). follow-redirects sudah hilang dari daftar (ter-fix). prisma/effect ReDoS perlu cek posisi terkini di run Kamis.
- **Worker image stale 23-Nov** vs app 5-Des = versi-campur 14 hari (fungsional, bukan celah — sudah masuk SRE queue).
- **gitleaks working-tree: 55 hits — SEMUA lokal/bukan git**: `.env`(8), `.env.worker`(6), `.next/standalone/.env`(8), `.next` chunks/manifests(33). Tracker aman di git (hanya `.env.example`), perms 600 ✓. Risiko sisa: secret terkandung di build artifacts → jangan pernah export/push image tanpa scrub (P2 baru sec-2026-12-07-03).
- **Headers teknikal.id**: HSTS preload 2y ✓, X-Frame DENY ✓, nosniff ✓, referrer strict-origin ✓, permissions-policy ✓, CSP ketat + frame-ancestors none ✓. hivePOS skipped (freeze).
- **AppErrorLog 7d = 3 event** (1 "Loading chunk 9802" 4-Des — client stale-cache single event; 2 event 30-Nov sudah ada di laporan lalu). AuditLog login 7d = 0 anomaly. 401/403 anonim tetap TIDAK TERINSTRUMENTASI (gap berjalan, perlu middleware logging — backlog lama).
- **SSL**: Feb 7 2027 / Jan 15 2027 ✓ jauh.

## 📈 Tren vs minggu lalu
- Kode baru: bersih (RED-clean streak kode berlanjut — tapi "bersih" sekarang selalu dibatasi gitleaks-history, bukan working-tree saja).
- Deps: 26→19 membaik ✓. Offsite: stagnan (hari-41). Unpushed: 39→43 memburuk. P0: 0→1 terbuka 4 hari.
- **Verdict: 🔴 KRITIS** — tidak ada celah BARU, tapi P0 aktif tanpa remediasi 4 hari membuat keseluruhan status tidak bisa turun dari KRITIS.

## Backlog
+4 entry: `sec-2026-12-07-01` (P0 eskalasi), `-02` (P1 unpushed), `-03` (P2 build-artifact secrets), `-04` (P2 deps+worker-stale). Total backlog 164.

## Sisa Pertanyaan & Gap
1. **P0 TikTok: mengapa belum di-revoke 4 hari?** Butuh keputusan owner HARI INI — revoke session tidak butuh downtime.
2. Validitas session EC di blob tetap TIDAK terverifikasi (menguji = menggunakan, dilarang). Asumsi valid.
3. GitHub: 0 fork publik via API `?per_page=20` halaman-1 — fork >20 belum dicek (aman untuk sekarang, repo baru).
4. `.next/standalone/.env` ada di build context — apakah `docker build` meng-COPY-nya ke dalam image app? Belum dibedah (butuh `docker history`/export; masuk P2 baru, cek run Kamis).
5. Dua skrip backup paralel (db-backup.sh lama vs teknikalid_db_backup.sh baru) — yang lama menghasilkan file sampai 21 Juni lalu berhenti; konsolidasi = usulan housekeeping, bukan insiden.
6. 401/403 anonim monitoring: tetap gap (butuh instrumentasi app-layer, bukan audit).
