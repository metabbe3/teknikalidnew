# Strategi TikTok @teknikal.id — Diagnosis, 30-60-90, Eksperimen 2 Minggu

*Disusun 17 Nov 2026. Sumber data: Tebar API 17 Nov (lihat brief). Label: **[F]** = fakta dari data, **[H]** = hipotesis/penalaran, **[P]** = pengetahuan umum platform yang perlu dicek ulang di akun.*

---

## 0. TL;DR (keputusan yang direkomendasikan)

1. **Masalahnya isi, bukan akunnya.** Plafon ~600 views itu kemungkinan besar "kolam uji awal" algoritma yang tidak pernah naik karena sinyal engagement nol. Satu post data-listicle sudah tembus 6.460 (10x median), jadi akun ini *bisa* dapat distribusi kalau kontennya cocok. **[F+H]**
2. **Urutan ROI:** (1) balas 20 komentar manual hari ini → (2) TikTok punya jalur kurasi sendiri: stop jadi "luapan" pipeline, ganti ke **seri data-listicle** dalam format foto yang memang dibuat untuk TikTok → (3) uji video sebagai arm terukur → (4) jam (diuji bareng, bukan keputusan terpisah) → (5) bot reply versi semi-otomatis → (6) tracking shortlink lewat link bio saja.
3. **Format:** foto dulu yang dioptimalkan, video jadi **arm eksperimen dengan konten yang sama** (supaya yang diuji memang formatnya, bukan topiknya). n = **14 post per arm** dalam 14 hari.
4. **Pagar untuk Threads:** freeze kode bersama, namespace UTM terpisah, tidak ada cross-post listicle TT ke Threads/IG selama jendela eksperimen, TikTok dijalankan di proses/cron sendiri, dan kalau Threads butuh perhatian, yang dipause TikTok.

---

## 1. Diagnosis berbasis data

### 1.1 Apa yang data benar-benar katakan

| Observasi | Status | Interpretasi |
|---|---|---|
| Views median 606, p75 677 (p75/median = 1,12) | [F] | Sebaran **sangat sempit**. Hampir setiap post dapat jatah tayang yang sama lalu berhenti. Itu pola "dites lalu tidak dilanjutkan", bukan pola "kadang viral kadang tidak". [H] |
| Max 6.460 = 10,7x median | [F] | Plafon bisa jebol. n=1, jadi ini bukti kemungkinan, bukan bukti pola. |
| Likes median 0–3, shares/saves ≈ 0 | [F] | Engagement rate < 0,5% per view. Algoritma tidak punya alasan untuk menaikkan distribusi. [H] |
| "30% followers lihat tiap post" | [F angka], [H tafsiran] | Hati-hati: views ≠ jangkauan follower. Sebagian besar views di TikTok bisa datang dari FYP non-follower. Cek *traffic source* per post di insights kalau tersedia. |
| Followers +34/bln (1,7%) | [F] | Konten tidak memberi alasan untuk follow (tidak ada seri/janji berulang). [H] |
| 100% foto, hasil daur ulang slide IG | [F] | Rasio, kepadatan teks, dan hook-nya dirancang untuk IG, bukan TikTok. [H] |
| Komentar: "target doang naik aik susah", "cuma target tp gk naik²", "target 3000", "saham mafia" | [F] | **Temuan paling penting yang sering terlewat:** audiens mempersepsikan konten sebagai *target harga / pompom*. Ini **bertabrakan dengan brand voice** ("no buy/sell call, untuk diwatch"). Kemungkinan sumbernya news requote yang mengutip target analis sekuritas. [H kuat] |
| Top 3: listicle asing, investigasi BEI, harga emas | [F] | Polanya: **angka/daftar + regulasi/kontroversi + harga yang relevan buat konsumen** >> requote berita biasa. n=3, arah jelas, besaran belum pasti. |
| Klik web dari TikTok = 0 | [F] | Wajar. Link di caption TikTok umumnya **tidak bisa diklik**. Satu-satunya jalur klik adalah link bio (dan butuh akun bisnis atau ≥1.000 follower). Ditambah in-app browser yang membuang referrer. [P] Angka 0 ini **bukan** bukti audiens tidak tertarik. |
| Audiens 25–44 = 84%, pria 71% | [F] | Target market sudah tepat. Masalahnya bukan salah audiens. |
| Best-time 08–10 = 1,2 vs 06–08 = 1,1 | [F] | Selisihnya kecil dan n=81. Kemungkinan besar noise. **Yang lebih jelas:** puncak audiens 18–20 (10,7%) sama sekali belum dipakai. [H] |

### 1.2 Diagnosis akar (Q7): ranking penyebab

| Rank | Penyebab | Bobot bukti | Alasan |
|---|---|---|---|
| **1** | **(a) Konten tidak dibuat untuk TikTok** | Kuat | Slide IG daur ulang dan requote berita. Sebaran views yang sempit menunjukkan tidak ada satu pun post yang lolos tahap uji. Satu-satunya yang lolos itu konten *berbeda jenis* (listicle data). |
| **2** | **(b) Hook lemah** | Kuat (bagian dari a) | Slide 1 ala IG berupa judul berita, bukan pemicu swipe/berhenti scroll. Di foto carousel, sinyal utamanya swipe-through. Tanpa hook, orang tidak swipe. [H] |
| **3** | **(c) Tidak ada interaksi** | Sedang | 20 komentar dari 100 post itu volume kecil, jadi membalasnya tidak akan langsung mendongkrak distribusi. Dampak terbesarnya ke **kepercayaan** (komentar skeptis dibiarkan = terlihat seperti akun pompom bot) dan jadi bahan konten (reply-with-video). |
| **4** | **(d) Format salah (foto vs video)** | Lemah | Foto *bisa* didistribusikan (buktinya 6.460). Video mungkin punya plafon lebih tinggi, tapi untuk akun ini **belum terbukti**. Jangan jadikan penyebab utama sebelum diuji. |
| + | **(e) Isi bertabrakan dengan brand** | Sedang–kuat | Kutipan target harga memancing sinisme dan bertentangan dengan positioning "data, bukan call". |

**Urutan perbaikan:** kurasi (buang requote target harga) → hook + format foto native TT → loop interaksi → uji video. Langkah yang murah dan buktinya kuat dikerjakan duluan. Yang mahal dan belum terbukti (video) diuji, belum langsung diadopsi.

---

## 2. Prioritas eksekusi (Q1): effort × impact

| # | Aksi | Effort | Impact (H) | Kapan | Catatan |
|---|---|---|---|---|---|
| 1 | Balas 20 komentar terbuka **manual** | 30–45 menit | Rendah ke views, **tinggi** ke kepercayaan | Hari ini | Template di §6. |
| 2 | **Filter kurasi TT**: buang berita yang berisi "target harga / rekomendasi / buy-sell". Batasi news requote maks. 1/hari | 0,5 hari (filter di sisi konsumen TT, bukan di pipeline) | Sedang | 18 Nov | Berhenti memancing komentar "target doang". |
| 3 | **Template data-listicle foto native TT** (9:16, hook slide 1, 1 saham/slide, CTA komentar) diisi dari screener | 1–1,5 hari bangun, lalu ~10 menit QC/post | **Tinggi** | 18–19 Nov | Kandidat ROI tertinggi. |
| 4 | Profil: link bio `teknikal.id/s/tt-bio` + UTM, pin 3 post terbaik, bio yang menjanjikan seri ("Radar asing tiap pagi 08:30") | 20 menit | Sedang (konversi follow/klik) | 18 Nov | Cek dulu apakah akun bisnis/eligible link bio. [P] |
| 5 | Varian video dari frame yang sama (ffmpeg, **1080x1920** bukan 1350, 8–15 detik, musik dari TikTok Music API) | 0,5–1 hari adaptasi pipeline | Tidak diketahui, potensi tinggi | 19 Nov | Masuk sebagai arm eksperimen. |
| 6 | Slot jam: tambah slot sore 18:30, geser news TT ke 08:30 (lewat antrean TT, bukan ubah auto-run) | 1 jam | Rendah–sedang | 19 Nov | Diuji lewat rotasi (lihat §5). |
| 7 | Bot reply TT **semi-otomatis** (agent menyusun draf, manusia approve 1x/hari) | 0,5 hari | Rendah (volume komentar kecil) | Minggu ke-2 | Auto penuh setelah eksperimen Threads selesai. |
| 8 | Caption SEO pencarian TikTok (ticker + "saham asing hari ini" dll) | ~0 (masuk template) | Sedang [H] | Bareng #3 | Banyak ritel mencari kode saham di TikTok. [P] |
| 9 | Tracking shortlink per-post | — | Rendah | Skip | Link caption tidak bisa diklik. Cukup 1 link bio, dirotasi per seri/minggu kalau mau atribusi kasar. |

---

## 3. Format (Q2): foto dulu atau video?

**Rekomendasi:** foto carousel **native TikTok** jadi jalur utama. Video jadi arm eksperimen dengan **konten identik** (data dan hari yang sama), sehingga perbedaan hasil bisa diatribusikan ke format.

Alasan:
- Bukti di akun ini: foto dengan konten yang tepat sudah bisa 6.460. Video belum pernah dicoba, jadi pindah total sekarang = taruhan tanpa data. [F+H]
- Hambatan terbesarnya isi dan hook, bukan format. Mengganti format sambil isinya tetap requote berita kemungkinan hanya mengulang hasil 600. [H]
- Biaya video kecil karena frame-nya sama dengan carousel (render ffmpeg dari slide yang sama), jadi mengujinya murah.

**Kenapa n = 14 per arm cukup (dan kapan tidak cukup):**
- Sebaran baseline sempit: p75/median 1,12 → σ(log views) ≈ 0,17. [F→hitungan]
- Arm baru diasumsikan jauh lebih liar, σ ≈ 0,6. [H konservatif]
- Untuk mendeteksi lift **≥1,5x** (power 80%, α 0,05) butuh ~**15–19 post per arm**. Untuk lift **≥2x** cukup ~**6–8**.
- Jadi **14/arm cukup untuk lift besar (≥1,5x) dan tidak cukup untuk lift kecil (<1,3x)**. Hasil di antara keduanya = "inkonklusif, lanjut 2 minggu lagi", bukan "kalah".

---

## 4. Konten (Q3): berhenti jadi luapan pipeline

**Ya: TikTok perlu kurasi sendiri.** Pipeline IG/TH dioptimalkan untuk kanal lain. TikTok cukup *mengambil* data/berita darinya, bukan menerima semuanya mentah.

### Mix target (setelah eksperimen, kalau hipotesis terbukti)

| Porsi | Jenis | Contoh seri |
|---|---|---|
| ~60% | **Seri data orisinal** dari screener | *Radar Asing* (pagi), *Volume Meledak*, *Oversold Watch* (RSI<30), *Golden Cross Minggu Ini*, *Broker Borong* |
| ~25% | **Regulasi/kontroversi berbasis data** (UMA, suspensi, investigasi BEI) | "3 saham kena UMA minggu ini + datanya" |
| ~15% | **Wildcard jangkauan luas + interaksi** | Harga emas (mingguan), *Cek Data* (balasan komentar skeptis), edukasi 1 istilah ("net sell asing itu apa") |
| 0–1/hari | News requote | Hanya yang lolos filter "tanpa target harga" |

Nama seri yang konsisten memberi orang **alasan untuk follow** (janji berulang). Ini obat langsung untuk +34 follower/bln. [H]

### Spesifikasi format foto native TT
- **Rasio 9:16 (1080x1920)**, jangan 4:5 daur ulang (tampil dengan bar atau terpotong). [P]
- **Slide 1 = hook saja**: ≤10 kata, ada angka, teks besar, tanpa logo besar.
- **Slide 2–6 = 1 saham per slide**: ticker, harga Rp, 1 angka kunci (net sell Rp / RSI / volume x rata-rata), 1 baris konteks.
- **Slide terakhir = pertanyaan**: "Mana yang masuk watchlist kamu? Komen tickernya 👇" + "Data lengkap gratis: link di bio" + "Bukan rekomendasi beli/jual."
- **Caption**: 1 kalimat + kata kunci yang dicari (ticker, "saham asing net sell hari ini", "IHSG hari ini") + 3–5 hashtag (#saham #sahamindonesia #ihsg #investasisaham).
- **Musik**: pilih dari TikTok Music API, volume rendah. [P: foto dengan musik umumnya diperlakukan lebih baik; belum terbukti di akun ini]

### Spesifikasi video (arm C)
1080x1920, 8–15 detik, hook muncul di detik 0, 1,5–2 detik per saham, Ken Burns ringan, musik dari TikTok Music API, tanpa intro logo. Teks dan data **identik** dengan carousel hari itu.

### Contoh hook nyata (slide 1 / detik pertama)
Data dulu, tanpa call:

1. **"Asing jual Rp 1,2 T kemarin. Ini 5 saham yang paling banyak dilepas 👇"** (pola top performer #1)
2. **"Volume 5x lipat dari biasanya. 4 saham ini lagi diincar?"**
3. **"RSI di bawah 30: 5 saham ini oversold. Atau memang lagi jatuh?"**
4. **"Golden cross muncul di 3 saham bluechip minggu ini"**
5. **"Broker mana yang borong BBRI kemarin? Top 3:"**
6. **"3 saham diawasi BEI minggu ini. Ini datanya, bukan gosipnya"** (pola top performer #2)
7. **"Kamu bilang 'target doang, gak naik-naik'. Oke, kita cek datanya."** (seri *Cek Data*, memakai komentar asli)
8. **"'Saham mafia'? Ini 5 hari broker summary-nya."** (balasan komentar, faktual)
9. **"Harga emas perhiasan hari ini vs minggu lalu"** (pola top performer #3, mingguan)
10. **"Pagi ini sebelum 09:00, 5 saham ini layak di-watch"** (slot 08:30)

> Angka di contoh adalah ilustrasi. Wajib diisi data screener asli hari itu.

---

## 5. Desain eksperimen 2 minggu (Q5 + Q6)

**Jendela:** Kamis 19 Nov – Rabu 2 Des 2026 (14 hari). Setup 17–18 Nov.
**Readout:** Threads dibaca duluan (~1 Des). TikTok dibaca 3 Des. Readout yang terpisah mencegah keduanya tercampur dalam satu narasi.

### Arm (3 post/hari, total 42 post)

| Arm | Isi | Format | n |
|---|---|---|---|
| **A: Kontrol** | News requote dari pipeline (sudah lolos filter "tanpa target harga") | Foto, gaya sekarang | 14 |
| **B: Listicle Foto** | Seri data screener, template native TT | Foto 9:16 | 14 |
| **C: Listicle Video** | **Data identik dengan B hari itu** | Video 8–15 detik | 14 |

**Rotasi jam (Latin square):** slot **08:30 / 12:30 / 18:30**. Setiap hari arm berputar slot, jadi tiap arm mendapat tiap slot ~4–5 kali. Hasilnya, efek jam terbaca sebagai **analisis sekunder** tanpa eksperimen terpisah (menjawab Q6).
- Penyesuaian isi per slot: pagi = data kemarin ("untuk di-watch hari ini"), siang = rekap sesi 1 (kalau screener intraday tersedia; kalau tidak, pakai data kemarin), sore = data penutupan hari ini.
- B dan C di hari yang sama ditaruh di slot berbeda. Urutan B/C diacak agar tidak selalu B duluan (yang kedua bisa sedikit ter-kanibalisasi).
- Akhir pekan: listicle = rekap mingguan. Ditandai, dan dibuat analisis sensitivitas tanpa weekend.

**Q6 (jam) secara praktis:** jangan ubah auto-run. TikTok mengambil berita dari antrean dan memposting sesuai slot rotasi. Selisih 08–10 vs 06–08 terlalu kecil untuk diputuskan sekarang. Peluang yang jelas adalah slot 18:30 yang belum dipakai.

### Metrik
- **Primer:** median views per post (dibanding antar-arm, uji Mann-Whitney).
- **Ko-primer:** engagement per 1.000 views = (likes+komentar+share+save)/views×1000. Baseline ≈ <5.
- **Sekunder:** follower delta per minggu, profile views, klik link bio (`utm_source=tiktok&utm_campaign=tt-exp-1119`), avg watch time/completion (arm C, kalau insights menyediakan), % views dari FYP vs Following.
- **Operasional:** menit kerja manusia per post.

### Aturan keputusan (ditetapkan SEKARANG, sebelum data masuk)
- **B menang atas A** jika median views B ≥ **1,5x** A **dan** engagement/1k B ≥ **2x** A, **atau** ≥10 dari 14 post B di atas median A.
- **C menang atas B** jika median views C ≥ **1,3x** B **dan** waktu produksi C ≤ 15 menit/post. Kalau C menang di views tapi kalah di operasional → video jadi 1/hari saja, bukan default.
- Lift 1,0–1,5x → **inkonklusif**: perpanjang 14 hari, bukan menyimpulkan kalah.

### Kill criteria (berhenti lebih awal)
| Pemicu | Aksi |
|---|---|
| Setelah 7 post, median arm B atau C < **0,8x** A (< ~485) **dan** engagement tidak lebih tinggi | Hentikan arm itu, slotnya dialihkan ke arm lain |
| Ada pelanggaran community guidelines / strike / post dihapus | Pause semua arm, review isi |
| Follower turun > 1% dalam 7 hari | Pause dan review |
| Komentar negatif/tuduhan "pompom" naik > 2x baseline di satu arm | Review copy arm itu |
| Waktu manusia untuk TT > **45 menit/hari** rata-rata 3 hari | Kurangi ke 2 post/hari (drop A dulu) |
| **Apa pun yang mengharuskan ubah kode/konfigurasi bersama Threads** | Tunda ke setelah 1 Des, jangan dikerjakan |

---

## 6. Komentar & bot (Q4)

**Balas 20 komentar manual sekarang. Jangan tunggu bot.** Alasannya: volumenya kecil (~30–45 menit), komentarnya sinis/sarkastis (rawan salah tafsir untuk bot), dan isu kepatuhan ("target 3000" jangan sampai dibalas dengan apa pun yang terbaca sebagai rekomendasi).

**Template balasan (data, tidak defensif, tidak ada call):**
- *"target doang naik aik susah" / "cuma target tp gk naik²"* → "Setuju, target itu bukan jaminan. Makanya kami fokus ke data buat di-watch, bukan target. Per hari ini {TICKER}: asing net {sell/buy} {Rp} {n} hari, RSI {x}. Data lengkap gratis, link di bio."
- *"saham mafia"* → "Wajar curiga. Yang bisa dicek objektif: broker summary 5 hari terakhir {TICKER} didominasi {broker} dan volumenya {x}x rata-rata. Kesimpulan tetap di kamu."
- *"target 3000"* → "Kami nggak kasih target harga 🙏 Yang ada data: harga sekarang Rp {x}, MA50 Rp {y}, RSI {z}."
- *"OTW 50 perak…"* → "Datanya: volume {TICKER} 20 hari terakhir {x}% di bawah rata-rata, asing {net}. Memang sepi peminat sejauh ini."

Untuk 2–3 komentar terbaik, buat **video/foto balasan** (seri *Cek Data*, hook #7/#8). Komentar sinis diubah jadi konten.

**Bot:**
- **Selama jendela eksperimen Threads:** semi-otomatis. Agent menarik komentar TT, mengklasifikasi intent, mengisi fakta ticker, lalu menyusun draf. Manusia approve 1x/hari. Logika `tebar_reply_bot` (intent filter + fakta ticker) **boleh diimpor read-only** atau di-fork ke file baru. **Jangan diedit** di tempatnya selama Threads berjalan.
- **Setelah 1 Des:** kalau ≥80% draf disetujui tanpa edit selama 2 minggu → auto-reply untuk intent aman (tanya data, tanya ticker). Intent sinis/tuduhan/minta target tetap lewat antrean manusia.
- Aturan copy bot: tidak boleh ada kata *beli, jual, target, pasti, cuan, naik nih*. Selalu menyebut angka dan sumber data.

---

## 7. Aturan anti-kontaminasi eksperimen Threads

1. **Freeze kode bersama.** Tidak ada perubahan pada pipeline news auto-run, `tebar_reply_bot`, generator slide, atau config yang dipakai loop Threads sampai readout Threads. Semua kerja TT di file/modul/cron baru (`tt_*`).
2. **Proses terpisah.** Job TT punya cron, log, dan state sendiri. Jadwal TT digeser ±10 menit dari job Threads agar tidak berebut rate limit Tebar API. Kalau API error/limit, **TT yang mundur**.
3. **Konten tidak bocor.** Listicle/video TT **tidak di-crosspost** ke Threads atau IG selama jendela eksperimen. Kalau terbukti bagus, baru diadopsi kanal lain setelah readout masing-masing.
4. **Atribusi terpisah.** Semua link TT `utm_source=tiktok`, shortlink namespace `/s/tt-*`. Analisis traffic web Threads hanya menghitung `utm_source=threads`. Kenaikan "direct" selama jendela **tidak** diklaim oleh kanal mana pun.
5. **Prioritas perhatian manusia.** Budget TT maks. 45 menit/hari. Kalau loop Threads butuh intervensi, TT yang dipause, bukan Threads.
6. **Log eksperimen terpisah.** Tabel/JSON `tt_experiment_1119` (post_id, arm, slot, waktu, topik, menit kerja) yang terpisah dari log Threads.
7. **Readout terpisah dan berurutan.** Threads ~1 Des, TT 3 Des. Tidak ada kesimpulan gabungan sebelum keduanya dibaca sendiri-sendiri.

---

## 8. Roadmap 30-60-90 hari

Baseline: median 606 views, engagement/1k <5, +34 follower/bln, 2.042 follower, 0 klik terlacak.
*Semua target di bawah adalah **hipotesis target**, dikalibrasi ulang setelah readout 3 Des.*

### Hari 0–30 (17 Nov – 16 Des): "Perbaiki isi, ukur format"
- Minggu 1: balas komentar, filter kurasi, template listicle, profil/link bio, adaptasi ffmpeg 9:16.
- Minggu 1–3: eksperimen A/B/C (19 Nov – 2 Des), readout 3 Des.
- Minggu 4: terapkan pemenang, mix 60/25/15.
- **Target:** median views **≥ 900** (+50%), engagement/1k **≥ 15**, reply rate komentar **100% < 24 jam**, follower **+80–100/bln**, klik link bio mulai terukur (>0, baseline baru).

### Hari 31–60 (17 Des – 15 Jan): "Konsistensi seri + loop interaksi"
- 3 post/hari dengan seri tetap (Radar Asing pagi, listicle sore, wildcard/Cek Data).
- Bot reply semi→auto untuk intent aman.
- Uji kedua (pilih satu): voice-over vs teks-only (kalau video menang), **atau** panjang carousel 4 vs 7 slide (kalau foto menang).
- **Target:** median **≥ 1.500**, ≥ 1 post/minggu > 5.000, follower **+200/bln** (~2.400 total).

### Hari 61–90 (16 Jan – 14 Feb): "Konversi"
- Seri *Cek Data* reguler, pinned post rotasi, link bio per seri untuk atribusi kasar.
- Evaluasi TT → web: klik link bio/minggu dan konversi ke halaman emiten.
- **Target:** median **2.000–3.000**, follower **2.700–3.000**, klik link bio yang stabil per minggu (angka ditetapkan dari baseline hari 30).

> Kalau di readout 3 Des **tidak ada arm yang ≥1,5x kontrol**, hipotesis utama ("isi adalah masalahnya") melemah. Langkah berikutnya: cek traffic source dan audit hook secara kualitatif sebelum menambah effort, bukan langsung pindah total ke video.

---

## 9. Yang belum diketahui (cek sebelum/saat eksperimen)
- Apakah insights Tebar untuk TT menyediakan traffic source (FYP/Following/Search) dan avg watch time? Ini menentukan apakah diagnosis "kolam uji awal" bisa dikonfirmasi.
- Status akun: bisnis atau personal (berpengaruh ke link bio dan katalog musik). [P]
- Frekuensi posting historis per hari: kalau saat ini 5–7 post/hari, turun ke 3 sendiri bisa menggeser baseline (catat sebagai faktor).
- Apakah screener tersedia intraday untuk slot 12:30.
- Post 6.460: dari mana views-nya? Kalau dari Search, kata kunci di caption jadi tuas yang jauh lebih penting dari dugaan.
