# Red-Team Aktivasi teknikal.id — Kenapa Registrasi Tidak Pernah Jadi User Aktif

**Tanggal:** 21 Nov 2026 · **Peran:** Juri produk red-team (read-only) · **Scope:** pengalaman pertama → chat pertama → kembali
**Metode:** data funnel 14 hari dari brief + audit kode `main@b0a10ce` (hanya baca). Setiap klaim kode disertai file + baris.

---

## 0. Vonis Satu Paragraf

**EVER_CHATTED = 0 bukan misteri, bukan soal kualitas AI, dan bukan soal UX halus. Itu output yang *benar* dari desain saat ini.** Di web, chat AI secara struktural **tidak bisa dipakai orang baru**: guest kena tembok "Login dulu + hubungkan Telegram", user yang sudah register kena tembok kedua `NO_BINDING` ("Hubungkan Telegram dulu yuk"). Artinya "3 turn gratis" hanya ada untuk orang yang sudah (1) register, (2) buka /agent, (3) generate token bind, (4) pindah ke aplikasi Telegram, (5) tekan START, (6) balik ke web dan cari lagi saham tadi. Sementara itu UI di 3 tempat menjanjikan **"gratis 3x"** dan **"gratis, tanpa login"**. Kalian tidak punya masalah aktivasi — kalian punya **pintu yang dikunci dari dalam, dengan tulisan "SILAKAN MASUK" di luarnya.** Eval 8.4–8.6/10 tidak relevan sampai ada satu manusia yang lewat pintu itu.

---

## 1. Fakta Kode yang Mengubah Diagnosis (bukan opini)

| # | Fakta | Bukti |
|---|---|---|
| F1 | Guest yang buka panel Uhu langsung dapat gate **AUTH**: input di-disable, copy "Login dulu + hubungkan Telegram", tombol ke `/agent` dan `/auth/signin`. | [uhu-chat-panel.tsx L271-296](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/components/uhu/uhu-chat-panel.tsx#L271-L296), [uhu-provider.tsx L498-501](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/components/uhu/uhu-provider.tsx#L498-L501) |
| F2 | User **sudah login** tapi belum bind Telegram → upstream 409 → gate **NO_BINDING** "Hubungkan Telegram di /agent". Web chat = Telegram-gated juga. | [api/uhu/route.ts L57-70, L120-121](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/app/api/uhu/route.ts#L57-L121), [uhu-chat-panel.tsx L297-313](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/components/uhu/uhu-chat-panel.tsx#L297-L313) |
| F3 | Halaman /agent sendiri mengonfirmasi: "Daftar akun gratis… lalu klik Hubungkan Telegram. Anda langsung mendapat 3 kuota" dan "Seluruh interaksi tanya-jawab… 100% melalui Telegram". | [agent/page.tsx ~L198-206](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/app/(public)/agent/page.tsx#L195-L210) |
| F4 | Janji palsu di UI: stock page "🤖 Tanya AI soal X · gratis 3x →" dan kartu "Tanya AI Gratis — 3x gratis" → klik → tembok F1. SEO block headline **"Tanya AI — gratis, tanpa login"** → guest dilempar ke `/agent` (halaman jualan Telegram + pricing). | [stocks/[ticker]/page.tsx L861-869](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/app/(public)/stocks/[ticker]/page.tsx#L861-L869), [ask-ai-cta.tsx L16-28](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/components/seo/ask-ai-cta.tsx#L16-L28), [uhu-provider.tsx L784-816](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/components/uhu/uhu-provider.tsx#L784-L816) |
| F5 | **Backend untuk chat anonim SUDAH ADA**: `/api/ai/stock` menerima request tanpa sesi (rate-limit per IP, 50/hari guest). Yang mengunci adalah frontend Uhu → `/api/uhu` → agentd (wajib binding). Satu-satunya komponen yang memakai `/api/ai/stock` dari web (`AskAiFab`) **tidak di-mount di mana pun** (dead code) — dan itu pun gate login untuk guest. | [api/ai/stock/route.ts L161-175](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/app/api/ai/stock/route.ts#L161-L175), [ask-ai-fab.tsx L180-216](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/components/ai/ask-ai-fab.tsx#L180-L216) |
| F6 | **RISIKO NAMA BOT (verifikasi 5 menit):** semua CTA (37 file) hardcode `@TeknikalidAgentBot`, tapi link bind — satu-satunya jalan membuka web chat bagi user terdaftar — memakai `NEXT_PUBLIC_AGENT_BOT_NAME`, yang di `.env` lokal bernilai **`TeknikalAgentBot`** (tanpa "id"), dan fallback kode juga `TeknikalAgentBot`. Jika prod sama dan dua bot itu berbeda, alur bind mengirim user ke bot yang salah → binding tidak pernah tercatat. | [agent/bind/route.ts L32](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/app/api/agent/bind/route.ts#L32) |
| F7 | Prompt chips AI di stock page disembunyikan di `<details>` **default tertutup** ("💡 Panduan cepat tanya AI") dan, bila dibuka, mengarah ke **Telegram** (bukan web chat). | [stocks/[ticker]/page.tsx L870-882](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/app/(public)/stocks/[ticker]/page.tsx#L870-L882), [stock-ai-prompt-chips.tsx L51](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/components/stock/stock-ai-prompt-chips.tsx#L51) |
| F8 | Home hero menjual "Chart profesional, 9 indikator, screener" — **nol kata soal AI**. Kalimat "Belum tahu cari apa?" **menggantung tanpa lanjutan** (tombol AI-nya sudah dihapus, kalimatnya ketinggalan). Tombol "**Ikuti Channel Telegram**" ternyata membuka **bot** (`?start=kopi_homehero`), bukan channel → ekspektasi dikhianati. | [(public)/page.tsx ~L330-372](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/app/(public)/page.tsx#L330-L372) |
| F9 | Motif registrasi = **buka konten yang digate**, bukan AI: kuota guest 3 saham/hari + `LoginGate` "Rencana Trading". Setelah register → `/auth/complete-profile` (isi username) → kembali. AI tidak pernah diperkenalkan di jalur ini. | [guest-quota.ts L17](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/lib/guest-quota.ts#L17), [guest-overlimit-banner.tsx L82-108](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/components/ui/guest-overlimit-banner.tsx#L82-L108), [register/page.tsx L91-95](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/app/auth/register/page.tsx#L91-L95) |
| F10 | Satu produk, **lima nama**: "Tanya AI", "Uhu", "Bot Agent", "TeknikalAgent", "Agent Teknikal.id". Satu guest stock page punya **≥8 pintu AI/Telegram** dengan **3 tujuan berbeda** (panel Uhu yang terkunci, deep-link Telegram, halaman /agent). | stock page: Uhu row, chips, GuestInlineUpsell, kartu "Tanya AI Gratis", Pantau via Telegram, BouncerHook, OverlimitBanner, UhuFab, CTA Telegram pasca-FAQ |
| F11 | Tim sudah tahu sejak 12 Nov: "replay 12 Nov = 0 match jujur (belum ada web visitor yang start bot)". 9 hari kemudian, keputusan desain belum berubah. | [admin/funnel-v2/route.ts L75-80](file:///Users/nicholasandriansurjadi/Documents/teknikalidnew/src/app/api/admin/funnel-v2/route.ts#L75-L80) |
| F12 | Ada **135 anotasi "owner DD Okt/Nov"** di `src/`. Produk ini dioptimasi untuk satu orang yang memakainya setiap hari: owner. Owner sudah ter-bind Telegram, jadi owner **tidak pernah melihat tembok F1/F2**. Itu sebabnya tembok ini bertahan 2+ minggu. | `grep -rho "owner [0-9]* (Okt\|Nov)" src \| wc -l` = 135 |

> [!IMPORTANT]
> Implikasi F1+F2+F5: perbaikan nomor satu bukan "redesign", tapi **membuka gembok yang sudah ada kuncinya**. Endpoint anonim ada; yang hilang adalah keputusan untuk mengizinkan orang asing bicara dengan AI sebelum menyerahkan identitas.

---

## 2. Integritas Data — Bereskan Ini Dulu, atau Semua Metrik Bohong

1. **Angka tidak konsisten.** "Register 1–3/hari" × 14 hari = 14–42 akun, tapi kohort retensi hanya "5 user non-owner". Salah satu benar: (a) mayoritas registrasi adalah owner/QA/test, atau (b) ada akun palsu/spam, atau (c) kohort dihitung di jendela berbeda. **Sebelum (a)/(b)/(c) jelas, "register 1–3/hari" tidak boleh dipakai di laporan mana pun.**
2. **Kontaminasi QA 100%.** 377 log = QA battery. Tanpa flag `is_internal` (email owner/QA, IP kantor, anon_id battery, user-agent headless), semua metrik chat akan positif palsu begitu battery jalan lagi.
3. **Rasio registrasi terlalu tinggi untuk situs asing.** 1–3 register dari ~100 *views* (bukan UV) = 1–3%/view; per UV bisa 3–8%. Itu jauh di atas wajar untuk orang asing yang datang dari Google tanpa nilai yang terlihat. Curigai bot/spam atau akun internal.

**Cara mengukur dalam 7 hari:**
- Hari 1: export semua `User` 14 hari terakhir → kolom: email domain, `createdAt`, provider (credentials/google), jumlah pageview sebelum register, jumlah pageview setelah register, apakah pernah login ulang. Tandai internal secara manual. Target output: satu angka jujur "registrasi manusia eksternal / 14 hari".
- Hari 1: tambahkan daftar eksklusi (email + anon_id + IP) di satu tempat dan pakai di semua query funnel.
- Kriteria: jika >50% registrasi ternyata internal/spam → masalah utamamu adalah **akuisisi**, bukan aktivasi, dan prioritas bergeser.

---

## 3. Jawaban Pertanyaan 1 — Detik 0–60 per Entry Point

### Vonis umum
Di **semua** entry point, yang hilang di 60 detik pertama adalah **satu jawaban AI yang benar-benar diterima pengunjung**. Tidak ada entry point yang memungkinkan orang baru mendapat jawaban AI tanpa membuat akun **dan** memasang aplikasi lain. Time-to-first-answer untuk orang asing saat ini = **∞ untuk ~semua pengunjung**, dan ~5–10 menit lintas 2 aplikasi bagi segelintir yang paling gigih.

### 3a. Organic → stock page (`/stocks/BBCA`, `/saham/BBCA/kenapa-turun-hari-ini`)
| Detik | Yang terjadi | Yang hilang |
|---|---|---|
| 0–5 | Pengunjung datang dengan pertanyaan spesifik dari Google ("BBCA kenapa turun", "target BBCA"). Melihat harga, skor 0,00–1,00, Quick Verdict. | Jawaban satu kalimat atas **pertanyaan di query Google mereka**, dalam bahasa manusia. |
| 5–20 | Mobile: Rencana Trading muncul pertama (jika masih dalam kuota 3 saham); di bawahnya satu baris `text-xs` "🤖 Tanya AI soal BBCA · gratis 3x →". Desktop: baris itu di kolom kanan, sejajar dengan skor. | AI tampil sebagai **tautan kecil**, bukan sebagai pengalaman. Tidak ada contoh jawaban yang terlihat. |
| 20–40 | Jika klik → panel Uhu terbuka → **"Login dulu + hubungkan Telegram"** + input disabled. | Janji "gratis 3x" dilanggar dalam 1 klik. Ini titik trust-collapse terbesar di produk. |
| 40–60 | Pilihan: pergi ke /agent (halaman jualan bot + pricing), atau signin (padahal dia belum punya akun), atau tutup. | Tidak ada jalan pulang ke konteks BBCA setelah register (FASE-B `?next=` masih "defer"). |

Halaman `/saham/[ticker]/kenapa-*-hari-ini` lebih parah: satu-satunya CTA di kotak kesimpulan adalah "Alert BBCA di Telegram" — **tidak ada AI sama sekali** di halaman yang intentnya paling "conversational" ("kenapa?").

**Cara mengukur dalam 7 hari:** pasang event impresi (IntersectionObserver ≥50% terlihat ≥1 detik) untuk elemen `agent_deeplink_compact` dan `tg_tanya_agent_card`; hitung `impresi → klik → gate_shown → jawaban_diterima` per entry referrer. Hari 1 saja sudah cukup untuk melihat di tahap mana 100% hilang (prediksi: di `gate_shown`).

### 3b. Direct (ketik domain / bio Threads / bookmark)
- Pengunjung direct didominasi **owner, QA, dan orang yang sudah kenal** — keluarkan dulu dari analisis (lihat §2).
- Yang tersisa mendarat di `/` (237v): hero "Analisa Saham IDX Tanpa Nebak-Nebak" + chart/indikator/screener. **AI — produk inti — tidak disebut.** "Belum tahu cari apa?" menggantung. Tombol "Ikuti Channel Telegram" membawa ke bot, bukan channel.
- 237 → 98 (/stocks) = ~59% drop di klik pertama. Pengunjung yang lanjut pun masuk ke tabel/screener, bukan AI.
- **Yang hilang:** satu kalimat yang mengatakan apa yang bisa dilakukan AI untuk saya **hari ini**, dan satu kotak input yang langsung menjawab.

**Cara mengukur dalam 7 hari:** 5 tes "lorong" (teman/keluarga yang pernah beli saham, bukan tim): tampilkan home 10 detik, tutup, tanya "Situs ini bisa apa?". Jika <2/5 menyebut "tanya AI" → hipotesis (a) terkonfirmasi untuk home. Gratis, 1 jam.

### 3c. Google (non-ticker: artikel berita/akademi/landing SEO tematik)
- Blok SEO `AskAiCta` berjudul **"Tanya AI — gratis, tanpa login"** → tombol guest **"Tanya langsung di Telegram AI — gratis 3x"** → `/agent`. Tiga klaim dalam satu kartu, dua di antaranya salah (tanpa login ❌, langsung ❌).
- 15+ landing screener tematik (`/saham-oversold`, `/saham-golden-cross`, dst.) semua CTA-nya `t.me/...?start=web_screener_tematik` — Telegram sebagai langkah pertama.
- "Artikel Terkait" 0 klik/7 hari = konfirmasi bahwa pengunjung SEO tidak scroll ke bawah halaman dan tidak punya alasan untuk lanjut. **Itu bukan data placement; itu data "tidak ada yang sampai sana".**

**Cara mengukur dalam 7 hari:** ambil 50 query teratas Search Console (gratis) → klasifikasikan manual: *cek angka* (harga/target/dividen), *penjelasan* (kenapa naik/turun), *belajar* (apa itu RSI). Jika "penjelasan" ≥30% → ada demand percakapan yang sedang kalian buang ke Telegram.

### 3d. Threads (social, mobile in-app browser)
- Datang via **WebView in-app Threads/Instagram**. Tiga jebakan teknis:
  1. **"Daftar dengan Google" berisiko gagal di WebView embedded** (Google memblokir OAuth di user-agent embedded — `disallowed_useragent`). Tombol register paling atas adalah tombol yang paling mungkin gagal di channel ini.
  2. `localStorage` (anon id, kuota guest, `eng_anon` untuk jembatan `__a_<hex>` ke bot) **terisolasi di WebView** → identitas putus saat user pindah ke Safari/Chrome atau Telegram.
  3. Link `t.me` dari WebView sering membuka halaman perantara t.me, bukan langsung aplikasi.
- Pengunjung Threads datang karena **konten/opini** (persona owner), intentnya "ingin tahu lebih", bukan "ingin cek ticker X" → mereka butuh jawaban yang menyenangkan dalam 1 tap, bukan tabel.

**Cara mengukur dalam 7 hari:** buka link teknikal.id dari post Threads di HP sendiri (iOS + Android), coba register via Google dan klik CTA Telegram; rekam layar. 15 menit. Bersamaan, segmentasikan pageview per user-agent `Instagram|Barcelona|Threads` → bandingkan bounce & register vs browser biasa.

---

## 4. Jawaban Pertanyaan 2 — Ranking Hipotesis "Kenapa 0 Orang Pernah Chat"

| Rank | Hipotesis | Keyakinan | Kenapa |
|---|---|---|---|
| **1** | **(e) Tembok struktural: web chat mustahil dipakai tanpa register + bind Telegram** | **~95% (deterministik dari kode)** | F1, F2, F3. Ini bukan "friksi", ini **nol kemungkinan**. Selama tembok ini ada, hipotesis lain **tidak bisa diuji** karena tidak ada manusia yang bisa mencapai tahap "melihat jawaban". |
| **2** | **(d) Friksi Telegram-first** (untuk yang klik CTA t.me) | Tinggi | F11: 0 web visitor start bot per 12 Nov. Desktop mayoritas tidak punya Telegram Desktop login; WebView memutus jembatan identitas; F6 bisa membuat bind gagal total. Orang asing tidak memberi akun Telegram ke bot tak dikenal tanpa alasan. |
| **3** | **(a) AI tidak terlihat** | Tinggi, tapi sekunder | F7, F8, F10: home tanpa kata AI, chips tersembunyi, baris `text-xs`, UhuFab muncul setelah 2,5 detik dan *mengalah* ke GuestSellModal. Tapi meski 100% terlihat, (1) tetap memblokir. |
| **4** | **(b) Terlihat tapi value tidak jelas** | Sedang | "Tanya AI soal BBCA" = fitur, bukan hasil. Tidak ada contoh jawaban nyata di halaman. Lima nama untuk satu hal (F10) mengaburkan apa yang ditawarkan. |
| **5** | **(c) Salah target audiens** | Belum bisa dinilai | Kalian **tidak berhak** menyimpulkan "audiens salah" ketika tidak ada satu pun anggota audiens yang diizinkan mencoba. Ini hipotesis terakhir yang boleh disentuh. |
| **6** | **(e2) Registrant bukan manusia berniat** (internal/spam/bot) | Sedang | §2: inkonsistensi 14–42 vs 5, rasio register terlalu tinggi. |

### Cara menguji masing-masing dalam 7 hari, tanpa budget

**H1 — Tembok struktural (Hari 1–7)**
- **Intervensi:** izinkan guest **3 jawaban di web tanpa login & tanpa Telegram** di stock page (jalur cepat: arahkan Uhu guest ke `/api/ai/stock` yang sudah anonim; jalur ideal: mode anon di agentd untuk webchat). Pertahankan rate-limit IP yang ada.
- **Metrik:** jumlah anon_id eksternal unik yang menerima ≥1 jawaban AI.
- **Kriteria (rule of three):** dengan ~300 eksposur guest stock page/minggu, **0 chatter setelah ≥300 eksposur** berarti tingkat sebenarnya <1% (95% CI) → tembok bukan satu-satunya masalah, lanjut ke H3/H4. **≥5 chatter eksternal** → H1 terkonfirmasi sebagai penyebab utama; EVER_CHATTED pertama kali > 0 dalam sejarah produk.

**H2 — Friksi Telegram (Hari 1–3, pasif)**
- Hitung klik `a[href*='t.me/Teknikalid']` (sudah ditangkap `engagement-instrument`) per device vs `/start` di bot yang membawa suffix `__a_<hex>`.
- Klik >0, start = 0 → kebocoran di handoff (device/WebView/nama bot). Klik = 0 → masalahnya di atasnya (visibilitas/value).
- **Wajib hari ini:** cek nama bot di prod (F6): `echo $NEXT_PUBLIC_AGENT_BOT_NAME` di container prod, lalu tes manual alur bind dengan akun baru. 5 menit.

**H3 — Visibilitas (Hari 1–7)**
- Event impresi untuk setiap pintu AI (lihat §3a). Jika elemen AI utama terlihat di <50% sesi stock page → H3 terkonfirmasi.
- 5 tes lorong: "Tunjukkan di mana kamu bisa tanya AI" — ukur detik sampai menunjuk. >10 detik = gagal.

**H4 — Value tidak jelas (Hari 4–7, setelah H1 dibuka)**
- Pre/post copy pada trigger yang sama: "Tanya AI soal BBCA" → "BBCA turun 2% — Uhu jelaskan kenapa dalam 3 baris" (berbasis data hari itu). Ukur klik/impresi. Bukan A/B (n terlalu kecil), tapi 3 hari vs 3 hari dengan traffic mix yang sama.

**H5 — Audiens (Hari 1–2, desk research)**
- Klasifikasi 50 query Search Console (§3c) + baca 20 sesi rekaman jika ada (Clarity/Hotjar gratis). Jangan ambil keputusan pivot audiens dari data ini sebelum H1 dibuka minimal 7 hari.

**H6 — Kualitas registrant (Hari 1)**
- Audit manual §2. Jika ≥50% internal/spam → koreksi semua dashboard sebelum melanjutkan.

---

## 5. Jawaban Pertanyaan 3 — Tiga Perubahan Behavioral Design (B = M × A × P)

Kerangka: perilaku "chat pertama" terjadi bila **Motivasi** (ada pertanyaan nyata), **Ability** (bisa dilakukan sekarang, di sini), dan **Prompt** (pemicu di momen yang tepat) bertemu. Saat ini **Ability = 0** (tembok), **Prompt = lemah** (tautan kecil, salah tujuan), **Motivasi = ada** (orang datang dari Google dengan pertanyaan spesifik). Jadi perbaiki A dulu, lalu P. Jangan sentuh M.

### Perubahan 1 — "Jawaban Nol-Klik": AI menjawab sebelum diminta, di halaman, tanpa akun
**Apa persisnya:**
- Di stock page, **di atas fold mobile**, ganti baris "🤖 Tanya AI soal X · gratis 3x" dengan **kartu jawaban AI yang sudah ter-render**: "Uhu baca BBCA hari ini: [3 baris jawaban yang di-cache harian per ticker]" — dihasilkan server sekali per ticker per hari (biaya ≈ jumlah ticker yang dikunjungi, bukan per visitor).
- Di bawahnya **2 chip follow-up** yang memanggil AI live ("Kalau mau masuk, di harga berapa?" / "Risiko terbesarnya apa?") + input bebas. **3 turn guest tanpa login, tanpa Telegram.**
- Di halaman `/saham/[ticker]/kenapa-*-hari-ini`, kartu ini *adalah* jawaban atas query Google — intent paling cocok di seluruh situs.

**Kenapa (behavioral):** menghapus *ability barrier* sepenuhnya untuk jawaban pertama (zero-effort first value), dan chip follow-up mengubah "harus merumuskan pertanyaan" (beban kognitif tinggi bagi pemula) menjadi "tap". Jawaban pertama juga menjadi **bukti kualitas** yang menggantikan klaim "eval 8.4".

**Prediksi dampak:** eksposur jawaban AI naik dari **0 → ±100% guest stock page views** (~300/minggu). Follow-up tap 3–8% → **~9–24 chat manusia nyata per minggu**. EVER_CHATTED > 0 dalam 48 jam pertama deploy.

**Cara mengukur dalam 7 hari:**
- Event: `ai_card_impression`, `ai_followup_tap`, `ai_turn_completed` (dengan anon_id, referrer, device, is_internal).
- **Sukses:** ≥5 anon_id eksternal dengan ≥1 `ai_turn_completed`. **Gagal:** 0 setelah ≥300 impresi (→ masalahnya value/audiens, lanjut H4/H5).
- Kualitas: baca **setiap** percakapan manusia pertama (tidak akan lebih dari ~50). Catat: pertanyaan apa, apakah jawabannya menjawab, di turn mana mereka berhenti. Ini data paling berharga yang belum pernah kalian punya.

### Perubahan 2 — "Gate di Puncak Nilai": minta akun setelah jawaban ke-3, dengan sesuatu untuk disimpan; Telegram sebagai **pengantar kabar**, bukan pintu masuk
**Apa persisnya:**
- Setelah turn ke-3 (atau saat user men-tap "pasang alert"), tampilkan: **"Simpan analisa BBCA ini + kabari aku kalau harga sentuh Rp X (support yang tadi Uhu sebut)"** → register email-only atau Google (dengan fallback email bila WebView), **percakapan ikut tersimpan**, dan **kembali ke halaman & percakapan yang sama** (FASE-B `?next=` — selesaikan, jangan defer lagi).
- **Baru setelah itu**: "Mau kabarnya masuk Telegram? 1 klik" — opsional, bukan syarat chat.
- Hapus persona probe 💰🚀⚡🎓 dari setelah pesan pertama; inferensikan persona dari pertanyaan, atau tanyakan setelah turn ke-3 bersamaan dengan simpan.

**Kenapa (behavioral):** *Investment* (Hook Model) & *endowment effect* — orang mendaftar untuk **menyimpan sesuatu yang sudah jadi miliknya** (analisa + level harga yang personal), bukan untuk "membuka fitur". Alert harga adalah *external trigger* alami untuk kembali; itulah fungsi Telegram yang benar. Persona probe setelah pesan pertama = menjawab pertanyaan dengan pertanyaan, di momen paling rapuh.

**Prediksi dampak:** 10–25% dari user yang mencapai turn ke-3 akan register (vs registrasi saat ini yang dimotivasi gate konten). Registrant dari jalur ini **definisinya sudah teraktivasi** (sudah 3 turn). Sebagian (perkiraan 20–40%) akan menyambungkan Telegram untuk alert → bot `/start` manusia pertama yang nyata.

**Cara mengukur dalam 7 hari:**
- Event: `chat_gate_shown`, `reg_from_chat`, `alert_created_from_chat`, `tg_bind_after_value`.
- **Sukses:** ≥2 registrasi eksternal yang bersumber dari chat, dan ≥1 dari mereka kembali (web visit atau alert terkirim lalu dibuka) dalam 7 hari.
- Bandingkan D1/D7 return registrant-dari-chat vs registrant-dari-gate-konten (kohort kecil, baca per orang, bukan persentase).

### Perubahan 3 — "Satu Nama, Satu Pintu, Satu Janji yang Benar"
**Apa persisnya:**
- Satu nama di UI untuk AI (pilih **"Tanya AI"** atau **"Uhu"**, bukan keduanya; buang "Bot Agent"/"TeknikalAgent" dari copy guest).
- Per viewport maksimal **1 pintu AI + 1 CTA sekunder**. Di guest stock page, pangkas ≥8 pintu AI/Telegram menjadi: kartu jawaban (Perubahan 1) + satu CTA "Pantau via Telegram" **di bawah** nilai pertama. Matikan BouncerHook, GuestInlineUpsell, dan duplikat CTA pasca-FAQ selama eksperimen.
- **Home hero:** tulis ulang sub-headline agar menyebut nilai AI secara konkret ("Ketik kode saham, dapat penjelasan support, risiko, dan alasan naik/turunnya dalam 10 detik — gratis, tanpa daftar"), ganti kalimat menggantung "Belum tahu cari apa?" dengan **input AI yang berfungsi**, dan ubah label "Ikuti Channel Telegram" agar jujur ("Bot Telegram") atau arahkan benar ke channel.
- Setiap klaim "gratis 3x" / "tanpa login" harus **benar secara teknis** atau dihapus.

**Kenapa (behavioral):** *Hick's law* & *choice overload* — 8 pilihan dengan 3 tujuan berbeda melumpuhkan; **konsistensi nama** membangun model mental ("ini satu asisten yang sama di mana-mana"). Janji yang dilanggar di klik pertama menghancurkan *trust*, dan trust adalah prasyarat absolut untuk produk analisa keuangan.

**Prediksi dampak:** CTR pintu AI utama ≥3× baseline per impresi (baseline diukur hari 1 sebelum perubahan); bounce home turun karena ada aksi bernilai di layar pertama. Efek sekunder: keluhan "dijanjikan gratis tapi disuruh daftar" (yang saat ini tidak terukur karena orang langsung pergi) hilang.

**Cara mengukur dalam 7 hari:**
- Hari 1: baseline impresi & klik per pintu (event dari §3a). Hari 2: deploy konsolidasi. Hari 2–7: bandingkan klik/impresi pintu tunggal vs total klik semua pintu lama.
- Home: % sesi `/` yang menghasilkan `ai_turn_completed` atau navigasi ke stock page dalam 60 detik. Target: >0 untuk AI (saat ini 0 secara struktural).
- 5 tes lorong ulang (§3b) pada hari 7: ≥4/5 menyebut "tanya AI" → lulus.

---

## 6. Jawaban Pertanyaan 4 — Apakah Funneling Semua CTA ke Telegram Sebuah Kesalahan?

### Vonis: **Ya — sebagai sentuhan pertama, ini kesalahan strategis. Sebagai saluran retensi, ini keputusan yang benar yang diletakkan di tempat yang salah.**

**Bukti:**
- 0 web visitor yang start bot (F11), 0 manusia di 377 log, 37 file hardcode t.me, web chat pun digate Telegram (F2). Seluruh produk punya **satu titik kegagalan tunggal**: kesediaan orang asing untuk pindah aplikasi dan memberi akun Telegram ke bot yang belum pernah memberinya apa pun.
- Setiap hop ke Telegram **membuang konteks**: ticker yang sedang dilihat, pertanyaan yang sedang terpikir, kuota guest, anon_id (putus total dari WebView Threads), sesi login web.
- Desktop: mayoritas pengguna desktop tidak punya Telegram Desktop yang login → `t.me` = halaman perantara → dead end.
- Risiko platform: THREAT-MODEL kalian sendiri menulis "banned TG = produk mati". Mengapa menaruh **100% aktivasi** di atas risiko yang kalian sendiri sebut fatal?

### Aturan keputusan: "Telegram adalah tempat untuk **kembali**, bukan tempat untuk **mulai**."

| Situasi | Saluran tepat | Alasan |
|---|---|---|
| Kunjungan pertama, belum pernah dapat jawaban | **Web chat** | Ability tertinggi; konteks (ticker, chart) ada di layar; nol pindah aplikasi. |
| Datang dari Google dengan pertanyaan spesifik ticker | **Web chat** (jawaban nol-klik) | Intent sudah ada; jawab sekarang atau kehilangan selamanya. |
| Desktop | **Web chat** | Telegram Desktop jarang terpasang/login. |
| In-app browser (Threads/IG/FB) | **Web chat** | OAuth & deep-link rapuh, storage terisolasi. |
| Sudah dapat ≥1–3 jawaban bernilai, ingin dipantau | **Telegram** (alert harga, ringkasan sore) | Push notification = external trigger untuk kembali; nilai sudah terbukti → motivasi cukup untuk pindah aplikasi. |
| User kembali, sudah ter-bind, mobile | Telegram atau web — biarkan user memilih | Kebiasaan sudah terbentuk; jangan paksa. |
| Komunitas trader yang memang hidup di Telegram (rujukan dari grup) | Telegram boleh langsung | Tapi itu bukan traffic kalian saat ini (traffic = organic web). |

**Cara mengukur dalam 7 hari:**
- Ubah urutan (bukan hapus Telegram): selama 7 hari, CTA Telegram hanya muncul **setelah** `ai_turn_completed ≥ 1`. Bandingkan jumlah bot `/start` manusia (suffix `__a_`, non-internal) minggu ini vs minggu lalu (= 0).
- Prediksi: bot `/start` naik dari 0 → ≥1–3, karena yang datang ke Telegram kini sudah punya alasan. Jika tetap 0 sementara web chat >5 → Telegram memang bukan saluran audiens ini; jadikan opsional permanen.

---

## 7. Jawaban Pertanyaan 5 — Definisi "Activated User" yang Jujur

### Masalah definisi saat ini
"Register" dan "EVER_CHATTED" sama-sama **bukan** aktivasi: register dimotivasi gate konten (F9), dan EVER_CHATTED tanpa eksklusi internal akan terisi QA battery. Funnel-v2 (`datang/paham/simpan/balik7/habit`) tidak memuat satu pun langkah yang menyentuh produk inti (AI).

### Definisi yang diusulkan

> **Activated (A1)** = manusia **eksternal** (lolos daftar eksklusi internal/QA/bot) yang dalam **24 jam sejak kunjungan pertama** menerima **≥2 jawaban AI** tentang **ticker yang ia pilih atau sedang ia lihat**, **dan** melakukan **satu aksi lanjutan berbasis jawaban** (turn follow-up yang ia ketik/tap sendiri, simpan analisa, atau pasang alert dari level yang disebut AI).

> **Habit (A2)** = user A1 yang **mengajukan pertanyaan AI lagi di hari kalender berbeda** dalam 7 hari (web atau Telegram — saluran tidak penting, perilaku yang penting).

Kenapa begini:
- **"≥2 jawaban + aksi lanjutan"** memisahkan rasa penasaran (1 klik chip) dari nilai yang dirasakan (dia menindaklanjuti).
- **Tidak mensyaratkan akun.** Akun adalah alat penyimpan, bukan bukti nilai. Mensyaratkan akun untuk aktivasi = mengulang kesalahan yang sedang kalian bayar.
- **Saluran-agnostik.** Web atau Telegram, keduanya dihitung — agar tim berhenti memperjuangkan saluran dan mulai memperjuangkan perilaku.

### Metrik pendukung (leading indicators), urut funnel
1. **First Answer Rate (FAR)** = % pengunjung eksternal stock page yang menerima ≥1 jawaban AI. *Saat ini: 0% secara struktural.*
2. **Follow-up Rate** = % penerima jawaban pertama yang melakukan turn ke-2.
3. **A1 rate** per entry referrer (organic stock / direct / google non-ticker / threads).
4. **A2 rate** (7 hari).
5. Registrasi **hanya** dilaporkan sebagai *"registrasi dari chat"* vs *"registrasi dari gate konten"* — tidak pernah sebagai satu angka.

**Cara mengukur dalam 7 hari:** satu query/dashboard dengan empat angka (FAR, follow-up, A1, A2) dan daftar eksklusi diterapkan. Dengan n kecil, laporkan **jumlah absolut + daftar anon_id**, bukan persentase. Target minggu pertama yang realistis dan jujur: **FAR > 0, A1 ≥ 3 orang, A2 ≥ 1 orang.** Itu akan menjadi angka terbaik dalam sejarah produk ini.

---

## 8. Jawaban Pertanyaan 6 — STOP Sekarang Juga

| # | STOP | Kenapa | Cara memverifikasi berhenti (7 hari) |
|---|---|---|---|
| 1 | **Stop menampilkan "gratis 3x" dan "gratis, tanpa login"** selama itu tidak benar. Hari ini: buka gerbangnya, atau hapus kalimatnya. | Pelanggaran janji di klik pertama = racun trust di produk keuangan. Juga berpotensi masalah klaim konsumen. | `grep -rn "gratis 3x\|tanpa login" src` hanya mengembalikan copy yang benar secara teknis. |
| 2 | **Stop menjadikan Telegram syarat untuk chat** (web maupun bot sebagai sentuhan pertama). | F1, F2, F11. Single point of failure untuk seluruh aktivasi. | Guest bisa menerima jawaban AI di web tanpa login & tanpa bind (tes manual incognito). |
| 3 | **Stop menambah CTA Telegram baru.** Freeze di 37 file; tidak ada t.me baru sampai A1 > 0. | Menambah pintu ke ruangan kosong tidak mengisi ruangan. | Diff mingguan: jumlah file berisi `t.me/TeknikalidAgentBot` tidak bertambah. |
| 4 | **Stop eksperimen placement/konten di bagian bawah halaman** ("Artikel Terkait", dsb.) dan **stop menyebut 0 klik sebagai "hasil eksperimen"**. | Dengan ~700 views/minggu, eksperimen placement tidak punya daya statistik. 0 klik = "tidak ada yang sampai sana", bukan "variasi kalah". | Backlog minggu ini: 0 item placement/SEO-widget baru; 100% kapasitas ke pintu AI. |
| 5 | **Stop memperlakukan skor eval 8.4–8.6 sebagai progres produk** dan stop menambah QA battery. | 0 manusia. Kualitas yang tidak pernah dialami siapa pun bernilai nol. Battery juga mencemari log. | Laporan mingguan memuat FAR/A1/A2 di baris pertama; skor eval pindah ke lampiran. Battery berjalan dengan flag `is_internal`. |
| 6 | **Stop melaporkan "register/hari" sebagai metrik sukses.** | F9 + §2: motif register = buka trading plan; angka tidak konsisten dengan kohort 5 user. | Dashboard memisahkan "reg dari chat" vs "reg dari gate konten", dengan eksklusi internal. |
| 7 | **Stop persona probe 💰🚀⚡🎓 setelah pesan pertama.** | Menjawab pertanyaan dengan pertanyaan di momen paling rapuh. Inferensikan dari isi pertanyaan atau tanya setelah turn ke-3. | Log percakapan manusia: turn pertama selalu jawaban substantif. |
| 8 | **Stop memakai lima nama untuk satu produk.** | Model mental terpecah; user tidak tahu "Uhu", "Bot Agent", dan "Tanya AI" adalah hal yang sama. | `grep` copy guest-facing: satu nama saja. |
| 9 | **Stop men-desain dari sudut pandang owner yang sudah ter-bind.** Owner wajib menjalani first-run sebagai orang asing (incognito, HP tanpa Telegram, dari WebView Threads) **sebelum** setiap rilis yang menyentuh funnel. | F12: 135 anotasi "owner …". Owner tidak pernah melihat tembok F1/F2 — itulah sebabnya tembok itu bertahan. | Checklist rilis memuat "tes incognito + tanpa Telegram + WebView" dengan rekaman layar. |
| 10 | **Stop menunda FASE-B return-to-context (`?next=`).** | Tiap register/login saat ini membuang user dari ticker & percakapan yang membuatnya mendaftar. | Register dari stock page BBCA kembali ke `/stocks/BBCA` dengan percakapan utuh (tes manual). |

---

## 9. Rencana 7 Hari (Urut Ketergantungan)

| Hari | Aksi | Output terukur |
|---|---|---|
| **H0 (hari ini, <1 jam)** | Cek nama bot prod (F6) & tes bind dengan akun baru. Hapus/benarkan copy "gratis 3x"/"tanpa login". Bangun daftar eksklusi internal. | Konfirmasi bind berfungsi atau bug ditemukan; copy jujur; daftar eksklusi. |
| **H1** | Audit registrasi 14 hari (§2). Pasang event impresi untuk semua pintu AI. Rekam baseline. 5 tes lorong home. | Angka registrasi eksternal jujur; baseline impresi/klik; skor tes lorong (x/5). |
| **H2** | Deploy Perubahan 1 (guest 3 turn di web via jalur anonim + kartu jawaban nol-klik di stock page & halaman "kenapa"). Konsolidasi pintu (Perubahan 3) di stock page. | FAR mulai > 0. |
| **H3** | Tes manual dari WebView Threads (iOS/Android). Mulai baca setiap percakapan manusia. | Daftar bug WebView; log kualitatif percakapan pertama. |
| **H4** | Deploy Perubahan 2 (gate setelah turn ke-3 + simpan + return-to-context; Telegram opsional setelah nilai). Matikan persona probe pasca-pesan-1. | `reg_from_chat`, `alert_created_from_chat` mulai tercatat. |
| **H5** | Rewrite home hero + input AI berfungsi. Klasifikasi 50 query Search Console. | % sesi home → `ai_turn_completed`; peta intent query. |
| **H7** | Review: FAR, follow-up, A1, A2, bot `/start` manusia; 5 tes lorong ulang. Keputusan go/kill per hipotesis (kriteria di §4). | Satu halaman keputusan. Jika A1 = 0 setelah ≥300 eksposur → eskalasi ke H4/H5 (value/audiens), bukan menambah fitur. |

> [!WARNING]
> Jangan menambah fitur AI baru, tool baru, atau memperbaiki skor eval minggu ini. Setiap jam yang dihabiskan untuk itu adalah jam yang membuat produk lebih bagus untuk nol orang. Satu-satunya pertanyaan minggu ini: **"Berapa manusia asing yang menerima jawaban AI dari kami?"** Saat ini jawabannya nol, dan kode menjelaskan persis kenapa.

---

*Laporan ini dibuat read-only. Tidak ada kode yang diubah; tidak ada commit/push. Klaim F6 (nama bot) dan perilaku OAuth di WebView ditandai sebagai "verifikasi" karena bergantung pada konfigurasi prod/perangkat yang tidak diakses dalam audit ini.*
