import { test } from "node:test";
import assert from "node:assert";
import { sanitizeAiText, hasCjk, ensureAiDisclaimer, linkifyBoldTickers } from "./ai-sanitize";

test("strip CJK dari teks Indonesia", () => {
  const r = sanitizeAiText("Market lagi喜庆 banget nih — IHSG naik.");
  assert.equal(r.removed, 2);
  assert.equal(r.text.includes("喜庆"), false);
  assert.equal(r.text.includes("banget"), true);
  assert.equal(hasCjk(r.text), false);
});

test("teks bersih tidak berubah", () => {
  const t = "Close 5 Nov: BBCA naik +2,25% ke Rp5.030, volume 1,2 juta lembar.";
  const r = sanitizeAiText(t);
  assert.equal(r.removed, 0);
  assert.equal(r.text, t);
});

test("kata gabungan CJK+Latin tetap utuh setelah strip", () => {
  const r = sanitizeAiText("harga喜庆naik terus bro");
  assert.equal(r.removed, 2);
  assert.equal(r.text.includes("harga"), true);
  assert.equal(r.text.includes("naik terus bro"), true);
});

test("CJK berbagai blok terdeteksi (hiragana/fullwidth)", () => {
  assert.equal(hasCjk("テスト"), true);
  assert.equal(hasCjk("ＡＢＣ"), true);
  assert.equal(hasCjk("ini biasa saja"), false);
});

test("string kosong aman", () => {
  const r = sanitizeAiText("");
  assert.equal(r.removed, 0);
  assert.equal(r.text, "");
});

// ─── ensureAiDisclaimer (loop 9 Nov): guard compliance deterministik ───
test("disclaimer hilang → disisipkan sebelum [FOLLOWUPS]", () => {
  const t = "Skor teknikal CDIA positif, sisanya melemah.\n\n[FOLLOWUPS] Skor dihitung gimana? | AMRT kenapa turun?";
  const r = ensureAiDisclaimer(t);
  assert.equal(r.includes("bukan rekomendasi"), true);
  assert.equal(r.indexOf("bukan rekomendasi") < r.indexOf("[FOLLOWUPS]"), true);
  assert.equal(r.includes("[FOLLOWUPS] Skor dihitung gimana?"), true);
});

test("disclaimer sudah ada → tidak diduplikasi", () => {
  const t = "Asing net buy BBCA Rp524 miliar (close 9 Nov). Data teknikal ya, bukan rekomendasi beli.\n\n[FOLLOWUPS] Kenapa asing pilih BBCA? | ASII kenapa diborong? | BMRI kenapa dilepas?";
  const r = ensureAiDisclaimer(t);
  assert.equal((r.match(/bukan rekomendasi/g) ?? []).length, 1);
  assert.equal(r, t);
});

test("tanpa [FOLLOWUPS] → disclaimer di akhir teks", () => {
  const r = ensureAiDisclaimer("IHSG close 9 Nov naik 0,46% ke 5.073,77.");
  assert.equal(r.endsWith("bukan rekomendasi beli/jual."), true);
});

test("string kosong → tetap kosong (guard tidak menulis tanpa jawaban)", () => {
  assert.equal(ensureAiDisclaimer(""), "");
});

// ─── linkifyBoldTickers (loop 11 Nov): konsistensi format ticker ───
test("bold ticker di allowlist data server → link", () => {
  const stocks = [
    { ticker: "AMRT", close: 960 },
    { ticker: "CBUT.JK", signalScore: 0.53 },
  ];
  const t = "Yang menonjol: **AMRT** naik 3,23% dan **CBUT** skor tertinggi.";
  const r = linkifyBoldTickers(t, stocks);
  assert.equal(r.includes("[AMRT](/stocks/AMRT.JK)"), true);
  assert.equal(r.includes("[CBUT](/stocks/CBUT.JK)"), true);
  assert.equal(r.includes("**AMRT**"), false);
});

test("bold kata non-ticker (BELI/IHSG) TIDAK disentuh walau tidak di allowlist", () => {
  const t = "Jangan **BELI** sekarang, **IHSG** masih merah, lihat **RSI** dulu.";
  const r = linkifyBoldTickers(t, [{ ticker: "BBCA" }]);
  assert.equal(r, t);
});

test("bold ticker yang TIDAK ada di data server → dibiarkan bold (anti mengarang)", () => {
  const t = "**AMRT** ada di data, **ZZZZ** tidak.";
  const r = linkifyBoldTickers(t, [{ ticker: "AMRT" }]);
  assert.equal(r.includes("[AMRT](/stocks/AMRT.JK)"), true);
  assert.equal(r.includes("**ZZZZ**"), true);
});

test("link yang sudah ada tidak diproses ulang / tidak dobel", () => {
  const t = "Awal: **BBCA** dan sudah link [BBRI](/stocks/BBRI.JK).";
  const r = linkifyBoldTickers(t, { ticker: "BBCA.JK", DATA_PERBANDINGAN: { ticker: "BBRI.JK" } });
  assert.equal(r.includes("[BBCA](/stocks/BBCA.JK)"), true);
  assert.equal((r.match(/\[BBRI\]\(\/stocks\/BBRI\.JK\)/g) ?? []).length, 1);
});

test("string kosong → tetap kosong", () => {
  assert.equal(linkifyBoldTickers("", [{ ticker: "BBCA" }]), "");
});

// ─── repair format ticker (loop 19 Nov): bold rusak + bold-dobel ───
test("bold rusak **TICKER](link) → link utuh (kasus battery 19 Nov gibberish)", () => {
  const t = "IHSG turun, dengan **BBCA](/stocks/BBCA.JK) jadi incaran jual asing terbesar (net sell Rp320,30 miliar), sementara **AMMN](/stocks/AMMN.JK) dan **ASII](/stocks/ASII.JK) malah masih dibeli neto.";
  const stocks = [{ ticker: "BBCA" }, { ticker: "AMMN" }, { ticker: "ASII" }];
  const r = linkifyBoldTickers(t, stocks);
  assert.equal(r.includes("**BBCA]"), false);
  assert.equal(r.includes("**AMMN]"), false);
  assert.equal(r.includes("**ASII]"), false);
  assert.equal((r.match(/\[BBCA\]\(\/stocks\/BBCA\.JK\)/g) ?? []).length, 1);
  assert.equal(r.includes("[AMMN](/stocks/AMMN.JK)"), true);
});

test("bold-dobel **T** [T](link) → link saja (kasus battery 19 Nov IHSG)", () => {
  const t = "asing net sell di **BBCA** [BBCA](/stocks/BBCA.JK) sampai Rp320,30 miliar, ditambah **BMRI** [BMRI](/stocks/BMRI.JK).";
  const stocks = [{ ticker: "BBCA" }, { ticker: "BMRI" }];
  const r = linkifyBoldTickers(t, stocks);
  assert.equal(r.includes("**BBCA**"), false);
  assert.equal((r.match(/\[BBCA\]\(\/stocks\/BBCA\.JK\)/g) ?? []).length, 1);
  assert.equal((r.match(/\[BMRI\]\(\/stocks\/BMRI\.JK\)/g) ?? []).length, 1);
});

test("repair hanya allowlist: bold rusak ticker tak dikenal dibiarkan (anti mengarang)", () => {
  const t = "**ZZZZ](/stocks/ZZZZ.JK) bukan saham di data.";
  const r = linkifyBoldTickers(t, [{ ticker: "BBCA" }]);
  assert.equal(r, t);
});

test("bold-dobel ticker tak dikenal dibiarkan utuh", () => {
  const t = "**ZZZZ** [ZZZZ](/stocks/ZZZZ.JK) tidak ada di data.";
  const r = linkifyBoldTickers(t, [{ ticker: "BBCA" }]);
  assert.equal(r, t);
});

test("allowlist kosong → teks utuh tanpa perubahan", () => {
  const t = "ini **teks** biasa tanpa ticker.";
  assert.equal(linkifyBoldTickers(t, { foo: "bar" }), t);
});

// ─── lapis-9 (loop 24 Nov): allowlist += konteks pasar ───
test("ticker asing dari pasarCtx ikut ber-link (kasus nyata eval #5/#7)", () => {
  const t = "Asing net buy **BBCA** Rp409 miliar dan **BMRI** Rp168 miliar; keluar dari **TLKM** dan **TPIA**.";
  const pasar = {
    ihsg: { close: 5241.58, arah: "IHSG naik 0,49% ke 5.241,58" },
    foreignNetBuy: [{ ticker: "BBCA", netRp: 409.0 }, { ticker: "BMRI", netRp: 168.02 }],
    foreignNetSell: [{ ticker: "TLKM", netRp: -57.03 }, { ticker: "TPIA", netRp: -41.2 }],
  };
  const r = linkifyBoldTickers(t, [[{ ticker: "ACES" }], pasar]);
  assert.equal(r.includes("[BBCA](/stocks/BBCA.JK)"), true);
  assert.equal(r.includes("[BMRI](/stocks/BMRI.JK)"), true);
  assert.equal(r.includes("[TLKM](/stocks/TLKM.JK)"), true);
  assert.equal(r.includes("[TPIA](/stocks/TPIA.JK)"), true);
});

test("IHSG dari pasarCtx TIDAK pernah ber-link (indeks, bukan emiten)", () => {
  const t = "**IHSG** naik ke 5.241,58 hari ini.";
  const pasar = { ihsg: { arah: "IHSG naik 0,49%", ticker: "IHSG" } };
  const r = linkifyBoldTickers(t, pasar);
  assert.equal(r.includes("[IHSG](/stocks/IHSG.JK)"), false);
  assert.equal(r, t);
});

test("multi-source: array source dengan nested stock objects terkumpul semua", () => {
  const t = "**BBRI** dan **BBCA** dibandingkan.";
  const r = linkifyBoldTickers(t, [{ ticker: "BBRI.JK" }, [{ ticker: "BBCA" }]]);
  assert.equal(r.includes("[BBRI](/stocks/BBRI.JK)"), true);
  assert.equal(r.includes("[BBCA](/stocks/BBCA.JK)"), true);
});

test("token bukan pola 4-kapital tak masuk allowlist; IHSG di-exclude walau di-source", () => {
  const t = "**IHSG** dan **jkse** dan **Bca** tetap polos.";
  const pasar = { ihsg: { ticker: "IHSG", source: "db" }, catatan: "jkse" };
  const r = linkifyBoldTickers(t, pasar);
  assert.equal(r, t);
});

test("regresi: listing screener tetap ber-link via stocks[] (perilaku lama utuh)", () => {
  const t = "**ARTA** skor 0,72 paling menonjol.";
  const stocks = [{ ticker: "ARTA", name: "PT" }];
  const r = linkifyBoldTickers(t, stocks);
  assert.equal(r.includes("[ARTA](/stocks/ARTA.JK)"), true);
});


// ─── normalizeUnit (loop 16 Nov): konsistensi satuan "M" → "miliar" ───
import { normalizeUnit } from "./ai-sanitize";

test("Rp X M → Rp X miliar (kasus nyata eval #9)", () => {
  const t = "list (Rp57,64 M dan Rp56,68 M) — ANTM keluar";
  const r = normalizeUnit(t);
  assert.equal(r.includes("Rp57,64 miliar"), true);
  assert.equal(r.includes("Rp56,68 miliar"), true);
  assert.equal(r.includes(" M"), false);
});

test("desimal tunggal Rp65,6 M → miliar (eval #4)", () => {
  assert.equal(normalizeUnit("nilai Rp65,6 M saja"), "nilai Rp65,6 miliar saja");
});

test("campuran miliar + M dalam kalimat sama → jadi konsisten", () => {
  const t = "BBRI Rp274,51 miliar, GOTO Rp57,64 M.";
  const r = normalizeUnit(t);
  assert.equal(r, "BBRI Rp274,51 miliar, GOTO Rp57,64 miliar.");
});

test("tanpa prefix Rp → tidak disentuh (volume lembar aman)", () => {
  const t = "volume 57,64 M lembar tadi.";
  assert.equal(normalizeUnit(t), t);
});

test("'M' menempel kata lain (Market) → tidak disentuh", () => {
  const t = "Rp5 Miliar sudah oke, Market cap besar";
  assert.equal(normalizeUnit(t), t);
});

test("sudah 'miliar' → utuh (idempotent)", () => {
  const t = "net buy Rp274,51 miliar.";
  assert.equal(normalizeUnit(t), t);
});

test("string kosong → tetap kosong", () => {
  assert.equal(normalizeUnit(""), "");
});

// ─── neutralizeFollowupFraming (loop 17 Nov): chip [FOLLOWUPS] netral ───
import { neutralizeFollowupFraming } from "./ai-sanitize";

test("chip 'layak dibeli?' → diganti chip netral (kasus juri 16 Nov)", () => {
  const t = "RSI BBCA 52,94 netral.\n\nData teknikal ya, bukan rekomendasi beli/jual.\n\n[FOLLOWUPS] Layak dibeli? | Kenapa RSI-nya netral? | Support di mana?";
  const r = neutralizeFollowupFraming(t);
  assert.equal(/layak dibeli/i.test(r), false);
  assert.equal(r.includes("Apa risiko utama yang perlu dipantau?"), true);
  assert.equal(r.includes("Kenapa RSI-nya netral?"), true); // chip netral utuh
  assert.equal(r.includes("[FOLLOWUPS]"), true);
});

test("chip 'layak dikumpul' + 'waktunya jual' → dua-duanya diganti, chip faktual utuh", () => {
  const t = "[FOLLOWUPS] Layak dikumpul perlahan? | Sudah waktunya jual? | Emisi obligasi kapan?";
  const r = neutralizeFollowupFraming(t);
  assert.equal(/dikumpul/i.test(r), false);
  assert.equal(/waktunya jual/i.test(r), false);
  assert.equal(r.includes("Bagaimana tren jangka pendeknya?"), true);
  assert.equal(r.includes("Emisi obligasi kapan?"), true); // faktual → tidak disentuh
});

test("pertanyaan faktual 'Asing beli saham apa?' → TIDAK disentuh", () => {
  const t = "[FOLLOWUPS] Asing beli saham apa kemarin? | Kenapa BBRI diborong? | IHSG naik berapa?";
  assert.equal(neutralizeFollowupFraming(t), t);
});

test("tanpa [FOLLOWUPS] → teks utuh", () => {
  const t = "Layak dibeli? tanpa marker apapun.";
  assert.equal(neutralizeFollowupFraming(t), t);
});

test("badan jawaban yang menyebut 'layak beli' tetap utuh (hanya chip disentuh)", () => {
  const t = "Kalau kriterianya terpenuhi baru dipertimbangkan layak beli.\n\n[FOLLOWUPS] Layak dibeli sekarang? | RSI artinya apa?";
  const r = neutralizeFollowupFraming(t);
  assert.equal(r.startsWith("Kalau kriterianya terpenuhi baru dipertimbangkan layak beli."), true);
  assert.equal(/Layak dibeli sekarang/.test(r), false);
});

// ── Loop 18 Nov: enforceKeyLevels (lapis-7) ──
import { enforceKeyLevels } from "./ai-sanitize";

const CTX_INCO = {
  ticker: "INCO.JK", name: "Vale Indonesia", close: 3390,
  sma20: 3505, sma50: 4011.4, support1: 3350, resistance1: 3410,
};

test("digit-drop support dibangun ulang dari context", () => {
  const t = "Level kunci: support terdekat Rp3.350 (jarak cuma 1,2%), resistance Rp3.410 (jarak 0,6%) — harga emang lagi di banjir palang; validnya bias turun kalau support 1.350 kebocor, support berikut Rp2.960.";
  const r = enforceKeyLevels(t, CTX_INCO);
  assert.equal(r.includes("support 1.350"), false);
  assert.equal(r.includes("Rp3.350 kebocor"), true);
});

test("Rp-prefixed sehat tidak diubah", () => {
  const t = "Support Rp3.350 penting; resistance Rp3.410 juga.";
  assert.equal(enforceKeyLevels(t, CTX_INCO), t);
});

test("relasi SMA terbalik dibetulkan (close di atas tapi bilang di bawah)", () => {
  const t = "Tren justru membaik: harga +9% dalam 20 hari, sudah di atas SMA20 (Rp5.204), cuma masih di bawah SMA50 (Rp5.708).";
  const ctx = { ticker: "BBCA.JK", close: 5750, sma20: 5204, sma50: 5708 };
  const r = enforceKeyLevels(t, ctx);
  assert.equal(r.includes("di bawah SMA50"), false);
  assert.equal(r.includes("di atas SMA50"), true);
});

test("relasi SMA sudah benar tidak disentuh", () => {
  const t = "harga masih di bawah SMA50 (Rp4.011).";
  const r = enforceKeyLevels(t, CTX_INCO);
  assert.equal(r.includes("di bawah SMA50"), true);
});

test("multi-saham: kalimat tanpa ticker tidak dipatch salah emiten", () => {
  const t = "support 1.350 bocor = bias turun.";
  const r = enforceKeyLevels(t, [CTX_INCO, { ticker: "TINS.JK", close: 1020, support1: 990, resistance1: 1080 }]);
  // dua kandidat & tak ada ticker disebut → ambiguous → dibiarkan (anti false-positive)
  assert.equal(r, t);
});

test("angka skor bertanda & persen tidak disentuh", () => {
  const t = "skor sinyal -0,44 dan jarak support 1,2% dari harga.";
  assert.equal(enforceKeyLevels(t, CTX_INCO), t);
});

// ── Loop 23 Nov (juri eval #4): bentuk tanpa nilai + jalur COMPARE ──
const CTX_ANTM = {
  ticker: "ANTM.JK", close: 2670, sma20: 2680, sma50: 2915,
};

test("kasus asli eval #4: klaim 'di atas SMA20-nya' utk INCO selisih Rp1 dibalik", () => {
  const t = "dua-duanya masih di bawah SMA20 dan SMA50 (tren jangka pendek-menengah belum pulih), tapi INCO closenya udah menembus balik di atas SMA20-nya cuma selisih Rp1 — konfirmasi paling awal kalau besok tetap di atasnya.";
  const r = enforceKeyLevels(t, [CTX_ANTM, CTX_INCO]);
  // INCO close 3.390 < sma20 3.505 → klaim 'di atas' salah → 'di bawah'
  assert.equal(r.includes("di bawah SMA20-nya"), true);
  assert.equal(r.includes("menembus balik di atas SMA20-nya"), false);
});

test("bentuk tanpa nilai: ticker paling dekat = pemilik klausa (dua klausa benar → utuh)", () => {
  const t = "BBCA close Rp5.675 masih di atas SMA20-nya, sementara BBRI di bawah SMA20-nya.";
  const r = enforceKeyLevels(t, [
    { ticker: "BBCA.JK", close: 5675, sma20: 5291 },
    { ticker: "BBRI.JK", close: 3070, sma20: 3100 },
  ]);
  // BBCA 5675>5291 = benar di atas; BBRI 3070<3100 = benar di bawah → teks utuh
  assert.equal(r, t);
});

test("bentuk tanpa nilai: relasi salah pada ticker kedua dibetulkan", () => {
  const t = "BBCA di atas SMA20-nya, sementara BBRI juga di atas SMA20-nya padahal datanya beda.";
  const r = enforceKeyLevels(t, [
    { ticker: "BBCA.JK", close: 5675, sma20: 5291 },
    { ticker: "BBRI.JK", close: 3070, sma20: 3100 },
  ]);
  // klausa BBCA benar (5675 > 5291) → utuh; klausa BBRI salah (3070 < 3100) → dibalik
  assert.equal(r.includes("BBCA di atas SMA20-nya"), true);
  assert.equal(r.includes("BBRI juga di atas SMA20-nya"), false);
  assert.equal(r.includes("BBRI juga di bawah SMA20-nya"), true);
});

test("bentuk tanpa nilai: single-saham tanpa ticker eksplisit tetap ter-ground", () => {
  const t = "Momentumnya oke, sudah di atas SMA20-nya dan MACD positif.";
  const r = enforceKeyLevels(t, { ticker: "INCO.JK", close: 3390, sma20: 3505 });
  assert.equal(r.includes("di bawah SMA20-nya"), true);
});

test("kalimat banding generik tanpa ticker (dua kandidat) tetap dibiarkan", () => {
  const t = "dua-duanya masih di bawah SMA20 dan SMA50, tapi satu mendekat.";
  const r = enforceKeyLevels(t, [CTX_ANTM, CTX_INCO]);
  assert.equal(r, t);
});
