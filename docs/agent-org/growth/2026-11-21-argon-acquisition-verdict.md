# Verdict 30-Hari Kanal Akuisisi & Aktivasi teknikal.id

**Tanggal:** 21 November 2026  
**Peran:** Senior Acquisition Strategist (Read-Only Audit)  
**Target Periode:** 21 November – 20 Desember 2026 (30 Hari)  
**Kendala Keras:** Bahasa Indonesia (tone *"kamu"*), Rp0 budget marketing (100% dieksekusi agent otomatis), tanpa AI berbayar pihak ketiga, **DILARANG** konten trading-intraday / bandarmologi / gamifikasi paper-trading, tanpa warna purple/indigo.

---

## RINGKASAN EKSEKUTIF (1 HALAMAN)

### Diagnosa Inti: Kita Tidak Punya Masalah Kualitas Produk — Kita Punya "Tembok Berlapis" di Depan Aset Terbaik Kita
1. **Paradoks Utama (Kualitas 8,5/10 vs Pemakai Manusia = 0):** Aset paling unik teknikal.id di tingkat regional adalah **Tanya AI** (mean eval **8,4–8,6/10** dari 3-judge; kompetitor besar seperti Stockbit/IPOT tidak punya AI percakapan, sedangkan pemain lokal INDOSTOCK.AI/PrismaAI/QuantsID hanya screener pasif). Namun dari **377 pesan** di `AiChatLog`, **100% adalah QA battery internal** dan hanya ada **1 sesi manusia anonim (6 Nov)**. Dari seluruh pendaftar baru selama 14 hari terakhir (**1–3 register/hari**: `3,2,2,2,2,1,1,1,1`), **`EVER_CHATTED = 0`**.
2. **Akar Masalah Struktural:** Semua CTA web saat ini memaksa pengunjung keluar ke **`@TeknikalidAgentBot`** atau melewati **dua tembok autentikasi berturut-turut** di web (`AUTH` login wall → `NO_BINDING` Telegram binding wall → tabel harga di `/agent`) *sebelum* manusia pernah merasakan 1 jawaban pun dari Tanya AI. Pengunjung datang untuk melihat data saham (**~100 views/hari, ~38 UV/hari**, dengan **stock page = 25x trafik `/berita`**), tetapi produk utama kita terkunci di balik pindah aplikasi.
3. **Peta Lalu Lintas Saat Ini (Baseline 7–14 Hari):**
   - **On-site captive traffic mendominasi 92,5% navigasi:** Referrer 7 hari menunjukkan `internal 343` + `direct 203` (total 546 dari 590 referrer tercatat), berbanding `google 30` (5,1%) dan `threads 14` (2,4%).
   - **Halaman dengan intensi tertinggi:** `/` (**237 views / 41 UV**), `/stocks` (**98 views / 34 UV**), `/aliran-dana-asing` (**26 views / 6 UV**), `/paper-trading` (**18 views / 18 UV**), `/stocks/BBCA.JK` (**15 views / 7 UV**).
   - **Mesin konten yang salah sasaran:** Seri artikel Analis Pagi/Sore di `/berita` hanya menghasilkan **0–3 views/hari** dan **0 klik dari stock page selama 7 hari**, padahal menyedot sumber daya generasi + gate SQL replay setiap hari.

### Tabel Verdict 30-Hari per Kanal

| Kanal | Verdict 30-Hari | Baseline Kuantitatif | Alasan Strategis Singkat |
| :--- | :---: | :--- | :--- |
| **1. On-Site In-Page Activation (`/`, `/stocks`, 956 `/stocks/[ticker]`)** | **GO (DOUBLE-DOWN #1)** | `/` 237v/41uv, `/stocks` 98v/34uv, stock page **25x** `/berita`, register 1–3/hari tapi `EVER_CHATTED = 0` | 38 UV/hari sudah punya intensi saham tinggi, namun 0% menyentuh Tanya AI karena gate login + wajib bind Telegram di depan. Buka *1–2 free guest chat* langsung di halaman saham. |
| **2. Programmatic SEO 956 Saham SSR & Data Unik (`/aliran-dana-asing`, Dividen)** | **GO (DOUBLE-DOWN #2)** | Referrer Google **30** (7d); GSC **16 klik / 783 tayang / CTR 2% / pos 56,9**; `/aliran-dana-asing` **26v/6uv** (#3 top page) | Google adalah sumber trafik eksternal #1 (2,1x Threads). Posisi 56,9 + 783 tayang butuh injeksi konten Q&A langsung di SSR halaman saham & aliran asing, bukan di `/berita`. |
| **3. Threads (Auto-Post + Reply Bot Live)** | **GO (PIVOT KE REPLY & AI-SHOWCASE)** | Referrer 7d = **14 klik** (#2 eksternal); median **21 views/post (n=200)**; reply bot sudah live | Satu-satunya kanal sosmed yang terbukti mengirim klik di baseline. Pivot isi dari sekadar flash data ke *screenshot/kutipan jawaban Tanya AI* + reply bot kontekstual dengan deep-link `?ask=`. |
| **4. TikTok (Eksperimen 3-Arm: A/B/C)** | **HOLD (FREEZE s/d 3 DES)** | Hari-1: **Arm C (Video+VO) 791 views vs Arm B (Foto) 313 views** (+152%); readout **3 Des** | Arm C punya jangkauan organik tertinggi (37,7x median post Threads), tapi disiplin eksperimen mewajibkan freeze sampai readout 3 Des. |
| **5. Telegram `@TeknikalidAgentBot` & Pulse** | **HOLD (REPOSISI KE HILIR)** | `EVER_CHATTED = 0` (14d); retensi **5/10 user non-owner nol engaged 10 hari**; pulse live 17 Nov | Gagal sebagai gerbang akuisisi dingin (friksi pindah aplikasi + binding = 100% drop-off). Geser dari *top-of-funnel gate* menjadi *retention/alert channel* pasca-chat pertama di web. |
| **6. Instagram (3x/hari Stories-style Flash)** | **NO-GO** | **3x/hari** (~21 post/minggu), tetapi **0 klik** di top referrer 7d | Format stories-style flash tidak membawa klik keluar. Pangkas menjadi 0 usaha khusus (hanya cross-post otomatis Arm C TikTok jika lolos 3 Des). |
| **7. Artikel Analis Pagi/Sore di `/berita`** | **NO-GO (STOP)** | **0–3 views/hari**; klik dari stock page = **0 selama 7 hari** (stock page 25x trafik `/berita`) | *Opportunity cost* tertinggi. Hentikan publikasi artikel mandiri di `/berita`; alihkan output SQL-replay menjadi blok ringkasan SSR & *pre-baked jawaban Tanya AI* di dalam halaman `/stocks/[ticker]`. |

### Keputusan Kunci 30 Hari ke Depan
- **Eksperimen 7 Hari Termurah (Q2):** Cabut gerbang login & Telegram-binding untuk **1 pertanyaan pertama per sesi anonim** di widget web Tanya AI + ubah `StockAiPromptChips` di halaman saham agar membuka jawaban instan di halaman itu juga (bukan melempar ke `t.me/TeknikalidAgentBot`). Target 7 hari: `EVER_CHATTED` manusia riil naik dari **0 → ≥15 sesi unik/7 hari** `[ASUMSI]`.
- **Asymmetric Bet Rp0 (Q3):** **"956 Living AI Analyst Pages"** — setiap hari pasca-EOD, agent otomatis men-generate 1 pertanyaan paling krusial per emiten aktif (berbasis anomali RSI/MACD/aliran dana asing dengan gate SQL replay yang sudah ada) beserta jawaban lengkap Tanya AI, lalu melakukan dua hal sekaligus: (a) me-render jawaban itu sebagai blok SSR `FAQPage` di `/stocks/[ticker]` untuk menangkap long-tail GSC (mengangkat posisi 56,9 → halaman 1–2), dan (b) menjadikannya amunisi Reply Bot Threads dengan tautan langsung yang membuka Tanya AI dalam keadaan sudah terisi konteks saham tersebut.
- **Satu Hal yang Harus Berhenti Hari Ini (Q6):** Berhenti memproduksi **Seri Artikel Analis Pagi/Sore sebagai halaman `/berita` terpisah** (0–3 views/hari, 0 klik dari stock page dalam 7 hari) dan berhenti mengarahkan semua CTA klik pertama ke Telegram sebelum user merasakan Tanya AI di web.

---

## 1. VERDICT KANAL AKUISISI 30 HARI KE DEPAN (GO / NO-GO / HOLD + ALASAN KUANTITATIF)

Urutan prioritas di bawah ini disusun berdasarkan **rasio dampak terhadap friksi** dengan constraint budget Rp0 dan eksekusi 100% oleh agent otomatis.

### A. On-Site Captive Funnel (`/`, `/stocks`, `/stocks/[ticker]`, `/aliran-dana-asing`) → In-Web Tanya AI
- **Verdict:** **GO (DOUBLE-DOWN PRIORITAS #1)**
- **Bukti Kuantitatif Baseline:**
  - Total trafik saat ini **~100 views/hari** (flat 2 minggu) dengan **~38 UV/hari**.
  - Distribusi halaman teratas: `/` (**237 views / 41 UV**), `/stocks` (**98 views / 34 UV**), `/aliran-dana-asing` (**26 views / 6 UV**), `/paper-trading` (**18 views / 18 UV**), `/stocks/BBCA.JK` (**15 views / 7 UV**).
  - Halaman saham memiliki trafik **25x lipat `/berita`**.
  - Referrer 7 hari: `internal 343` dan `direct 203` (total **546 dari 590 referrer = 92,5%**).
  - Konversi registrasi sudah berjalan **1–3 user/hari** (14 hari terakhir: `3,2,2,2,2,1,1,1,1` = **15+ user baru**), tetapi **`EVER_CHATTED = 0`** dari seluruh user baru 14 hari, dan `AiChatLog` hanya mencatat **1 sesi manusia riil (6 Nov)** dari 377 pesan.
- **Alasan Strategis:**
  - Menggandakan trafik top-of-funnel saat konversi aktivasi produk utama = **0%** hanya akan mengalikan angka nol (`100 views × 0% = 0` sama dengan `1.000 views × 0% = 0`).
  - Dengan ~38 UV/hari (~266 UV/minggu `[ASUMSI: 38 UV × 7 hari]`), mengonversi **10% saja** `[ASUMSI]` dari pengunjung yang sudah ada di halaman `/`, `/stocks`, dan `/stocks/[ticker]` untuk mencoba 1 klik prompt Tanya AI di web akan langsung menghasilkan **~26 sesi manusia riil per minggu** `[ASUMSI]` (naik dari baseline 0 sesi dalam 14 hari terakhir).

### B. Programmatic SEO pada 956 Halaman Saham SSR & Halaman Data Unik (`/aliran-dana-asing`, Kalender Dividen)
- **Verdict:** **GO (DOUBLE-DOWN AKUISISI EKSTERNAL #1)**
- **Bukti Kuantitatif Baseline:**
  - Google mengirim **30 kunjungan referrer dalam 7 hari** — kanal akuisisi eksternal terbesar (lebih dari **2,1x lipat** Threads yang mengirim 14 kunjungan).
  - GSC mencatat **16 klik / 783 tayangan / CTR 2,0% / posisi rata-rata 56,9**, dengan tren klik 4 pekan menurun (**26 → 3 → 2 → 1 klik**).
  - Di sisi on-site, `/aliran-dana-asing` adalah halaman #3 terpopuler (**26 views / 6 UV**) dan `/stocks/BBCA.JK` #5 (**15 views / 7 UV**), sedangkan stock page secara agregat menghasilkan **25x trafik `/berita`**.
- **Alasan Strategis:**
  - Tren penurunan klik GSC (`26 → 3 → 2 → 1`) dengan 783 tayangan di posisi rata-rata 56,9 menunjukkan bahwa halaman kita **terindeks dan punya tayangan**, tetapi kalah bersaing pada kueri generik ("harga saham X") melawan portal raksasa, atau kehilangan klik karena halaman artikel harian mengalami *churn*/redirect.
  - Sebaliknya, aset yang tidak dimiliki kompetitor secara terbuka adalah **kombinasi data aliran dana asing per-saham + kalender dividen + jawaban analitis Tanya AI berbasis indikator teknikal** pada 956 halaman SSR. Memperkaya 956 halaman `/stocks/[ticker]` dan `/aliran-dana-asing` dengan blok tanya-jawab spesifik (long-tail intent: *"kenapa asing net sell [TICKER] minggu ini"*, *"support resistance [TICKER] hari ini"*) adalah jalan tercepat mengembalikan tren klik GSC dari 1 klik/minggu kembali ke >25 klik/minggu `[ASUMSI]` tanpa menulis artikel `/berita` terpisah.

### C. Threads (Auto-Post + Reply Bot Live)
- **Verdict:** **GO (DENGAN PIVOT FORMAT: Dari Broadcast Data ke "Bukti Jawaban Tanya AI" + Contextual Deep-Link)**
- **Bukti Kuantitatif Baseline:**
  - Referrer 7 hari dari Threads = **14 kunjungan** (kanal sosial #1 dan satu-satunya kanal sosial yang muncul di daftar referrer; setara **46,7%** dari trafik referrer Google).
  - Volume: **n=200 post** dengan **median 21 views/post** (~4.200 estimasi tayangan kumulatif `[ASUMSI: 200 × 21]`), serta **reply bot sudah live** (biaya operasional Rp0).
- **Alasan Strategis:**
  - Tingkat konversi dari tayangan ke klik saat ini masih sekitar **~0,33%** `[ASUMSI: 14 klik / 4.200 views]` karena post memberikan kesimpulan angka yang selesai dibaca di Threads (sehingga pembaca tidak perlu klik ke web), atau CTA mengarah ke homepage/Telegram yang dingin.
  - Karena infrastruktur posting otomatis dan reply bot sudah berjalan, kita tidak perlu membangun ulang. Cukup ubah *hook* konten: tampilkan **1 pertanyaan tajam retail** tentang saham yang sedang bergerak/asing keluar-masuk + **50% potongan jawaban Tanya AI**, lalu berikan tautan langsung ke `/stocks/[TICKER].JK?ask=1` `[ASUMSI: parameter deep-link auto-open Tanya AI]` agar klik langsung membuka percakapan lanjutan di web.

### D. TikTok (Eksperimen 3-Arm: A News / B Foto / C Video+Voiceover)
- **Verdict:** **HOLD (FREEZE SAMPAI READOUT 3 DESEMBER)**
- **Bukti Kuantitatif Baseline:**
  - Hasil Hari-1 menunjukkan **Arm C (Video + Voiceover) mencapai 791 views vs Arm B (Foto) 313 views** (Arm C unggul **2,53x lipat** atas Arm B, dan **37,7x lipat** dibanding median 21 views/post di Threads).
  - Namun TikTok belum tercatat sebagai referrer di baseline 7 hari (`internal 343, direct 203, google 30, threads 14`), dan aturan eksperimen menetapkan **readout 3 Des, freeze sampai itu**.
- **Alasan Strategis:**
  - Secara top-of-funnel reach, 791 views di hari pertama adalah sinyal distribusi organik paling menjanjikan di luar situs.
  - Namun mengintervensi eksperimen sebelum tanggal **3 Desember** akan merusak disiplin pengujian 3-arm. Oleh karena itu, biarkan agent otomatis menjalankan jadwal 3-arm tanpa perubahan sampai 3 Desember. Pada 3 Desember, jika Arm C unggul konsisten, matikan Arm A & B dan jadikan Arm C mesin video harian dengan CTA verbal di 3 detik terakhir: *"Cek support & tanya AI gratis untuk sahammu di teknikal.id — ketik kode sahamnya."*

### E. Bot Telegram `@TeknikalidAgentBot` & Pulse Re-Activation
- **Verdict:** **HOLD (Sebagai Kanal Akuisisi) / REPOSISI ke Hilir (Kanal Retensi & Alert)**
- **Bukti Kuantitatif Baseline:**
  - Saat ini semua CTA web mengarah ke `@TeknikalidAgentBot`.
  - Hasilnya: dari 1–3 register/hari selama 14 hari terakhir, **`EVER_CHATTED = 0`**, dan retensi menunjukkan **5/10 user non-owner nol engaged selama 10 hari**.
  - Fitur *pulse re-activation* baru live tanggal **17 Nov** (baru berjalan 4 hari pada 21 Nov, belum terbukti).
- **Alasan Strategis:**
  - Telegram adalah kanal **retensi dan pengingat harga (alert)** yang bagus, tetapi **kanal akuisisi pertama yang buruk** untuk pengunjung web anonim. Meminta orang yang baru pertama kali datang ke `/stocks/BBCA.JK` untuk pindah ke Telegram, membuat akun, dan melakukan binding *sebelum* tahu seberapa pintar Tanya AI (8,4–8,6/10) adalah penyebab utama `EVER_CHATTED = 0`.
  - Tahan (HOLD) seluruh ekspansi akuisisi langsung ke Telegram sampai kita mengevaluasi dampak *pulse re-activation* (17 Nov – 1 Des), dan geser posisi Telegram menjadi langkah *kedua* setelah user mendapatkan jawaban pertama dari Tanya AI di browser.

### F. Instagram (3x/Hari Stories-Style Flash)
- **Verdict:** **NO-GO**
- **Bukti Kuantitatif Baseline:**
  - Frekuensi: **3x/hari** (~21 post/minggu).
  - Dampak trafik: **0 kunjungan** tercatat di baseline referrer 7 hari (`internal 343, direct 203, google 30, threads 14`).
- **Alasan Strategis:**
  - Instagram tidak mengizinkan tautan klik aktif di caption feed/reels, dan format *stories-style flash* membuat informasi habis dikonsumsi di tempat tanpa insentif mengetik URL atau membuka bio. Hentikan dedikasi pipeline 3x/hari khusus IG; cukup lakukan *auto-mirroring* 1x/hari dari output video Arm C TikTok (setelah readout 3 Des) jika biayanya 0 detik kerja tambahan.

### G. Seri Artikel Analis Pagi/Sore Harian di `/berita`
- **Verdict:** **NO-GO (STOP)**
- **Bukti Kuantitatif Baseline:**
  - Trafik artikel analis: **0–3 views/hari**.
  - Klik dari halaman saham (stock page) ke artikel analis: **0 selama 7 hari penuh**.
  - Baseline perbandingan internal: trafik stock page adalah **25x lipat trafik `/berita`**.
- **Alasan Strategis:**
  - Mesin generator artikel harian memiliki komponen berharga yaitu **gate SQL replay (klaim ter-bound data)**, tetapi **wadah distribusinya (`/berita`) mati**. Pengunjung teknikal.id masuk ke `/`, `/stocks`, `/aliran-dana-asing`, dan `/stocks/[ticker]` — mereka tidak membuka `/berita` dan tidak mengklik tautan artikel dari halaman saham (0 klik dalam 7 hari).

---

## 2. HIPOTESIS UTAMA KENAPA "TANYA AI" NOL PEMAKAI MANUSIA (PADAHAL KUALITAS 8,5+) & EKSPERIMEN 7 HARI TERMURAH

### Fakta Baseline
- Kualitas Tanya AI: **mean 8,4–8,6/10** (3-judge evaluation), latency **p95 11–16 detik**.
- Penggunaan nyata: `AiChatLog` total **377 pesan = 100% QA battery internal**; manusia riil = **1 sesi anonim (6 Nov)**.
- Dari seluruh pendaftar baru 14 hari terakhir (**1–3/hari**: `3,2,2,2,2,1,1,1,1`), **`EVER_CHATTED = 0`**.

### Hipotesis Utama: *"Zero-Taste Double Gate & External Bounce"* (Pengunjung Dihadang 3 Friksi Sebelum Pernah Merasakan 1 Jawaban Pun)

Masalahnya **bukan** karena pengunjung tidak butuh analisa AI dan **bukan** karena kualitas jawaban (kualitas 8,4–8,6/10 bahkan belum pernah dilihat oleh user karena `EVER_CHATTED = 0`). Tanya AI nol pemakai manusia karena arsitektur funnel saat ini secara tidak sengaja menyembunyikan pengalaman produk di balik tiga rintangan beruntun:

```mermaid
flowchart LR
    A["Pengunjung Halaman Saham (~38 UV/hari)"] --> B{"Klik Prompt Chip / Tombol Tanya AI"}
    B -->|"Jalur Chip Saham Saat Ini"| C["Dilempar keluar web ke t.me/TeknikalidAgentBot"]
    B -->|"Jalur Widget Web (Guest ~92-97% [ASUMSI])"| D["Tembok #1: Gate AUTH (Input Dikunci, Wajib Login)"]
    D -->|"User Daftar (1-3/hari)"| E["Tembok #2: Gate NO_BINDING (Wajib Hubungkan Telegram di /agent)"]
    E -->|"Buka /agent"| F["Tembok #3: Tabel Paket Berbayar di Atas Layar"]
    C --> G["Drop-off 100% (EVER_CHATTED = 0)"]
    F --> G
```

1. **Rintangan 1 — Prompt Chips di Halaman Saham Melempar User Keluar Web (External Context Switch):**
   Saat pengunjung berada di halaman saham (yang memiliki trafik **25x lipat `/berita`**) dan tertarik mengklik chip pertanyaan kontekstual (mis. *"Analisa BBCA buat entry hari ini?"* atau *"Berapa support & target BBCA?"*), tombol tersebut **tidak membuka panel Tanya AI di web**, melainkan mengarahkan keluar ke deep-link Telegram (`@TeknikalidAgentBot`). Bagi pengunjung baru yang belum kenal brand teknikal.id, dipaksa membuka aplikasi Telegram di tengah membaca chart menyebabkan *bounce* seketika.
2. **Rintangan 2 — Tembok Ganda di Widget Web (`AUTH` Gate + `NO_BINDING` Gate):**
   - Bagi pengunjung anonim (~38 UV/hari), saat mereka membuka panel Tanya AI di web, kolom ketik dan chip saran dalam keadaan **terkunci (`disabled`)** dengan pesan meminta login dan hubungkan Telegram. Mereka mendapatkan **0 sampel kualitas** sebelum diminta daftar.
   - Lebih fatal lagi: bagi **1–3 orang/hari yang sudah bersedia mendaftar akun web** (total 15 user baru dari deret 9 hari tercatat `3,2,2,2,2,1,1,1,1` atau ~15–20 user dalam 14 hari `[ASUMSI]`), ketika mereka kembali membuka panel Tanya AI di web, mereka **tetap tidak bisa mengirim pesan** karena dihadang gerbang kedua (`NO_BINDING` / HTTP 409): wajib membuka `/agent`, menghasilkan token, membuka aplikasi Telegram, dan menekan `/start` di `@TeknikalidAgentBot`.
3. **Rintangan 3 — Paywall Prematur & Latency 11–16 Detik Tanpa Ekspektasi:**
   Ketika user baru diarahkan ke halaman `/agent` untuk menghubungkan Telegram, bagian atas halaman langsung menampilkan tabel paket berbayar padahal mereka belum pernah melihat 1 pun contoh balasan nyata untuk saham pilihan mereka. Ditambah lagi, untuk 1 sesi anonim yang pernah lolos pada 6 Nov, latency **p95 11–16 detik** tanpa *instant deterministic pre-reply* (menampilkan harga/RSI/support instan di detik ke-1 sambil menunggu narasi AI selesai di detik ke-11 s/d ke-16) berisiko membuat user mengira chat macet.

---

### Eksperimen Termurah 7 Hari untuk Menguji Hipotesis Ini: *"1-Click Instant Taste (Zero-Gate First Chat)"*

**Prinsip Eksperimen:** Jangan minta user daftar atau pindah ke Telegram sebelum mereka terpukau oleh kualitas 8,5/10 Tanya AI. Berikan **2 pertanyaan pertama gratis langsung di web tanpa login dan tanpa binding Telegram**, dipicu dengan 1 klik dari halaman yang sudah memiliki trafik tertinggi (`/`, `/stocks`, `/stocks/[ticker]`, `/aliran-dana-asing`).

#### Spesifikasi Eksekusi (Biaya Rp0, <= 1 Hari Kerja Engineering):
1. **Buka Gerbang Anonim 2 Kuota/Hari di Web (`anonId` / IP rate-limit):**
   - Izinkan pengunjung anonim maupun user login yang belum bind Telegram (`NO_BINDING`) mengirim **maksimal 2 pertanyaan gratis per hari langsung di panel web Tanya AI** (dicatat ke `AiChatLog` dengan `isEval = false` dan `anonId`).
   - Baru pada **pertanyaan ke-3**, tampilkan gerbang konversi: *"Kamu sudah pakai 2 analisa AI gratis hari ini. Daftar & hubungkan ke Telegram @TeknikalidAgentBot untuk dapat tambahan 3 tanya gratis/hari + pasang pengingat harga otomatis."*
2. **Sambungkan `StockAiPromptChips` di Halaman Saham Langsung ke Panel Web Tanya AI (Bukan ke Telegram):**
   - Di 956 halaman `/stocks/[ticker]`, ubah 3 tombol chip (*"Analisa [TICKER] buat rencana swing?"*, *"Berapa support & resistance [TICKER]?"*, *"Cek risiko & aliran dana asing [TICKER]"*) agar saat diklik **langsung membuka panel Tanya AI di halaman tersebut dan otomatis mengirim prompt-nya (1-click auto-send)**.
3. **Masking Latency p95 11–16 Detik dengan "Kartu Data Instan (<500ms)":**
   - Begitu chip diklik, sebelum stream LLM selesai (11–16 detik), tampilkan baris pertama secara instan (<500ms) dari data SSR yang sudah ada di halaman: *"Membaca data sesi terakhir [TICKER]: Harga RpX | RSI(14): Y | Skor Sinyal: Z — menyusun analisa lengkap (~10 detik)..."* sehingga user tidak meninggalkan halaman saat menunggu 11–16 detik.

#### Metrik Sukses & Falsifikasi 7 Hari (22 Nov – 28 Nov 2026):
- **Baseline 14 hari terakhir:** `EVER_CHATTED = 0` user baru; `AiChatLog` manusia riil = **0 sesi/7 hari** (terakhir 1 sesi pada 6 Nov).
- **Target Lulus (Hipotesis Terbukti):**
  1. **Klik Prompt Chip / Buka Chat:** ≥ **12% dari UV halaman saham & homepage** (~38 UV/hari × 7 hari = ~266 UV `[ASUMSI]` → **≥ 30 klik prompt** dalam 7 hari `[ASUMSI]`).
  2. **Sesi Manusia Riil di `AiChatLog` (`isEval=false`):** Naik dari **0 → ≥ 15 sesi manusia unik** dalam 7 hari `[ASUMSI]` (dan **≥ 30%** dari pendaftar baru minggu tersebut memiliki `EVER_CHATTED >= 1` `[ASUMSI]`).
  3. **Follow-up Rate (Validasi Kualitas 8,5/10 di Mata Manusia):** **≥ 25%** dari manusia yang menerima jawaban pertama mengklik pertanyaan ke-2 (follow-up chip) `[ASUMSI]`.
- **Kriteria Gagal (Falsifikasi):** Jika gerbang login & Telegram sudah dicabut penuh dan chip sudah 1-click auto-send di halaman saham, namun dalam 7 hari (~266 UV) jumlah sesi manusia riil di `AiChatLog` masih **< 5 sesi** `[ASUMSI]`, maka masalahnya bukan friksi gate, melainkan **visibilitas/copy tombol chip di halaman saham** (user tidak sadar ada AI atau tidak percaya tombol tersebut).

---

## 3. TARUHAN TERBESAR (ASYMMETRIC BET) — 100% AGENT OTOMATIS, BUDGET RP0

### Nama Taruhan: **"956 Living AI Analyst Pages + Auto-Syndicated Q&A Loop"**
*(Mengubah 377+ kapabilitas QA & mesin SQL-Replay dari pekerjaan internal/halaman `/berita` yang sepi menjadi 956 halaman tanya-jawab SSR yang hidup + amunisi distribusi otomatis di Threads)*

### Mengapa Ini Asymmetric Bet Terbaik (Downside ≈ 0, Upside = 10x–20x Akuisisi & Aktivasi)?
1. **Memanfaatkan 4 Aset yang Sudah Ada (Nol Biaya Baru):**
   - Kita sudah punya: (1) **Tanya AI dengan kualitas 8,4–8,6/10**, (2) **956 halaman saham SSR + data aliran dana asing per-saham + kalender dividen** (dengan stock page **25x lebih ramai dari `/berita`** dan `/aliran-dana-asing` di peringkat #3 dengan **26 views / 6 UV**), (3) **mesin generator harian ber-gate SQL replay** (yang saat ini terbuang di `/berita` dengan 0–3 views/hari), dan (4) **bot Threads + reply bot yang sudah live** (14 referrer/7d).
2. **Memecahkan Masalah GSC (Posisi 56,9 → Top 10 Long-Tail) Sekaligus Masalah `EVER_CHATTED = 0`:**
   - Saat ini GSC punya **783 tayangan/7 hari** tetapi posisi rata-rata **56,9** dan klik turun **26 → 3 → 2 → 1**. Kenapa? Karena 956 halaman saham SSR kita bersaing di kata kunci generik (*"harga saham BBCA"*) melawan Stockbit/IDX/Investing/Ajaib yang memiliki Domain Authority jauh lebih tua.
   - Tetapi **tidak ada satu pun kompetitor di Indonesia** yang memiliki halaman SSR terindeks yang menjawab pertanyaan analitis harian spesifik per emiten berbasis gabungan **9 indikator teknikal + aliran dana asing + kalender dividen** dalam bahasa percakapan (*"Kenapa saham [TICKER] turun padahal asing net buy minggu ini?"*, *"Berapa batas support dan risiko [TICKER] kalau RSI sudah di bawah 30?"*).

### Cara Kerja Mesin Otomatis (End-to-End Loop Tanpa Campur Tangan Manusia)

```mermaid
flowchart TD
    A["EOD Sync & Indikator Selesai (16:30 WIB)"] --> B["Agent SQL-Replay memilih Top 30 Emiten Harian (Top Movers + Anomali Asing + Mendekati Cum Dividen)"]
    B --> C["Tanya AI (Quality 8.5/10) Men-generate 2 Q&A Tajam per Emiten (Terikat Fakta SQL)"]
    C --> D["Injeksi SSR ke /stocks/TICKER.JK + /aliran-dana-asing (Schema FAQPage + Pratinjau Percakapan Nyata)"]
    C --> E["Auto-Syndicate ke Threads Post & Reply Bot: Kutip 2 Kalimat Pertama + Deep-Link /stocks/TICKER.JK?ask=followup"]
    D --> F["Pencari Google Long-Tail & Pembaca Halaman Saham Melihat Jawaban Nyata Tanya AI"]
    E --> F
    F --> G["Klik Chip 'Tanya Lanjutan ke AI (Gratis Tanpa Login)' -> Sesi Manusia Riil di AiChatLog"]
    G --> H["Kuota Gratis ke-3 -> Konversi Natural ke Register & @TeknikalidAgentBot"]
```

1. **Langkah 1 — Pre-Bake "Percakapan Analis Hari Ini" di Dalam Halaman Saham SSR (Menggantikan `/berita`):**
   - Setiap sore pasca-EOD, agent otomatis memilih **30–50 saham paling relevan hari itu** `[ASUMSI: kapasitas batch harian]` (gabungan Top Volume/Movers, Top Net Foreign Buy/Sell dari `/aliran-dana-asing`, dan saham yang mendekati cum-date dividen).
   - Untuk tiap saham, Tanya AI menghasilkan **1 bubble tanya-jawab nyata** yang terikat gate SQL-replay (contoh untuk `BBCA.JK`: *"Tanya AI Hari Ini: Asing net buy/sell berapa di BBCA dan di mana area support terdekatnya?"* → Jawaban 120 kata lengkap dengan angka RSI, MA20, support-resistance, dan aliran asing).
   - Jawaban ini **di-render langsung di HTML SSR** pada `/stocks/[TICKER].JK` (di atas fold kedua, lengkap dengan markup `FAQPage` JSON-LD untuk Google Search & AI Overviews).
2. **Langkah 2 — Tombol Kelanjutan Percakapan ("Zero-Cold-Start Chat"):**
   - Di bawah bubble jawaban yang sudah ter-render di halaman saham tersebut, tampilkan 2 tombol:
     - `[ Lanjutkan tanya soal {TICKER} ini (Gratis, langsung dijawab) ]`
     - `[ Bandingkan {TICKER} dengan saham sejenis di Tanya AI ]`
   - Karena pengunjung **sudah membaca contoh jawaban berkualitas 8,5/10 di halaman itu**, keraguan *"Apakah AI-nya pintar?"* dan *"Tanya apa ya?"* hilang 100%. Satu klik langsung melanjutkan sesi chat di web.
3. **Langkah 3 — Sindikasi Otomatis ke Threads & Reply Bot:**
   - Dari 30 Q&A harian tersebut, agent otomatis memilih **5 anomali paling menarik** (khususnya anomali **Aliran Dana Asing vs Arah Harga** atau **Cum Dividen vs Sinyal Teknikal** — *bukan* konten intraday/bandarmologi) dan mem-postingnya ke Threads dalam format *cliffhanger*:
     - Baris 1–3: Pertanyaan + 2 fakta angka mengejutkan dari SQL (misal: *"Asing diam-diam akumulasi [TICKER] X hari berturut-turut meski harga tertahan di MA20. Ini analisa risiko & level support-nya menurut Tanya AI:"*).
     - Baris 4: Tautan `/stocks/[TICKER].JK?ask=asing` yang saat diklik langsung membuka halaman saham dengan panel Tanya AI terbuka pada topik tersebut.

### Estimasi Dampak Kuantitatif 30 Hari `[ASUMSI]`
- **Biaya:** **Rp0** (memakai kuota generasi yang selama ini dipakai untuk artikel Analis Pagi/Sore dan QA battery internal 377 pesan).
- **Upside SEO (30 Hari):** Dalam 30 hari, 30 saham/hari × 22 hari bursa = **~660 halaman saham SSR** `[ASUMSI]` memiliki konten Q&A segar yang kaya kata kunci long-tail ("aliran dana asing [TICKER]", "support resistance [TICKER]", "dividen [TICKER]"). Target: tayangan GSC naik dari **783/minggu → >2.000/minggu** `[ASUMSI]`, posisi rata-rata membaik dari **56,9 → <35** `[ASUMSI]`, dan klik GSC pulih dari **1 klik/minggu → ≥35 klik/minggu** `[ASUMSI]`.
- **Upside Aktivasi Tanya AI:** Karena setiap pengunjung halaman saham (~38 UV/hari) langsung melihat produk Tanya AI beraksi di halaman tanpa perlu mengklik ikon tersembunyi, konversi `EVER_CHATTED` manusia riil ditargetkan naik dari **0 → 20–40 sesi manusia unik/minggu** `[ASUMSI]`.

---

## 4. KILL CRITERIA PER KANAL (ANGKA + TENGGAT WAKTU TEGAS)

Agar organisasi agent tidak membuang siklus komputasi dan perhatian pada kanal yang mati, berikut adalah **Kill Criteria** kuantitatif dengan tenggat waktu pasti:

| Kanal | Baseline Saat Ini | Tenggat Evaluasi | Kill Criteria (Angka Batas Mati) | Aksi Otomatis Jika Kill Criteria Terpicu |
| :--- | :--- | :---: | :--- | :--- |
| **1. In-Web Tanya AI (Eksperimen Zero-Gate First Chat)** | `EVER_CHATTED = 0` (14d); `AiChatLog` manusia = 1 sesi (6 Nov) | **H+7** (28 Nov 2026, 23:59 WIB) | Dalam 7 hari setelah gate login & Telegram dibuka untuk 2 chat pertama: **`AiChatLog` (`isEval=false`) < 10 sesi manusia unik** ATAU **CTR chip di halaman saham < 3%** `[ASUMSI]` | Bongkar UI floating drawer; ganti menjadi **Inline Chat Box terbuka penuh** di tengah halaman `/stocks/[ticker]` tepat di bawah chart. |
| **2. TikTok 3-Arm (A: News, B: Foto, C: Video+VO)** | Hari-1: C = 791 views vs B = 313 views; referrer web = 0 | **3 Des 2026** (Readout Resmi) & **14 Des 2026** (Klik Web) | **(1) 3 Des:** Arm A & B memiliki median views **< 50% Arm C** `[ASUMSI]`.<br>**(2) 14 Des:** Median views Arm C turun **< 300 views/video** ATAU referrer TikTok/bio link **< 10 kunjungan/7 hari** `[ASUMSI]` | **(1) 3 Des:** Kill Arm A & B seketika; 100% fokus Arm C.<br>**(2) 14 Des:** Jika views tinggi tapi klik < 10/minggu, hentikan produksi video baru; ubah CTA ke keyword search Google. |
| **3. Threads (Auto-Post + Reply Bot)** | Referrer 7d = 14 kunjungan; median 21 views/post (n=200) | **H+14** (5 Des 2026) & **H+30** (20 Des 2026) | Setelah pivot ke format Q&A Tanya AI + deep-link: pada **5 Des** referrer 7d dari Threads **< 25 kunjungan/minggu** `[ASUMSI]`, atau pada **20 Des** **< 40 kunjungan/minggu** DAN median views/post tetap **< 35** `[ASUMSI]` | Kill jadwal post broadcast reguler (pangkas 80% volume post); sisakan **hanya Reply Bot** pada akun/topik saham ber-engagement tinggi. |
| **4. Programmatic SEO (956 Saham SSR + `/aliran-dana-asing` Q&A)** | Google 7d = 30 referrer; GSC 16 klik / 783 tayang / pos 56,9 (tren 26→3→2→1 klik) | **H+21** (12 Des 2026) & **H+30** (20 Des 2026) | Pada **12 Des**: tayangan GSC 7d **< 900** dan klik GSC 7d **< 10 klik** `[ASUMSI]`.<br>Pada **20 Des**: klik GSC 7d **< 25 klik** atau posisi rata-rata masih **> 50,0** `[ASUMSI]` | Hentikan injeksi Q&A di saham lapis-3 (non-likuid); konsentrasikan 100% internal link dan pembaruan SSR hanya pada **Top 100 saham LQ45/IDX80 + `/aliran-dana-asing`**. |
| **5. Bot Telegram `@TeknikalidAgentBot` & Pulse Re-Activation** | `EVER_CHATTED = 0`; 5/10 user non-owner nol engaged 10d; pulse live 17 Nov | **H+14 sejak live** (1 Des 2026) | Pada **1 Des 2026** (14 hari sejak pulse 17 Nov): user non-owner yang kembali aktif (re-engaged) **< 2 dari 5 user tidur** (`< 40%` `[ASUMSI]`) DAN konversi web-chat → bind Telegram **< 10%** `[ASUMSI]` | **Kill kewajiban binding Telegram untuk seluruh user web** (biarkan user login web memakai 3 kuota gratis/hari murni di browser tanpa harus punya Telegram). |
| **6. Instagram (3x/hari Stories-style Flash)** | 3x/hari post; **0 referrer** di baseline 7d | **H+7** (28 Nov 2026) | Referrer 7d dari Instagram (`utm_source=ig` / `instagram.com`) tetap **< 5 kunjungan/minggu** `[ASUMSI]` | **KILL TOTAL** pipeline pembuatan konten 3x/hari khusus IG pada 29 Nov. |
| **7. Artikel Analis Pagi/Sore di `/berita`** | 0–3 views/hari; 0 klik dari stock page selama 7 hari | **HARI INI** (21 Nov 2026 — Sudah Melewati Ambang Kill) | Views **≤ 3/hari** dan klik dari stock page = **0 dalam 7 hari** (sudah terbukti di baseline) | **KILL SEKARANG.** Alihkan 100% kuota LLM & SQL-replay ke blok Q&A di halaman `/stocks/[ticker]`. |

---

## 5. URUTAN EKSEKUSI MINGGU-1 SAMPAI MINGGU-4 (ROADMAP 30 HARI)

Seluruh urutan di bawah ini mematuhi budget deploy harian dan 100% menggunakan orkestrasi agent serta data internal yang sudah ada.

### Minggu 1 (21 Nov – 27 Nov 2026): *Bongkar Tembok Aktivasi & Hentikan Kebocoran Energi*
**Fokus Utama:** Mengubah `EVER_CHATTED` manusia riil dari **0 → ≥15 sesi/minggu** `[ASUMSI]` pada trafik ~38 UV/hari yang sudah ada.
1. **Hari 1–2 (Stop the Bleeding):**
   - **STOP** publikasi artikel Analis Pagi/Sore sebagai halaman baru di `/berita` (hemat siklus generasi + cegah halaman 0–3 views/hari mencemari crawl budget).
   - **STOP** pembuatan konten khusus IG 3x/hari stories-style flash (atau turunkan ke mode pasif sambil menunggu kill gate 28 Nov).
   - **HOLD** eksperimen TikTok 3-arm tanpa intervensi (biarkan berjalan murni sampai readout 3 Desember).
2. **Hari 2–3 (Ship Eksperimen 7 Hari "Zero-Gate First Chat"):**
   - Buka akses **2 pesan gratis/hari tanpa login dan tanpa binding Telegram** pada endpoint web Tanya AI (`/api/uhu`) menggunakan penanda sesi anonim (`anonId` + rate-limit IP) dan catat setiap percakapan manusia ke `AiChatLog` (`isEval = false`).
   - Ubah `StockAiPromptChips` di 956 halaman `/stocks/[ticker]` serta tambahkan 3 chip serupa di `/` (237 views) dan `/aliran-dana-asing` (26 views) agar klik chip **langsung membuka panel Tanya AI di web dan mengirim pertanyaan otomatis** (bukan melempar ke `t.me/TeknikalidAgentBot`).
   - Tambahkan **Instant Data Pre-Reply (<500ms)** di bubble jawaban Tanya AI (menampilkan harga penutupan, RSI, dan support/resistance dari cache SSR) sambil menunggu streaming analisa lengkap selesai (mengatasi friksi psikologis latency p95 11–16 detik).
3. **Hari 4–7 (Observasi & Pengukuran):**
   - Pantau setiap hari jumlah baris baru di `AiChatLog` (`WHERE isEval = false`) dan CTR chip per halaman (`/`, `/stocks`, `/stocks/[ticker]`, `/aliran-dana-asing`).

### Minggu 2 (28 Nov – 4 Des 2026): *Peluncuran Asymmetric Bet ("Living AI Analyst Pages") & Readout TikTok / Pulse*
**Fokus Utama:** Menangkap long-tail SEO di 956 halaman saham + keputusan kanal TikTok & Telegram Pulse.
1. **28 Nov (Readout Eksperimen 7 Hari Tanya AI & Kill Gate IG):**
   - Evaluasi angka `AiChatLog` manusia riil 7 hari pertama. Jika floating drawer kurang terlihat, naikkan menjadi **Inline Tanya AI Preview Box** tepat di bawah ringkasan sinyal pada halaman `/stocks/[ticker]`.
   - Eksekusi kill gate IG jika referrer 7d < 5 kunjungan `[ASUMSI]`.
2. **29 Nov – 1 Des (Deploy "Living AI Analyst Block" di Halaman Saham & `/aliran-dana-asing`):**
   - Alihkan pipeline generator Analis Pagi/Sore (yang sudah punya gate SQL replay) untuk memproduksi **30 Q&A Harian Emiten Aktif** setiap sore pasca-EOD dan me-rendernya secara SSR + `FAQPage` schema langsung di `/stocks/[ticker]` dan `/aliran-dana-asing`.
   - **1 Des (Readout 14 Hari Pulse Re-Activation & Telegram Gate):** Evaluasi apakah pulse yang live 17 Nov berhasil mengaktifkan kembali ≥2 dari 5 user non-owner yang tidur. Jika konversi binding Telegram masih menghambat user baru yang sudah daftar (1–3/hari), lepaskan syarat `NO_BINDING` untuk seluruh user terautentikasi di web.
3. **3 Des (Readout Resmi TikTok 3-Arm):**
   - Bandingkan performa kumulatif Arm A (News) vs Arm B (Foto) vs Arm C (Video+Voiceover, yang di hari-1 memimpin 791 vs 313 views).
   - Matikan 2 arm yang kalah; kunci 1 arm pemenang untuk produksi otomatis harian mulai 4 Desember.

### Minggu 3 (5 Des – 11 Des 2026): *Sindikasi Distribusi Otomatis (Threads Deep-Link + TikTok Pemenang)*
**Fokus Utama:** Mengalirkan trafik eksternal langsung ke halaman saham yang sudah memiliki *Pre-Baked Tanya AI* dan *Zero-Gate Chat*.
1. **Pivot Pipeline Threads + Reply Bot (5 Des):**
   - Hubungkan output 30 Q&A harian dari *Living AI Analyst Pages* ke scheduler Threads.
   - Setiap post dan balasan Reply Bot wajib mengangkat **1 pertanyaan spesifik saham** (fokus pada saham dengan pergerakan aliran dana asing menarik atau perubahan sinyal teknikal harian — sesuai aturan brand: **0% intraday/bandarmologi**) + kutipan 2 kalimat jawaban Tanya AI + tautan `/stocks/[TICKER].JK?ask=1` yang langsung membuka chat di web.
2. **Optimasi Konversi TikTok Arm Pemenang (6–11 Des):**
   - Gunakan naskah dari Q&A Tanya AI terbaik hari itu sebagai skrip voiceover Arm pemenang TikTok (sehingga 1 kali proses SQL-replay menghasilkan: 1 blok SSR SEO di halaman saham + 1 utas Threads + 1 skrip video TikTok).
   - Pasang pelacak klik bio/kunjungan khusus (`/stocks?utm_source=tiktok`) untuk persiapan evaluasi Kill Gate TikTok tanggal 14 Desember.
3. **Interlinking Internal dari Halaman Trafik Tertinggi:**
   - Di halaman `/` (237 views), `/stocks` (98 views), dan `/aliran-dana-asing` (26 views), tambahkan strip **"3 Pertanyaan Terpopuler ke Tanya AI Hari Ini"** yang mengarah langsung ke `/stocks/[TICKER].JK?ask=1`.

### Minggu 4 (12 Des – 20 Des 2026): *Pruning Kanal via Kill Criteria & Penguncian Loop Retensi*
**Fokus Utama:** Mematikan sub-kanal yang gagal mencapai ambang batas dan mengonversi pemakai aktif Tanya AI menjadi pengguna setia.
1. **12–14 Des (Eksekusi Kill Gates Minggu ke-3):**
   - Evaluasi GSC (target ≥10 klik/7d dan >900 tayangan pada 12 Des `[ASUMSI]`) dan TikTok referral (target ≥10 kunjungan/7d pada 14 Des `[ASUMSI]`). Pangkas emiten tidak likuid atau kanal yang gagal memenuhi batas.
2. **15–18 Des (Konversi Halus Web Chat → Retensi Telegram / Watchlist):**
   - Hanya untuk user manusia yang **sudah mengirim ≥2 pesan ke Tanya AI di web** (artinya sudah merasakan kualitas 8,4–8,6/10), tampilkan tawaran kontekstual di akhir jawaban ke-2: *"Mau dikabari otomatis di Telegram kalau {TICKER} menyentuh area support RpX yang barusan dibahas? Klik di sini untuk aktifkan pengingat di @TeknikalidAgentBot."*
3. **19–20 Des (Audit 30 Hari & Verdict Siklus Berikutnya):**
   - Evaluasi 4 metrik utama 30 hari:
     1. `AiChatLog` manusia riil (`isEval=false`): dari baseline **1 sesi** → target **≥100 sesi manusia dalam 30 hari** `[ASUMSI]`.
     2. `EVER_CHATTED` user baru: dari baseline **0%** → target **≥35% dari pendaftar baru** `[ASUMSI]`.
     3. Trafik harian non-bot: dari baseline **~100 views / ~38 UV per hari** → target **≥220 views / ≥85 UV per hari** `[ASUMSI]`.
     4. Klik organik GSC mingguan: dari baseline **16 klik/7d (tren 1 klik/pekan terakhir)** → target **≥35 klik/7d** `[ASUMSI]`.

---

## 6. SATU HAL YANG HARUS BERHENTI KAMI KERJAKAN SEKARANG (OPPORTUNITY COST)

### Hentikan: **Produksi & Publikasi Seri Artikel Analis Pagi/Sore sebagai Halaman `/berita` Terpisah (Beserta Pola CTA "Semua Mengarah ke Telegram di Klik Pertama")**

#### Bukti Kuantitatif Mengapa Ini Opportunity Cost Terbesar:
1. **Nol Pembaca & Nol Klik Internal:** Artikel analis harian hanya mendapatkan **0–3 views/hari**. Lebih tajam lagi, selama 7 hari penuh, **klik dari halaman saham (stock page) ke artikel analis = 0**, padahal halaman saham memiliki trafik **25x lipat `/berita`**.
2. **Membuang Aset Teknis Terbaik di Tempat yang Salah:** Pipeline artikel Analis Pagi/Sore sudah memiliki infrastruktur yang sangat mahal dan berharga — yaitu **gate SQL replay dengan klaim yang ter-bound data akurat**. Namun karena output-nya ditaruh di halaman `/berita/[slug]` yang terisolasi (dan sering kali menjadi usang/stale pasca-EOD), kerja keras verifikasi data tersebut tidak pernah dilihat oleh ~38 UV/hari yang berkunjung ke `/`, `/stocks`, `/aliran-dana-asing`, maupun `/stocks/[ticker]`, serta gagal mengangkat klik GSC (yang justru merosot **26 → 3 → 2 → 1 klik**).
3. **Kontradiksi dengan Produk Utama (Tanya AI):** Ketika kita menulis artikel statis di `/berita` lalu menaruh CTA menuju `@TeknikalidAgentBot`, kita menciptakan dua kali lompatan sia-sia: pengunjung tidak mau klik dari halaman saham ke `/berita` (0 klik/7d), dan pengunjung tidak mau lompat dari web ke Telegram sebelum mencoba AI-nya (`EVER_CHATTED = 0`).

#### Ke Mana Energi Itu Harus Dialihkan Mulai Hari Ini:
- **Jangan buang mesin SQL-replay-nya, tapi matikan halaman `/berita` hariannya.**
- Gunakan 100% kuota komputasi dan prompt dari Analis Pagi/Sore untuk langsung menyuntikkan **"Jawaban Analis Tanya AI Hari Ini"** ke dalam halaman `/stocks/[ticker]` dan `/aliran-dana-asing` — tepat di tempat **25x trafik** berada — dan biarkan pengunjung membalas atau bertanya lanjutan di halaman itu juga dalam 1 klik tanpa login.
