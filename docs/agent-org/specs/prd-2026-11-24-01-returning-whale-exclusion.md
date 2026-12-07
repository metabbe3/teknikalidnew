# PRD: prd-2026-11-24-01 — Whale-exclusion returning_anonid (host-KPI satu-pintu dgn actor-blocklist)

Date: 2026-11-23 | Project: teknikalidnew | Status: spec_ready | Author: Product Agent nightly buffer-keeper 23 Nov (gate: buffer teknikal 2 < 3)
Tree basis riset: teknikalidnew main lokal @e9e0264 23 Nov 22:0x (HEAD malam; src/lib/actor-blocklist.ts verified utuh, BLOCKED_ACTORS 12 UUID incl 1d510b06). Riset READ-ONLY: 0 write DB, 0 sentuh repo.
Origin: idea-2026-11-23-1 (backlog; turunan verdict ops-2026-11-22-03 + jebakan-4 CTO-WEEKEND-SORE-1122: "whale isBot=false masuk angka kanonik selama ini")

## Problem (SQL asli 23 Nov 22:4x WIB, docker exec teknikalidnew-db-1, read-only)
returning_anonid_pct kanonik (kpi.json 07:05, kanon prd-2026-11-11-02) TIDAK memakai actor-blocklist SATU-PINTU (src/lib/actor-blocklist.ts, ops-2026-11-11-01 opsi-B CEO): 5 bot-whale isBot=false aktif 7d masih masuk numerator+denominator.
- Kanonik kini: 17/186 = 9,1% (label >=8% TARGET-HIT H-2)
- Human-murni (exclude 8 prefix whale ops-22-03): 13/181 = 7,2% (MERAH, deadline 25-Nov)
- 4/17 numerator (23,5%) = whale: 1d510b06 (175 PV/7 hari/10 IP, UA CDP 'Android 10; K' — SUDAH diblokir aplikasi 19 Nov tapi TETAP masuk host-KPI), 5c4a72d6 (38 PV/3 hari, X11-Linux), e4b417c3 (27 PV/3 hari/5 IP), 46543ccc (6 PV/2 hari)
- DUA DUNIA: funnel-v2 + retention.service pakai guardActorSql(); teknikalid_northstar_kpi.py L106-113 hanya filter isBot=false + qa-% + admin. Angka North Star #1 yang dipakai owner/CEO menilai deadline 25-Nov = terkontaminasi.

## Solusi (host-only, ±15-20 baris, 0 deploy 0 commit repo — kelas "instrumen bukan fitur", preseden ceo-decisions 2011)
1. ~/.hermes/scripts/teknikalid_northstar_kpi.py: tambah STICKY.returning_anonid_human_pct — basis sama dgn returning_anonid_pct PLUS exclusion: (a) parse BLOCKED_ACTORS dari src/lib/actor-blocklist.ts repo (regex UUID dalam array), (b) WHALE_PREFIXES konstanta lokal 8-prefix ops-2026-11-22-03 (prefix-match: cluster CDP ganti-ganti UUID). JANGAN hapus returning_anonid_pct lama (baseline komparatif + note basis) — pola prd-11-11-02 (IP vs anonId).
2. Fail-soft guard: parse gagal (repo pindah/regex miss) -> fallback konstanta UUID lokal + meta.note warning; JANGAN crash pipeline KPI 07:05.
3. teknikalid_page.py (dashboard :8790): kartu North Star tampilkan human_pct + label basis (opsional, 1 kartu).
4. Keputusan switch kanon target 8% apples-to-apples = CEO (bukan PRD ini).

## Acceptance Criteria (tertestable)
- AC1: kpi.json run berikutnya memuat returning_anonid_human_pct; returning_anonid_pct lama TETAP ada dgn note basis ditambah "incl whale — lihat human_pct".
- AC2: Replay SQL manual window-7d == angka script EXACT (toleransi 0,1pp); baseline 23 Nov 22:4x: 13/181 = 7,2% (kanonik 17/186 = 9,1%).
- AC3: Host-only: 0 commit repo teknikalidnew, 0 docker rebuild, 0 DB write (slot SRE Rabu 09:30 ATAU CTO pagi; CEO dispatch).
- AC4: Fail-soft AC: simulasikan repo path salah -> script exit-0 tetap, human_pct terhitung dari fallback, warning ada di meta.note.
- AC5: Baseline + keputusan tercatat: entry backlog idea-2026-11-23-1 berisi 9,1-vs-7,2 + 4/17 numerator; note "switch kanon = keputusan CEO sebelum deadline 25-Nov".

## Metadata deterministik v2
- target_files: ~/.hermes/scripts/teknikalid_northstar_kpi.py; ~/.hermes/scripts/teknikalid_page.py (kartu, opsional)
- db_migrations: false
- dependencies: docker exec teknikalidnew-db-1 psql (read-only); src/lib/actor-blocklist.ts (parse BLOCKED_ACTORS); kpi.json cache
- risk: low (host-only; basis target 8% berubah makna -> eksplisit label, keputusan switch di CEO)
- estimate_tool_calls: 8
- impact: 5 (North Star #1 + deadline H-2) · effort: 1

## Decisions
- Rejected: overwrite definisi returning_anonid_pct langsung — mengubah makna angka tengah deadline tanpa ACK = pelanggaran honesty; pola benar = field baru + label (preseden prd-11-11-02).
- Rejected: pindahkan daftar whale ke file konfigurasi bersama repo-app — menyentuh repo saat freeze + 2 penulis = risiko drift baru; host parse satu file existing lebih murah.
- Rejected: hapus PV whale dari DB — histori utuh by-design (kontrak actor-blocklist: "replay filter yang menangani").

## Rollback
Host-script: git tidak relevan (file ~/.hermes/scripts) — backup .bak sebelum patch; revert = salin balik. 0 efek DB/repo.

## QA Plan
Pembangun != pemeriksa. Sentinel/SRE replay: AC2 SQL manual, AC1 field kpi.json, AC4 fail-soft sim, AC3 grep 0-commit (git status repo bersih).
