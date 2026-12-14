# ITSEC Mingguan — Senin 14 Des 2026, 09:00 WIB

Shift: Senin 09:00 · Auditor: ITSEC RED+BLUE · Scope: teknikal.id saja (hivePOS FREEZE 1 Nov dihormati).
Kontinuitas: vs Kamis 10 Des (deep) + Senin 7 Des (weekly).

## 🔴 P0 — TikTok EC private-key: HARI-11, TANPA REMEDIASI

- Blob **masih anon-HTTP-200** (2x re-probe, 15.577 byte) di `raw.githubusercontent.com/metabbe3/teknikalidnew/e5322610/.../tiktok-session.json`.
- Repo tetap public, 0 fork, **67 branch**. Push baru 11-Des 09:09 (5 commit media slide → `sosmed-media`, tanpa kode).
- Backlog `sec-2026-12-03-01` candidate hari-11. Aksi murni owner: logout-all TikTok.
- ⚠️ Koreksi prosedur run ini: probe pertama salah-URL (blobs.catbox — tercampur konteks lain) sempat memberi 404 palsu; URL benar dikonfirmasi dari dokumen audit 3-Des sebelum menyimpulkan. Dokumentasi jujur: false-negative hampir tercatat.

## 🔴 RED — temuan baru (bukan dari fitur [B]: 0 commit kode baru sejak 10-Des; hanya docs audit + media)

**sec-2026-12-14-01 (P1): bare-ticker salah-instrumen.**
`/api/stocks/BBCA/history?range=1D` dan halaman `/stocks/BBCA` mem-fetch Yahoo dengan ticker mentah → Yahoo resolve `BBCA` sebagai instrumen **AS** (tz America/New_York, ~US$98.78, bar terakhir Sabtu) bukan `BBCA.JK` (Asia/Jakarta, Rp5.925). Bukti: cache DB `yf:chart:BBCA:5m:...` (bukan `.JK`) + probe Yahoo langsung side-by-side. Akar: `page.tsx:1332` meneruskan ticker URL mentah ke ChartSection; service `getStockIntradayHistory` pass-through ke `fetchChart` tanpa suffix (repo layer `findStockByTicker` punya fallback suffix — data saham benar, chart salah). Halaman sudah 301→`.JK`, StockAttachmentCard menambah `.JK` sendiri → jalur eksposur = **API publik eksternal/bot dengan ticker bebas**. Exploitability: sedang (data-integrity/trust, bukan kebocoran).

**sec-2026-12-14-02 (P2): repo publik men-track file internal** di `origin/main` **dan** `sosmed-media`: `AUDIT_REPORT.md` (audit 584-file: path rumah owner, 114 API route, kelemahan per-file), `.hermes/` (plans+skills), `.claude/`, `.context_map.txt`, `.watch-deploy.pid`, artefak `=2026-10-12`/`=2026-10-19`. Recon gratis untuk attacker. Exploitability: sedang.

## 🔵 BLUE

- **Gap #4 TERTUTUP**: `find /app -name '.env*'` di container app = **kosong**; `docker history` tanpa layer COPY .env → risiko ekspor image berkurang (P2 gitleaks-payload turun sisa 1 stale-secret tracked).
- **Deploy-gap UA-fix (hari-5)**: image app tetap 8-Des 06:19. Live-verify jam buka pasar 09:05 WIB: endpoint `.JK` **FRESH** (2 bar, close 5925) — prediksi Kamis "chart-1D kosong berulang" **tidak terjadi**; 429 = intermittent. Status akurat turun P1→P2 watch-only.
- **Unpushed 46→47 (hari-23)**; main stale 21-Nov; offsite gdrive tetap CRITICAL empty-token + NOTICE client_id (hari-43); lokal sehat (`db-20261214.sql.gz` 55M hari ini 01:15 ✓).
- **Deps 26→25** (9 high/1 critical — cross-spawn dev-chain tetap); gitleaks working-tree stabil 58.
- **SSL** Feb/Jan 2027 ✓ · Headers teknikal.id lengkap ✓ · AppErrorLog 4d = 1 event jinak ✓ · Log 429 = 0 event baru.
- hivePOS freeze dihormati (skip total).

## 📈 Tren vs Kamis 10 Des

- P0 TikTok 7→11 hari (stagnan, terpanjang sejak temuan). Kode baru: 0 commit → streak kode-bersih berlanjut (7+ minggu).
- Gap #4 tertutup ✓; deploy-gap tidak materialisasi (turun prioritas); unpushed 46→47; deps 26→25 (perbaikan kecil).
- **Verdict: 🔴 KRITIS** — tetap sepenuhnya karena P0 hari-11 tanpa satu langkah remediasi; temuan RED baru (salah-instrumen) = P1 fungsional, bukan eskalator.

## Backlog

+3 entry (`sec-2026-12-14-01..03`), 2 update (P0 hari-11, gap#4 tertutup). Total 172. Backup `.bak-20261214-itsec`.

## Sisa Pertanyaan & Gap

1. **P0 TikTok hari-11**: kenapa revoke belum terjadi? Tidak ada dependensi teknis — satu klik logout-all. Butuh jawaban owner, bukan auditor.
2. Validitas session EC di blob tetap TIDAK terverifikasi (menguji = menggunakan, dilarang). Asumsi valid.
3. Bare-ticker (sec-2026-12-14-01): belum diketahui **siapa pemanggil nyata** path bare (PageView tidak mencatat /api/*; row cache 02:09 UTC ter-fetch sebelum probe). Perlu instrumentasi api-traffic-log atau langsung fix normalisasi.
4. Reaksi jangka-panjang Yahoo terhadap UA-spoofing belum terukur (bila Yahoo mulai menegakkan, UA-fix ini bisa berhenti bekerja — watch).
5. 401/403 anonim tetap tanpa instrumentasi (gap berjalan).
6. File internal di repo (14-02): purge history tertaut rencana purge P0 — jangan dobel kerja.
