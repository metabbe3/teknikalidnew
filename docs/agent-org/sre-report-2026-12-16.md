# SRE Report — Rabu 16 Des 2026, 18:05 WIB (shift sore, pemulihan run pagi 09:31 yang gagal 429)

**Verdict: WASPADA (1 temuan kritis: disk DATA 96%)**

## SLO Mini

| Cek | Hasil | Status |
|---|---|---|
| Site teknikal.id | 200 · 0.164s | ✅ |
| Site hivepos.id | 404 (apex dinormalisasi pasca-freeze — expected) | ✅ |
| Container app | Up 24h (healthy), image c88cba77369c (5 Des) | ✅ |
| Container db | Up 24h (healthy) | ✅ |
| Container worker | TIDAK ADA — dekomisi AI owner 8 Des (2d1eaac), bukan insiden | ℹ️ |
| Error app 24h | 1 real error (signature baru "server reference id did not match expected format, received \"\"") | ⚠️ |
| Restart loop | 0 | ✅ |
| Load | 9.43 spike 18:05 (1m) → 3.53 saat 18:11 — OrbStack Helper 93% CPU; transien, monitor | ⚠️ |
| Backup teknikal | fresh 16.8h, 58.2MB | ✅ |
| **Disk DATA** | **96% (8.6Gi avail)** — threshold kritis >90% TERLAMPAUI | 🔴 |
| Offsite gdrive | marker TIDAK ADA — mati (hari ke-~48) | 🔴 owner |

## 🔴 Kritis: Disk DATA 96% (8.6Gi sisa)

- Tren: 81%/38Gi (Sab 12) → **96%/8.6Gi (Rab 16)** = **−29Gi dalam 4 hari**; Sabtu sempat "balik arah turun" = osilasi, bukan recovery.
- Restart sistem 15 Des 18:05 TIDAK membebaskan ruang.
- Sudah disekulusi (read-only): 0 local snapshot macOS (`tmutil` kosong), `~/OrbStack` hanya 9.1G, kandidat terukur `~/.hermes` 18G + `~/.cache` 5.9G + var/folders/T 1.9G. `du` di Documents/Downloads/Desktop diblokir TCC (gap verifikasi).
- **Jalan pintas terdekat: docker prune 18.29GB reclaimable (75% dari 24.23GB)** — masih jadi task CTO (sre-2026-12-05-2).
- Kondisi yang saya set Sabtu ("kalau Rabu tembus 85% → angkat P1") terlampaui jauh: **entry dinaikkan P2→P1 run ini** (v169→v170, actor SRE-251216).

## Tren vs Sabtu 12 Des

- **Memburuk**: disk 81→96%; FF sync gagal pertama kali sejak 9 Des (403 Cloudflare).
- Stabil: site 200 cepat, app+db healthy, error app turun 2→1.
- Baik: worker stanza sre-2026-12-09-1 (false-signal) masih candidate — bagian dekomisi AI.

## Usulan → product-backlog.json (v170)

1. **sre-2026-12-05-2 → P1** (update): disk 96%, evidence + diskursus terukur; short-path docker prune 18.29GB belum dieksekusi CTO.
2. **sre-2026-12-16-1** (baru, P2): FF sync 403 Cloudflare (17:20) — `/aliran-dana-asing` live 200 tapi data stale 15 Des (customer lihat kemarin); fallback CDP gagal dengan pesan menyesatkan ("pastikan Chrome jalan" padahal CDP :9222 hidup — salah diagnosa arah). Eskalasi P1 kalau Kamis gagal lagi / stale >2 hari.
3. **sre-2026-12-02-2** (update): drift backlog KE-5 (sec-2026-12-14-* tidak tersalin ke fork) — disync ulang run ini, backup .bak-20261216-sre; 5x drift ~6 minggu = fix struktural makin mendesak.

Semua tulis lewat `statejson.py` (v169→v170) + fork & mirror disync (md5 380ecfe7 x3) + agent-bus appended.

## Sisa Pertanyaan & Gap

- **Offsite backup mati ~48 hari** — hanya owner yang bisa restore rclone; satu-satunya salinan DB ada di host ini, dan disk host 96% = risiko ganda.
- **Pemetaan disk tidak tuntas** (TCC block Documents/Downloads/Desktop) — angka kandidat (hermes 18G / cache 5.9G / var-T 1.9G) hanya ~25Gi dari ~190Gi used; ~160Gi belum terpetakan. Perlu owner/CTO `du` manual atau grant Full Disk Access.
- **Load spike 9.43** (OrbStack Helper 93% CPU) — turun sendiri ke 3.5 dalam 6 menit; diduga transien pasca-restart + build/test berat lain (go test heimdall, claude CLI). Cukup dipantau Sabtu; kalau berulang + disk penuh, curiga VM thrash.
- **Error app 1/24h signature baru** ("server reference id did not match") — belum bisa dikaitkan ke endpoint; kalau muncul lagi Sabtu dengan volume >3/hari, angkat ke usulan.
- Run pagi 09:31 gagal 429 kuota Z.ai KEDUA kalinya di slot 09:30 (Rabu 16, setelah Sabtu 12) — pola slot 09:30 rawan kena limit 5-jam; run pemulihan sore 18:05 (laporan ini) jalan normal via watchdog rerun. Opsi: geser slot SRE ke sore permanen, atau biarkan watchdog yang memulihkan.
