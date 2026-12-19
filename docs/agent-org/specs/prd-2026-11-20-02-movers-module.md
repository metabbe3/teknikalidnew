# PRD: prd-2026-11-20-02 — Movers Module /stocks (SEO-06 fase-1: internal-link equity ke klaster kenapa-*)

Date: 2026-11-20 | Project: teknikalidnew | Status: spec_ready | Author: Product Agent nightly buffer-keeper
Tree basis riset: teknikalidnew main@462682e (HEAD 20 Nov 2026, verified git log)

## Goal
Buka jalur link-equity dari /stocks (magnet #2 situs, 105 PV/7d) ke 129 halaman kenapa-naik/turun yang hidup tapi 100% yatim (0 inbound link dari /stocks — verified curl 20 Nov). Item GELOMBANG-2 SEO-RECOVERY-PLAN ("movers module + anchor deskriptif") yang belum pernah didispatch.

## Scope
IN: 1 section server-component di /stocks (below Top-30 Teraktif) + link anchor deskriptif ke halaman kenapa per-ticker.
OUT (explicit): kurasi/noindex 481 kenapa (SEO-07 — PRD terpisah), template H1 940 halaman (SEO-05), UI StockTable, fitur baru apapun, endpoint baru, migrasi DB.

## Data Evidence (query asli 20 Nov 22:3x WIB, rule qa-30-01)
- /stocks 7d = 105 PV (teknikalid_growth.py kpis top_paths #2)
- Sitemap live: 129 URL kenapa-* (29 naik + 98 turun + 2 evergreen); sample 8/8 = HTTP 200; lastmod 28 URL = 2026-11-20 (engine regeneratif aktif)
- GAP live: `curl https://teknikal.id/stocks | grep -c "kenapa-naik\|kenapa-turun"` = 0
- GSC baseline 20 Nov: klik 7d=1 · tayang 796 · CTR 2% · pos 57,5 · idx radar pos 12
- Statik: page.tsx /stocks L386-391 blok Discovery (SahamStrategyLinks + WeeklySignalWidget); SSR Top-30 L312; halaman kenapa via movement-page-helper.tsx (Article PUBLISHED)

## Acceptance Criteria (tertestable)
- AC1 SSR: /stocks live memuat section "Kenapa Bergerak Hari Ini" — top gainers/losers 2x5 (atau jumlah jujur bila pool <5, DILARANG fabricate) dari EOD SATU PINTU (reuse market-snapshot/deriveTopMovers, DILARANG SQL terpisah baru); tiap item link /saham/[ticker]/kenapa-{naik|turun}-hari-ini + anchor deskriptif "Kenapa saham X naik hari ini".
- AC2 SELECTIVITAS: hanya ticker dengan halaman kenapa PUBLISHED (cek Article server-side) — 0 link 404; pool kosong hari non-trading → pesan jujur + tanggal as-of EOD (pattern DailyRadar fallback).
- AC3 JANGAN SENTUH TABEL: 0 perubahan StockTable virtualized + urutan section utama (owner 18 Okt) + LCP mobile tidak regresi >10% (below-the-fold, 0 client-JS baru).
- AC4 SEO: curl tanpa JS memuat ≥10 link /saham/*/kenapa-*; anchor = frasa deskriptif bukan bare ticker.
- AC5 NO-REGRESI: tsc EXIT-0 + build EXIT-0; 0 migrasi; 0 endpoint baru; smoke anonId prefix qa- (charter §7); EVAL D+14: GSC impresi tidak menurun + ≥1 URL kenapa-* dapat impresi baru (baseline di atas).

## Metadata deterministik v2
- target_files: src/app/(public)/stocks/page.tsx (blok Discovery L386+); src/components/stock/kenapa-movers-module.tsx (BARU); src/domains/market/market-snapshot.service.ts (reuse deriveTopMovers — verifikasi path saat build); unknown (article repository query PUBLISHED kenapa)
- db_migrations: false
- dependencies: EOD pipeline existing (fresh 20-Nov); Article PUBLISHED slug kenapa-* (129 URL live); market-snapshot SATU PINTU (ref-2026-10-17-01)
- risk: low
- estimate_tool_calls: 16
- impact: 3 · effort: 2

## Decisions
- Rejected: halaman hub /kenapa-saham terpisah — menambah URL baru sebelum kurasi (SEO-RECOVERY non-goal Gelombang-1-2 selesai); link inline dari magnet existing = effort lebih kecil.
- Rejected: client-JS module interaktif — 0-JS server component (preseden DailyRadar) demi LCP mobile & crawl.
- Freeze-compliant: konten+wiring saja, bukan fitur produk baru.

## Rollback
Revert 1 commit (section + komponen baru); 0 DB effect.

## QA Plan
Pembangun ≠ pemeriksa. Sentinel replay: curl HTML AC4, spot-check 5 link ≠ 404 (AC2), LCP compare, D+14 GSC eval.
