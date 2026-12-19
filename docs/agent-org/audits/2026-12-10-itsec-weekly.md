# ITSEC Deep-Pentest — Kamis 10 Des 2026, 21:30 WIB

Shift: Kamis 21:30 (deep pentest rutin, tambahan Senin) · Auditor: ITSEC RED+BLUE · Scope: teknikal.id saja (hivePOS FREEZE 1 Nov).
Kontinuitas: vs weekly Senin 7 Des (`2026-12-07-itsec-weekly.md`) + deep 3 Des (`2026-12-03-itsec-weekly.md`).

## 🔴 P0 — TikTok EC private-key: HARI-7, MASIH BELUM REMEDIASI

- Blob **masih anon-HTTP-200** (re-probe 21:36 WIB; attempt-1 `000` = transient jaringan, attempt-2 200 — bukan blokir).
- Repo tetap public (`private:false`), **0 fork**, `pushed_at` 9-Des — branch `sosmed-media` masih aktif ter-push.
- Backlog `sec-2026-12-03-01`/`-07-01` masih `candidate` tanpa verdict → **tidak ada remediasi apa pun selama 7 hari**.
- Aksi murni owner: logout-all TikTok. Auditor read-only (menguji session = menggunakan, dilarang). 0 fork = purge masih viable SETELAH revoke.
- **Eskalasi: P0 terbuka 7 hari tanpa satu langkah remediasi = postur keamanan org belum mengoperasikan jalur owner-action. Ini risiko sistemik di luar bug ini.**

## 🔴 RED — fitur baru [B] (2d1eaac 8-Des + b104ae6 9-Des)

**2d1eaac "remove all AI features" (−6.000 LOC)** — review diff per kategori:

1. **Endpoint dihapus**: `/api/ai/*` (stock/screener/eval), `/api/brief/daily`, `/api/admin/ai-insight`, `/api/admin/agent-bot` → live-probe semua **404** ✓. Penghapusan endpoint = pengurangan attack surface terbesar minggu ini (API key LLM + endpoint admin bot hilang dari prod).
2. **Sisa referensi `domains/ai`** — `src/domains/ai/` masih berisi 4 file (ai-gate.service.ts, stock-prompt.ts, 2 selftest). Tidak ada file `src/app` live yang meng-import (grep: hanya sesama file `domains/ai`) = **dead code, bukan attack surface**. `track/activation` hanya menyebut `/api/ai/stock` di komentar. Bersih.
3. **`.scratch-e2e/` baru (4 file Playwright)** — config meng-override UA ke browser-UA nyata dengan komentar eksplisit "simulasi visitor nyata; anonId tetap qa-" — **pola QA yang benar** (beacon QA tidak bocor ke statistik anonId). localStorage `qa-e2e-night1115` sesuai charter §7. Bukan vektor.
4. **Worker container hilang dari `docker ps -a`** — konsisten direktif zero-AI (container di-rm). TAPI stanza `worker:` masih ada di docker-compose.yml → `docker compose up -d` berikutnya akan membangkitkan ulang worker untuk fitur yang sudah tidak ada (**sudah masuk backlog SRE 9-Des, bukan temuan baru**).
5. **Akses masih dibutuhkan**: admin-gate (di luar scope direktif) — tidak diubah, tidak diverifikasi ulang.

**b104ae6 "Yahoo 429 → browser UA"** — 6 baris di `src/lib/yahoo-finance.ts`: konstanta UA string literal, tanpa input eksternal, tanpa endpoint baru. **BERSIH sebagai kode.**

TAPI temuan deploy-gap (lihat BLUE): commit ini **belum ada di image/container mana pun**.

**Kesimpulan RED: 0 celah baru dari kode minggu ini.** Streak kode-bersih berlanjut (kini 6+ minggu). Status RED keseluruhan tetap ditahan KRITIS oleh P0 warisan.

## 🔵 BLUE

- **Deploy-gap b104ae6 (P1 BARU, sec-2026-12-10-02)**: image `teknikalidnew-app` terbaru Created **8-Des 06:19**; commit UA-fix 9-Des 10:53 tidak terdeploy. App live = kode pra-fix → insiden "chart 1D kosong jam pasar" yang sudah didiagnosis root-cause-nya **akan berulang di sesi pasar berikutnya**. Fix tersedia, tinggal build+up satu service.
- **Unpushed 43→46 (hari-23)**: origin/main stale `b0a10ce` (21 Nov). Branch kerja kini `chore/kill-ai-features`. Produksi berjalan dari kode yang hanya ada di disk Mac mini — single-copy risk yang memburuk tiap minggu (credential push masih isu metabbe3, kronis sejak 23 Nov).
- **Offsite gdrive: hari-39, empty token** (`rclone lsd gdrive:` CRITICAL) + NOTICE client_id shared mati sepanjang 2026. Lokal SEHAT: `db-20261210.sql.gz` 54M hari ini 01:15 ✓.
- **gitleaks working-tree 55→58**: 3 hit file tracked — 1 nyata tapi stale (CRON_SECRET lama `cron-curl.sh:8`, nilai ≠ .env prod — sesuai sec-2026-12-03-02) + 2 **false-positive terkonfirmasi** (cache-key `market-snapshot.service.ts:71`, fixture UUID `activation-events.selftest.ts:142`). `.env*` tidak ada di git ✓ (hanya `.env.example`), perms tetap layak.
- **Deps 19→26 memburuk** (15 mod/10 high/1 critical). Tren 26→19→26 = yo-yo; critical cross-spawn masih dev-chain.
- **Headers teknikal.id** (re-probe): HSTS preload 2y ✓, X-Frame DENY ✓, nosniff ✓, referrer strict ✓, permissions-policy ✓. `x-powered-by: Next.js` tetap ter-serve (kosmetik, sudah dicatat ZAP).
- **Infra [A]**: `ARDAgent *:3283` + `ControlCe *:5000/*:7000` = layanan macOS Apple (ARD/ControlCenter) di wildcard — **firewall macOS DISABLED** (State=0). Port hanya reachable dari LAN; tunnel Cloudflare hanya expose 3000. Risiko rendah untuk box rumah, tapi patut dicatat sebagai postur host.
- **SSL**: Feb 7 2027 / Jan 15 2027 ✓ jauh. hivePOS freeze dihormati (skip).
- **DB**: `teknikalidnew-db-1` healthy 4 hari; container app healthy 2 hari.

## 📈 Tren vs Senin 7 Des

- P0 TikTok: terbuka 4→7 hari (stagnan, eskalasi).
- Unpushed: 43→46 ⬇ memburuk. Deps: 19→26 ⬇ memburuk. Offsite: 38→39 hari (stagnan).
- Kode baru: bersih ×6 minggu ✓. Penghapusan AI = −6.000 LOC attack surface ✓.
- **Verdict: 🔴 KRITIS** — bukan karena celah baru (0), tapi P0 aktif 7 hari tanpa remediasi + akumulasi P1 (deploy-gap baru, unpushed, offsite).

## Backlog

+4 entry: `sec-2026-12-10-01` (P0-lanjut/eskalasi), `-02` (P1 deploy-gap UA-fix), `-03` (P2 gitleaks baseline), `-04` (P2 deps+offsite). Total entries 169. Backup `.bak-20261210-itsec`. Nota: entry baru masuk ke array `entries` (field `items` historis kosong — struktur file ditemukan saat audit, sudah sesuai cara repo menyimpan).

## Sisa Pertanyaan & Gap

1. **P0 TikTok hari-7**: mengapa revoke belum terjadi? Satu klik logout-all di app TikTok; tidak butuh downtime. Butuh jawaban owner — bukan teknis.
2. Validitas session EC di blob tetap TIDAK terverifikasi (menguji = menggunakan, dilarang). Asumsi valid.
3. **Deploy-gap UA-fix tidak bisa dibereskan auditor** (read-only + build = write action). Slot deploy CTO/kondektur harus menjemput b104ae6 — prediksi: chart 1D kosong berulang besok pagi jika tidak.
4. Gap \#4 audit 7-Des (`.next/standalone/.env` ter-COPY ke image?) **belum dibedah** — butuh `docker history`/export image; belum dikerjakan run ini (waktu terpakai P0-tracking), bawa ke Kamis berikutnya.
5. 401/403 anonim tetap tidak terinstrumentasi (gap berjalan, butuh middleware app-layer — backlog lama).
6. `docker history` secret-scrub image lama (2.94GB worker + rollback) belum dicek — terkait gap #4.
