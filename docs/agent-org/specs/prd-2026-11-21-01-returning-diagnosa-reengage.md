# PRD: prd-2026-11-21-01 — Diagnosa returning-anonId drop + Re-engage pack one-visit (FREEZE-SAFE)

Date: 2026-11-21 | Project: teknikalidnew | Status: night_ready (impl a11fcaa @ night/prd-2026-11-21-01, 22 Nov) | Author: Product Agent nightly buffer-keeper (run gate: buffer teknikal 2 < 3)
Tree basis riset: teknikalidnew origin/main@b0a10ce (HEAD 21 Nov 2026 13:35 WIB, verified git log; lokal 21-ahead = sesi owner Claude.app 15:25-17:01, BUKAN basis riset — handoff CTO-WEEKEND-SORE-1121-C §2)
Origin: idea-2026-11-20-1 (mandat CEO-0815-1120, deadline North Star 25-Nov >=8%)

## Goal
Menjawab mandat CEO: mengapa returning-anonId rolling-7d jatuh 8,8% -> 6,7% (17->13 anon) 5 hari sebelum deadline — dan mengeksekusi intervensi freeze-safe terkuantifikasi.

**JAWABAN (diagnosa selesai, SQL asli 21 Nov):** drop = **DENOMINATOR FLOOD, bukan churn**. Rasio dihitung atas SEMUA anonId aktif (termasuk one-visit), sehingga banjir 149 anonId baru 7d (98,7% sekali-kunjung) mengencerkan rasio meski basis loyal utuh.

## Data Evidence (query asli 21 Nov 22:5x-23:0x WIB; kanon prd-2026-11-11-02; breadth-rule qa-30-01 = query ranking, dilarang hitung sendiri)
- Trend 14d: 17,5% (8 Nov) -> 12,5% (15-16 Nov) -> 7,1% (21 Nov); denominator 103->175 (+70%), numerator 18->12
- First-seen/hari: 12 (8 Nov) -> 38 peak (17 Nov) -> 8 (21 Nov) — banjir datang 14-17 Nov
- Window 7d: 149 anonId baru, return 2 (1,3%) vs 35 established, return 12 (34,3%)
- Survival loyal: window A (2-8 Nov) 129 anonId -> window B (15-21 Nov) 13 masih aktif — stabil, konsisten dengan pola loyal historis, bukan eksodus
- Referrer first-touch 14d: direct 163, l.threads.com 53, google 34, bing 22, m.facebook 10
- Landing first-seen 7d: `/` 20, `/stocks` 16, `/paper-trading` 10, `/aliran-dana-asing` 4, `/berita/brief-…-17Nov` 4, `/kalender-dividen` 3
- Noise-floor (verdict reviewer 21 Nov, dihormati): 17->13/194 p=0,45-0,58, MDE 7,5pp — snapshot kecil bisa noise; TAPI trend 14d denominator-flood konsisten = sinyal struktural
- Statik: landing `/` page.tsx; `/stocks` page.tsx Discovery L386+; `/paper-trading`; instrumen = pattern EngagementEvent funnel-v2 preseden

## Scope
IN: (1) instrumen ringan landing_source (EngagementEvent saat PageView pertama anonId baru); (2) CTA follow-up SSR di 3 landing panas; (3) eval pre-registered D+7.
OUT: fitur akun baru, push notification, kirim WA/TG massal, personalisasi, migrasi DB, sentuh halaman loyal, goodhart numerator (memanipulasi rasio via event sintetis = ANTI-PATTERN verdict).

## Acceptance Criteria (tertestable)
- AC1 INSTRUMEN: smoke anonId `qa-new-<ts>`: EngagementEvent type=landing_source tercatat (referrer-grup + landing_path); SELECT COUNT bukan eyeball; 0 skema baru
- AC2 INTERVENSI: >=1 jalur follow-up eksplisit live di `/`, `/stocks`, `/paper-trading` — SSR murni, 0 client-JS baru, 0 migrasi
- AC3 EVAL PRE-REGISTERED: D+7, cohort first-seen >= tanggal live: day-2 return >= 2,7% (2x baseline 1,3%) — threshold dikunci di PRD ini SEBELUM deploy
- AC4 NO-REGRESI: tsc EXIT-0 + build EXIT-0; basis loyal tak tersentuh; smoke prefix qa-% excluded funnel kanonik
- AC5 ARTEFAK-ITP GATE: eval wajib cek browser-mix anon "hilang" + gap>7d (Safari ITP hapus cookie JS 7 hari) — bila anon balik dengan anonId baru = artefak pengukuran, dicatat, tidak dihitung churn

## Metadata deterministik v2
- target_files: src/app/(public)/page.tsx; src/app/(public)/stocks/page.tsx; src/app/(public)/paper-trading/page.tsx; src/lib/engagement-event.helper.ts (unknown — verifikasi pattern writer existing); unknown (komponen CTA — cek reuse)
- db_migrations: false
- dependencies: EngagementEvent table existing; anonId cookie existing; tg-fallback jalur bot idea-2026-11-16-1
- risk: low
- estimate_tool_calls: 18
- impact: 4 · effort: 2

## Decisions
- Rejected: intervensi push/WA massal — blast generik = ANTI-PATTERN verdict reviewer; blast masti gagal ITP
- Rejected: goodhart numerator (event sintetis menaikkan rasio) — pelanggaran honesty charter §2
- Rejected: diagnosa "churn loyal" tanpa SQL survival — data menolak (129->13 stabil)
- Freeze-compliant: instrumen + konten/wiring CTA, bukan fitur produk baru (preseden: "instrumen bukan fitur" ceo-decisions 2011)

## Rollback
Revert commit tunggal (CTA + event writer); 0 efek DB.

## QA Plan
Pembangun ≠ pemeriksa. Sentinel replay: SELECT COUNT event landing_source (AC1), curl SSR CTA (AC2), D+7 SQL cohort eval (AC3), ITP-artefak check (AC5).
