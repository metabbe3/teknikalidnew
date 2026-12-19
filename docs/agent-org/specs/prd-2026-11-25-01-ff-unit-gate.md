# PRD prd-2026-11-25-01 — FF Unit-Gate (lembar vs Rupiah) triple-layer

Date: 2026-11-24 (Product Agent nightly) | Org: teknikal.id | Status: spec_ready
Priority: P1 | Pillar: TRUST (+GROWTH via fewer post-publish patches)

## Problem (insiden 4x beruntun, kelas sama)
Foreign flow (FF) = satu-satunya klaim pasar yang TIDAK punya blok data kanonik di prompt generator DAN TIDAK ter-cover penuh replay gate. ForeignFlow DB menyimpan LEMBAR (Decimal(20,2)), nilai Rupiah = derivasi (buy-sell)*close (satu-pintu foreign-flow.util / pasar-live L300-313). Generator LLM menerima angka per-ticker Rupiah TANPA blok FF formal → mengarang/mislabel unit; angka agregat pasar dibuat sendiri (unit lembar salah-label Rp).

Insiden (semua SQL-replay verified):
- qa-2026-11-21-02 (20-21 Nov): FF pasar Rp303,29→269,27 miliar; BBRI/BBCA per-ticker salah.
- qa-2026-11-23-01 (23 Nov): GOTO "Rp2,69 T" = 2,69 MILIAR LEMBAR salah-label; TLKM; MBMA rank-basis tertukar.
- qa-2026-11-24-01 (24 Nov, pending): BRMS arah terbalik net-sell -45,95jt lembar dibaca "net buy Rp14,1 M"; BBCA Rp61,7 M = foreign-SELL bruto salah konteks; excerpt MBMA "net buy terbesar" tanpa basis.
- LIVE 24 Nov (brief-pasar-idx-2026-11-24-ihsg-rebound-bbca, belum ada task QA): "Total net sell asing sepanjang sesi Rp4,1 miliar — relatif kecil" → replay DB 23-Nov: net -4,14 MILIAR LEMBAR (salah-label Rp, off ~180x) vs nilai riil SUM((buy-sell)*close) = -746,0 miliar Rp. Arah narasi juga salah ("relatif kecil" padahal net sell besar). Insiden ke-4 = bukti kelas belum tertutup.

CTO note 23 Nov sudah mengusulkan dispatch ini ("generator perlu gate unit (lembar vs rupiah) di factcheck, usul dispatch besok") — belum pernah dieksekusi.

## Data evidence (query asli, read-only, docker exec teknikalidnew-db-1 psql -U teknikalid -d teknikalid)
1. ForeignFlow sesi 23-Nov: SUM(buy-sell) = -4.135.264.900 LEMBAR = -4,14 miliar lembar; SUM((buy-sell)*close) = -746,0 miliar Rp (JOIN StockPrice same-date). Klaim live "Rp4,1 miliar" = angka lembar miliar salah-label (off ~180x). Sesi 24-Nov: -2,07 miliar lembar vs +66,3 miliar Rp (tanda BISA BERBEDA — polarity lembar≠polarity rupiah, satu lagi mode salah).
2. Net-beli 23-Nov (rupiah): BBCA +174,80 M (klaim live 174,8 EXACT), CUAN +20,98, DEWA +20,83. Net-jual: BMRI -232,07 (live 232,1 EXACT), BBRI -189,57 (189,6), TLKM -142,65 (142,6), GOTO -122,76 (122,8) → generator menyalin per-ticker BAIK saat angka muncul; gagal justru di AGREGAT + unit.
3. Coverage gate: replay_sql_gate.py cuma 2 pola FF market-level ("net buy/sell asing Rp X miliar|triliun" + "akumulasi asing Rp X") via replay_ff() — klaim per-ticker ("BMRI dijual asing Rp232,1 miliar", "asing memborong BBCA Rp174,8 miliar") TIDAK match regex (verified: NO-MATCH pada 3 spesimen live). Promosi per-ticker net-basis TIDAK ada.
4. Prompt: formatMarketContextForPrompt (article-fact-check.ts L247-332) memuat blok IHSG/harga/sinyal/breadth/eventDates kanonik — 0 blok FOREIGN FLOW. Nilai Rupiah FF tersedia satu-pintu dari pasar-live.service getForeignFlows (L290-313, netValue=(buy-sell)*close, already close-matched by date) tapi tidak di-inject.
5. Tabel ForeignFlow: 20.984 rows, MAX(date)=2026-11-24 — data hidup tiap sesi. Schema: foreignBuy/foreignSell Decimal(20,2) LEMBAR (prisma L192-202).

## Root-cause (3 lapis)
A. PROMPT: tidak ada blok "FOREIGN FLOW KANONIK" di DATA PASAR → LLM mengarang agregat + label unit.
B. GATE: replay_sql_gate replay_ff hanya cover klaim pasar-level dgn regex sempit; tanpa replay per-ticker, tanpa deteksi unit-mix (angka ≈ net-lembar miliar ≠ net-rupiah miliar).
C. EKSEKUSI: replay_sql_gate pra-publish tidak DITOLAK pada mismatch non-Rp (klaim "Rp4,1 miliar" lolos karena... cek: klaim 4,1 vs replay -746 → tol max(0,5, 7,46) = |4,1-(-746)| = 750 > 7,46 → SEHARUSNYA gagal. Verifikasi executor pra-publish brief-24 apakah gate dijalankan/mengapa lolos → cek CronLog/AgentJob. Jika gate jalan & lolos = pola regex tak match frasa "net sell asing sepanjang sesi" (beda kata "sepanjang sesi" di antara) — diuji: pattern L40 match "net sell asing sepanjang sesi Rp4,1 miliar" YA match (verified scratch). Maka jalur D harus dijawab implementer: kenapa brief-24 publish tanpa gate exit-2? (jawaban di exec log cron generate-articles).

## Solution (3 lapis, satu task — each AC testable)
Lapis-1 PROMPT (root-fix): blok "FOREIGN FLOW KANONIK" di formatMarketContextForPrompt: net-BUY top-5 + net-SELL top-5 (Rp miliar, SATU PINTU pasar-live netValue) + total pasar net Rupiah + baris DILARANG: "angka lembar dilarang disebut sebagai Rp; agregat net asing WAJIB dari baris Total; tidak ada data = jangan sebut angka".
Lapis-2 GATE: replay_sql_gate.py + 3 pattern per-ticker & unit-mix:
  - "asing (memborong|melepas|dijual|dibeli) TICKER Rp X" → replay per-ticker net Rp (buy-sell)*close (ranking basis) — perlu ticker dari BACKREF/nearest-ticker (pola movement-replay-gate.ts CLAIM_GROUP). Mekanisme: target tiket di 60-char window sebelum klaim (pola movement-replay ts, bukan regex murni).
  - DETEKSI UNIT-MIX: klaim "net ... asing Rp X miliar" dengan |X - net_lembar_miliar| < tol LEMBAR (0,5) DAN |X - net_rp_miliar| > tol Rp → DITOLAK dengan pesan "angka = LEMBAR, salah-label Rupiah" (inilah pola GOTO 2,69 T & brief-24 4,1 M).
  - PROMOSI/EXCLUSIVITY: "(net buy|net sell) (terbesar|tertinggi|terkuat)" + ticker dalam window → replay rank Rupiah; klaim net-basis wajib rangking net (bukan gross-sell mis. BBCA Rp61,7 M).
Lapis-3 EXEC: investigasi jalan-tidaknya gate pra-publish brief-24 (jawab "kenapa lolos") + jika executor tak jalan → wiring gate ke publish path (publish gate exit 2 → publish DITOLAK). Termasuk coverage excerpt (3 kolom body+excerpt+title) pada FF claims.

## Acceptance criteria
1. AC1: Spesimen live brief-24 "Rp4,1 miliar" → selftest replay gate baru menolak dgn pesan unit-mix (exit 2; klaim=4,1 miliar, replay Rp=-746,0, replay lembar=-4,14 miliar — pesan menunjuk dua replay). Selftest 4 spesimen sebelumnya (GOTO Rp2,69 T, BRMS polarity, BMRI per-ticker, BBCA rank-basis) SEMUA ditolak oleh gate baru.
2. AC2: Gate per-ticker: klaim "BBCA net buy terbesar Rp174,8 miliar" PASS (rank-1 net Rp); "BBCA dijual Rp61,7 M net-sell terbesar" DITOLAK (61,7 = gross sell bruto, bukan net; net-sell terbesar = BMRI).
3. AC3: Generator dengan blok FF kanonik: artikel ter-generate sesi terbaru memuat angka FF yang match blok (SQL replay per-ticker EXACT); TIDAK ada angka "Rp" yang berasal dari lembar (spot-check manual + gate).
4. AC4: 0 migrasi DB; 0 perubahan schema; semua query read-only; tsc EXIT-0; build EXIT-0; unit-test gate (selftest fixture) hijau.
5. AC5: DONE-WHEN 7 hari: 0 insiden FF baru kelas unit-mix/polarity/promosi (autoval + Sentinel 22:00 memverifikasi; window bergerak pasca-deploy).

## Out of scope
- Tidak menyentuh ForeignFlow schema (lembar tetap basis simpan — derivasi Rp satu-pintu sudah ada).
- Tidak mengubah sumber sync-foreign / idx_foreign_sync.py.
- Tidak A/B copy narasi (hanya akurasi angka).

## Estimasi teknis
- target_files: src/domains/article/article-fact-check.ts (blok FF kanonik ~40 baris, ambil dari pasar-live/pasar-live.service netValue — TIDAK query baru, reuse service satu-pintu), ~/.hermes/scripts/replay_sql_gate.py (+3 pattern + unit-mix detect + replay per-ticker via window-backref; host-side ~80 baris), (opsional bila wiring diperlukan) src/domains/article/movement-replay-gate.ts / article.service.ts publish path.
- db_migrations: false
- dependencies: pasar-live.service getForeignFlows (existing), docker exec psql (read-only), foreign-flow.util.ts satu-pintu (existing), movement-replay-gate.ts CLAIM_GROUP pattern (existing, untuk window-backref).
- risk: medium (prompt-format change = biaya LLM per artikel naik sedikit; host gate = 0 deploy repo bila hanya replay_sql_gate.py; app-side prompt = 1 build kereta)
- estimate_tool_calls: 35
- effort: 3 | impact: 4
- research_tree: teknikalidnew main lokal @e9e0264 / branch hs/ai-linkify-pasar-1124 @e4681d0 (24 Nov; file fact-check L247-332, pasar-live L290-313, replay_sql_gate.py host 17 Nov v). Deployed image app ffe533064b7d (KONDEKTUR-1123 22:30).

## Why now
- 4 insiden FF beruntun (2 sudah P1-patched, 1 pending, 1 masih live hari ini) + 3 kelas salah (unit-mix, polarity, promosi-basis).
- Mandat CTO 23 Nov eksplisit (belum dieksekusi siapa pun; queue 0 entry kelas ini — verified).
- Pilar TRUST = North Star konten: user membuat keputusan finansial dari angka ini; brief dipatch 3x dalam 4 hari erode trust pembaca setia.
- Kill-switch: kalau insiden baru muncul pasca-7-hari window, eskalasi ke root analysis sync-foreign (bukan gate).
