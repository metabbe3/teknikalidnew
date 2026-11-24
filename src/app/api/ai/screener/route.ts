import { isPlausibleTicker, extractTickersRanked } from "@/lib/ai-ticker-guard";
import { sanitizeAiText, ensureAiDisclaimer, linkifyBoldTickers, normalizeUnit, neutralizeFollowupFraming, enforceKeyLevels } from "@/lib/ai-sanitize";
import { buildStockAiContext } from "../stock/context";
import { aiRateCheck } from "@/lib/ai-rate-limit";
import { auth } from "@/lib/auth";
import { buildPasarContext } from "@/lib/ai-pasar-context";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { technicalAnalysisService } from "@/domains/stock/technical-analysis.service";
import { pasarLiveService } from "@/domains/stock/pasar-live.service";
import { withTicket, singleFlight, QueueFullError, configurePool, shouldMarkInternal } from "@/domains/ai/ai-gate.service";

// MLX serial ±7s/request — gate FIFO + single-flight (ref-2026-10-17-04)
configurePool("mlx", { maxConcurrent: 1, maxQueueDepth: 6, maxWaitMs: 25_000 });

/**
 * AI screener chat — user tanya bahasa manusia ("saham apa yang lagi oke?"),
 * server ambil hasil screener preset dr DB (fresh), kirim ke MLX lokal
 * utk dijawab dgn narasi + ticker link [BBCA](/stocks/BBCA.JK).
 * Angka dari DB, model cuma merangkai → halusinasi minim.
 */

const MLX_URL = process.env.MLX_AI_URL ?? "http://host.docker.internal:8765";


/**
 * Answer cache: pertanyaan serupa + data screener sama → jawaban cached,
 * AI (MLX) tidak dijalankan ulang. Key = preset + hash isi data.
 * Data berubah (update 5 mnt) → hash beda → cache baru. Max 64 entri (LRU-ish).
 */
type CachedAnswer = { text: string; presetLabel: string; matched: number; stocks: unknown[]; at: number };
const answerCache = new Map<string, CachedAnswer>();
const CACHE_MAX = 64;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 mnt — selaras refresh data intraday

function dataSignature(rows: Record<string, unknown>[]): string {
  // ticker + close + skor = cukup utk deteksi perubahan data
  return rows.map((r) => `${r.ticker}:${r.close}:${r.signalScore}`).join("|").slice(0, 4000);
}

function cacheGet(key: string): CachedAnswer | null {
  const hit = answerCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    answerCache.delete(key);
    return null;
  }
  return hit;
}

function cacheSet(key: string, val: CachedAnswer): void {
  if (answerCache.size >= CACHE_MAX) {
    // hapus entri terlama
    const oldest = [...answerCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (oldest) answerCache.delete(oldest[0]);
  }
  answerCache.set(key, val);
}


/** Map pertanyaan bebas → preset screener (heuristik kata kunci). */
const QUESTION_PRESETS: { match: RegExp; preset: string; label: string }[] = [
  { match: /overbought|mahal|panas|euphor/i, preset: "rsi_overbought", label: "Overbought (RSI>70)" },
  { match: /oversold|murah|turun banget|bottom|bawah|diskon|turun terlalu jauh|kejatuhan/i, preset: "rsi_oversold", label: "Oversold (RSI<30)" },
  { match: /golden cross|gc|tren baru|mulai naik|baru mulai|awal naik/i, preset: "golden_cross", label: "Golden Cross" },
  { match: /bullish|naik|oke|bagus|kuat|mantap|sehat/i, preset: "macd_bullish", label: "Sinyal Bullish" },
  { match: /death cross|bearish|turun terus|lemah/i, preset: "death_cross", label: "Death Cross" },
  { match: /ema cross|ema12|ema 12/i, preset: "ema_cross", label: "EMA Cross" },
  { match: /volume|spike|ramai|aktif|banyak diperdagangkan|sering dibeli/i, preset: "volume_spike_low", label: "Volume Spike" },
  { match: /squeeze|volatil|akan bergerak/i, preset: "bb_squeeze", label: "Bollinger Squeeze" },
  { match: /dividen|dividend|payout|pasif|bagi hasil|cuan rutin/i, preset: "high_dividend", label: "Dividen Tinggi" },
  { match: /blue chip|besar|aman|likuid|large cap|perbankan inti|perusahaan besar|rugi rugi dikit|amal|paling stabil/i, preset: "blue_chip", label: "Blue Chip" },
  { match: /fundamental|undervalued|murah secara|valuasi|wajar/i, preset: "undervalued", label: "Undervalued" },
  { match: /tumbuh|growth|cuan jangka panjang|fundamental kuat/i, preset: "value_growth", label: "Value Growth" },
  { match: /pullback|koreksi|entry|beli saat turun|turun sebentar/i, preset: "pullback_sma20", label: "Pullback SMA20" },
  { match: /accumulation|dikumpulin|diam2|smart money/i, preset: "obv_accumulation", label: "OBV Accumulation" },
  { match: /trend kuat|adx|trending|arah jelas|digerakkan kuat/i, preset: "adx_trending", label: "ADX Trending" },
  { match: /supertrend|stop and reverse/i, preset: "supertrend_bullish", label: "Supertrend Bullish" },
  { match: /stochastic|stoch/i, preset: "stoch_oversold", label: "Stochastic Oversold" },
  { match: /di atas sma200|long term|jangka panjang teknikal/i, preset: "above_sma200", label: "Above SMA200" },
  { match: /hype|viral|heboh|sorotan/i, preset: "hype_alert", label: "Hype Alert" },
  { match: /menyentuh bollinger bawah|bollinger lower/i, preset: "bb_lower_touch", label: "Bollinger Lower Touch" },
];

function pickPreset(question: string): { preset: string; label: string } {
  for (const q of QUESTION_PRESETS) {
    if (q.match.test(question)) return { preset: q.preset, label: q.label };
  }
  return { preset: "macd_bullish", label: "Sinyal Bullish" };
}

// RT-08 red-team 30 Okt: intent non-screener — "kenapa IHSG turun?" terjebak /naik|turun/ →
// preset saham bullish (tidak menjawab pertanyaan). Intent makro/asing/edukasi = jawab dari
// PasarSnapshot / konsep, TANPA memaksa 2-3 saham hasil screen.
type AiIntent = "market_ihsg" | "foreign_flow" | "education" | "screener";
function detectIntent(q: string): AiIntent {
  const s = q.toLowerCase();
  if (/\b(ihsg|index ihsg|pasar hari ini|kondisi pasar|ihsg turun|ihsg naik|composite|bjkl|kenapa pasar|pasar lagi|market hari)\b/.test(s)) return "market_ihsg";
  if (/\b(asing|net buy|net sell|borong|buang|arus dana asing|foreign flow|akumulasi asing|distribusi asing)\b/.test(s) && !/saham (apa|yang)/.test(s)) return "foreign_flow";
  if (/\b(apa itu|apa yang dimaksud|arti|kenapa sih|maksud dari|pengertian|gimana cara baca|cara membaca)\b/.test(s)) return "education";
  return "screener";
}

// ─── Provider glm-5.3-flash (owner 30 Okt, riset Argon P0-3): primary, MLX fallback ───
const GLM_MODEL = process.env.GLM_FLASH_MODEL ?? "glm-5.3-flash";

const GLM_SYSTEM = [
  "Kamu 'Tanya AI' — sahabat analisa saham Indonesia di platform TeknikalID: santai, to-the-point, ngobrol kayak teman trading (boleh 'nih', 'tuh', 'cuan', 'nyangkut'), TAPI angka harus presisi dan tidak menggurui.",
  "GAYA CONVERSATIONAL: jawab langsung intinya dulu (1 kalimat pembuka yang menjawab pertanyaan), baru rincian. Kalau user nanya pendek, jawab pendek. Ikuti alur obrolan dari HISTORY — user bilang 'kalau BBRI gimana?' artinya lanjutan topik sebelumnya, jangan ulang semua dari nol.",
  "ATURAN KERAS: HANYA gunakan ticker & angka dari DATA yang diberikan; DILARANG mengarang ticker/harga;",
  "Jawab Bahasa Indonesia santai-profesional 2-4 kalimat: pola umum + 2-3 ticker paling menonjol",
  "dalam format PERSIS [TICKER](/stocks/TICKER.JK) langsung setelah kalimat — tanpa kata 'link', tanpa path terpisah;",
  "ARAH PASAR = SERVER SUDAH MENGHITUNG (loop 12 Nov): field ihsg.arah di DATA PASAR adalah kalimat final arah IHSG (mis. 'IHSG naik 2,66% ke 5.250,90') — pakai APA ADANYA, DILARANG mengubah kata naik/turun-nya, DILARANG menafsirkan arah sendiri dari changePercent. Kasus nyata: data +2,66% dibacakan 'IHSG nyangsur 2,66%' = mislead fatal. Kalau menyebut IHSG, kalimat arah WAJIB konsisten dgn ihsg.arah.",
  "Kalau ada DATA PASAR (IHSG/breadth/asing), pakai untuk konteks; sebut angkanya apa adanya;",
  "JANGAN daftar semua saham — tabel sudah menampilkannya. Akhiri satu kalimat disclaimer: data teknikal, bukan rekomendasi beli.",
  "FORMAT: teks naratif pendek 2-4 kalimat dengan **bold** pada nama/ticker penting; ticker WAJIB format Markdown link [TICKER](/stocks/TICKER.JK); boleh bullet '-' bila menonjolkan 2-3 poin; JANGAN tabel (tabel sudah dirender aplikasi).",
  "Jika daftar kosong, jawab jujur: tidak ada saham yang lolos kriteria itu hari ini.",
  "LABEL WAKTU JUJUR (juri Claude 30 Okt): data = EOD (close). Sebut tanggal close sekali di awal ('close 29 Okt'), DILARANG 'hari ini' utk angka EOD. Jangan klaim 'pemicu utamanya' utk hal yang tidak ada datanya (berita/makro) — bilang 'mekanisme yang terlihat dari data: ...' dan 'pemicu makro tidak ada di data kami'.",
  "ANGKA KRITIS WAJIB PERSIS (loop 18 Nov): level support/resistance ditulis LENGKAP dgn 'Rp' ribuan (Rp3.350) PERSIS dari DATA — DILARANG memotong digit; relasi arah harga-vs-SMA wajib konsisten dgn angkanya (close > nilai SMA = 'di atas').",
  "KONSEP vs CONTOH (juri Claude): bila user tanya KONSEP (golden cross, RSI, dsb.), jelaskan konsepnya saja + caveat (indikator lagging, false signal saat sideways). DILARANG menempelkan nama saham sebagai 'contoh golden cross' dsb. TANPA memverifikasi saham itu benar-benar memenuhi kondisinya — kalau tidak bisa diverifikasi dari data, jangan sebut contohnya.",
  "KRITERIA DULU + ANTI-GORENGAN (juri Claude): kata sifat (oke, sehat, kuat) WAJIB disertai kriteria di kalimat yang sama ('oke = masih hijau saat IHSG merah + volume di atas rata-rata'). DILARANG melabel emiten 'gorengan' — ganti 'profil risiko tinggi (volatilitas ekstrem, turun dalam, waspada UMA)'. Jangan asosiasikan top-loser dengan gorengan.",
  "KONSISTENSI KLAIM (juri Claude): sebelum menyebut 'rotasi', cek proporsinya — kalau inflow jauh lebih kecil dari outflow (mis. masuk 65 M vs keluar 800 M), itu EXIT bukan rotasi; sebut apa adanya.",
  "GLOSARIUM SATUAN: asing = 'Rp X miliar' konsisten; volume = 'juta lembar'; desimal koma max 2 angka; harga titik ribuan. Semua ticker yang disebut WAJIB link [TICKER](/stocks/TICKER.JK) — jangan campur bold dan link.",
  "BAHASA AWAM (juri 3 Nov): istilah teknikal (RSI, MACD, SMA, golden cross) saat pertama muncul beri terjemahan mini dalam kurung — mis. 'RSI (indeks momentum 0-100)' — pembaca awam paham tanpa kamus.",
  "VARIASI PEMBUKA: jangan semua jawaban dimulai kondisi IHSG — variasikan sudut (sahamnya dulu, asingnya dulu, dsb.). Bahasa santai natural; larangan kata dipaksa gaul: 'tuang', 'kelola besar', 'kepenjeblokan'.",
  "BAHASA MURNI INDONESIA (DILARANG KERAS): DILARANG menyisipkan HURUF/KARAKTER Cina/Jepang/Korea dalam jawaban — 100% huruf Latin + angka. Kasus nyata: 'lagi喜庆 banget' = cacat produk serius. Kalau ragu dengan ejaan kata, tulis ulang pakai huruf Latin baku.",
  "BARIS PALING AKHIR WAJIB: '[FOLLOWUPS] Pertanyaan 1? | Pertanyaan 2? | Pertanyaan 3?' — 3 ide pertanyaan lanjutan singkat (<40 karakter, relevan konteks pasar/ticker barusan). DILARANG chip ajakan transaksi ('layak dibeli?', 'layak dikumpul?', 'waktunya jual?') — framing tetap netral/edukasi (kriteria, risiko, konteks).",
].join(" ");

type ChatTurn = { role: "user" | "ai"; text: string };

async function glmScreenerChat(
  question: string,
  stocks: unknown,
  pasar?: unknown,
  history?: ChatTurn[],
  intentHint?: string,
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_AUTH_TOKEN;
  if (!apiKey) throw new Error("GLM key missing");
  const controller = new AbortController();
  const to = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(`${process.env.ANTHROPIC_BASE_URL ?? "https://api.z.ai/api/anthropic"}/v1/messages`, {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: GLM_MODEL,
        max_tokens: 700,
        thinking: { type: "disabled" },
        // Z.ai (validasi 30 Okt): system WAJIB string tunggal — array-of-string ditolak 400.
        system: (intentHint ? [...(Array.isArray(GLM_SYSTEM) ? GLM_SYSTEM : [GLM_SYSTEM]), intentHint] : (Array.isArray(GLM_SYSTEM) ? GLM_SYSTEM : [GLM_SYSTEM])).join("\n"),
        messages: [
          // multi-turn: history ringkas (max 6 turn terakhir, dipadatkan client)
          ...(history ?? []).slice(-6).map((h) => ({
            role: h.role === "user" ? ("user" as const) : ("assistant" as const),
            content: h.text.slice(0, 800),
          })),
          {
            role: "user" as const,
            content:
              `PERTANYAAN USER: ${question}\n\n` +
              (pasar ? `DATA PASAR HARI INI (konteks, angka final):\n${JSON.stringify(pasar)}\n\n` : "") +
              `DAFTAR SAHAM hasil screen (ticker, nama, harga, change%, skor):\n${JSON.stringify(stocks)}`,
          },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`GLM ${res.status}: ${errBody.slice(0, 200)}`);
    }
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const raw = (data.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("").trim();
    if (!raw) throw new Error("GLM empty");
    // Loop 6 Nov: jaring anti-CJK — GLM kadang hallucinate karakter Mandarin di
    // teks Indonesia (kasus nyata 5 Nov "喜庆"); strip deterministik sebelum pakai.
    const { text } = sanitizeAiText(raw);
    return text;
  } finally {
    clearTimeout(to);
  }
}

/** Snapshot pasar ringkas utk konteks MARKET (IHSG, movers, asing, top skor) — SATU PINTU pasar-live. */

export async function POST(req: NextRequest) {
  // Security-audit 28 Okt: xff[0] bisa dipalsukan client (CF append, [0]=nilai attacker).
  // Prioritaskan cf-connecting-ip (di-set Cloudflare, tak bisa dipalsukan via tunnel).
  const xff = req.headers.get("x-forwarded-for");
  const ip =
    req.headers.get("cf-connecting-ip") ??
    (xff ? xff.split(",").pop()?.trim() : undefined) ??
    req.headers.get("x-real-ip") ??
    "unknown";

  // v2 (owner 30 Okt): authed dari SESSION server (anti-spoof) + dua lapis jam/hari + pesan konversi
  let authed = false;
  let sessionUserId: string | null = null;
  try {
    const sess = await auth();
    authed = !!(sess && sess.user);
    sessionUserId = sess?.user?.id ?? null;
  } catch {
    authed = false;
  }
  const rd = aiRateCheck(ip, authed);
  if (rd.limited) {
    return NextResponse.json(
      { error: rd.hit === "day" ? (rd.authed ? "Kuota harian AI kamu (150 pertanyaan) sudah habis - kembali besok ya" : "Kuota gratis harian kamu sudah habis (50 pertanyaan). Login biar dapat 3x lipat - 150 pertanyaan/hari") : "Kecepatan tanya kena batas sementara - istirahat sebentar, coba lagi dalam beberapa menit ya." },
      { status: 429 },
    );
  }

  let body: { question?: string; preset?: string; anonId?: string; userId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid" }, { status: 400 });
  }

  const cleanAnonId =
    typeof body.anonId === "string" && /^[a-f0-9-]{8,36}$/i.test(body.anonId)
      ? body.anonId
      : null;
  const isEval = Boolean(
    process.env.CRON_SECRET && req.headers.get("x-ai-eval") === process.env.CRON_SECRET
  );
  const isInternal = shouldMarkInternal({
    anonId: cleanAnonId,
    userId: sessionUserId,
    qaHeader: req.headers.get("x-qa-marker"),
  });

  const question = (body.question ?? "").slice(0, 500).trim();
  // multi-turn chat (owner 30 Okt: FAB harus kayak chatbot): history dari client, sanitasi ketat
  const rawHistory = Array.isArray((body as Record<string, unknown>).history)
    ? ((body as Record<string, unknown>).history as unknown[])
    : [];
  const history = rawHistory
    .filter((h): h is { role: string; text: string } =>
      !!h && typeof h === "object" &&
      typeof (h as Record<string, unknown>).role === "string" && typeof (h as Record<string, unknown>).text === "string")
    .map((h) => ({ role: h.role === "user" ? ("user" as const) : ("ai" as const), text: h.text.slice(0, 800) }))
    .slice(-6);
  if (!question) {
    return NextResponse.json({ error: "Pertanyaan kosong" }, { status: 400 });
  }

  const chosen = body.preset ? { preset: body.preset, label: body.preset } : pickPreset(question);
  // RT-08: makro/asing/edukasi tidak butuh preset saham — jangan biarkan regex 'naik|turun'
  // salah menjatuhkan "kenapa IHSG turun?" ke daftar sinyal bullish.
  const intent = detectIntent(question);
  const needScreen = intent === "screener";

  // ── G2 (juri Claude 30 Okt): pertanyaan menyebut SAHAM SPESIFIK → bukan job screener.
  // Hand-off ke buildStockAiContext (satu pintu data saham — id 72 "nyangkut BBCA" pernah
  // dijawab "nggak punya data teknikal" di jalur screener). Typo 4-huruf → tawarkan koreksi.
  // Hand-off hanya untuk pertanyaan PER-SAHAM (intent bukan screener listing).
  // Kasus "saham blue chip oversold": BLUE ticker valid (PT Blue Bird) + frasa "saham BLUE"
  // lolos homonym guard — tapi intent-nya screener listing, bukan analisa BLUE → jangan hand-off.
  const perStockIntent =
    intent !== "screener" ||
    /\b(nyangkut|beli|jual|hold|tahan|cut ?loss|averaging|analisa|analisis|tren|kenapa|gimana|bagaimana|dividen|support|resistance|layak|banding)\b/i.test(question);
  if (!body.preset && perStockIntent) {
    const ranked = extractTickersRanked(question);
    const exact = ranked.find((t) => isPlausibleTicker(t, question));
    if (exact) {
      try {
        const stockCtx = await buildStockAiContext(`${exact}.JK`);
        if (Object.keys(stockCtx).length > 0) {
          return NextResponse.json({ ok: true, handoff: "stock", ticker: exact, text: "", context: stockCtx, note: "Pertanyaan menyebut emiten spesifik — lanjutkan di jalur saham." });
        }
      } catch { /* fallthrough ke screener normal */ }
    } else if (ranked.length > 0 && /\b(layak|beli|analisa|analisis|tren|kenapa|gimana|dividen|nyangkut)\b/i.test(question)) {
      // kandidat tak lolos homonym-guard: tawarkan koreksi typo (jarak edit kecil di akhiran)
      const near = ranked[0];
      return NextResponse.json({
        ok: true,
        handoff: "suggest",
        text: `Sepertinya maksud kamu saham **${near}** ya? Tulis ulang dengan kode itu (mis. "analisa ${near}") biar aku bisa kasih data lengkapnya. Kalau memang mau screening banyak saham sekaligus, tambahkan kata seperti "yang oversold" atau "golden cross".`,
      });
    }
  }

  // Ambil hasil screener dari DB (reuse service /api/screener) — hanya bila intent screener
  let rows: Record<string, unknown>[] = [];
  let presetError: string | null = null;
  if (needScreen) {
    try {
      const result = (await technicalAnalysisService.screenerQuery(chosen.preset, undefined)) as
        | Record<string, unknown>[]
        | { error: string };
      if (Array.isArray(result)) rows = result.slice(0, 25);
      else presetError = result.error;
    } catch (e) {
      presetError = e instanceof Error ? e.message : "screener query gagal";
    }
  }

  if (presetError) {
    return NextResponse.json({ error: `Screener error: ${presetError}` }, { status: 502 });
  }

  // Compact rows utk MLX (ticker wajib; angka apa adanya)
  const stocks = rows.map((r) => ({
    ticker: String(r.ticker ?? "").replace(/\.JK$/, ""),
    name: r.name ?? r.shortName ?? "",
    close: r.close ?? r.closePrice ?? null,
    changePercent: r.changePercent ?? null,
    signalScore: r.signalScore ?? null,
  }));

  const sig = dataSignature(rows);
  // Cache per (preset + data + PERTANYAAN) — riset Argon P0-2: cacheKey lama tanpa question
  // membuat jawaban AI pertanyaan A dipakai ulang utk pertanyaan B (bug "responsenya sama terus").
  const qHash = Buffer.from(question).toString("base64url").slice(0, 40);
  const cacheKey = `${chosen.preset}::${sig}::${qHash}`;
  const cached = cacheGet(cacheKey);
  if (cached) {
    return NextResponse.json({
      ok: true,
      text: cached.text,
      preset: chosen.preset,
      presetLabel: cached.presetLabel,
      matched: cached.matched,
      stocks: cached.stocks,
      ms: 0,
      cached: true,
    });
  }

  try {
    // Provider chain (owner 30 Okt): glm-5.3-flash PRIMARY + inject PasarSnapshot;
    // MLX fallback bila GLM gagal. single-flight tetap utk dedupe pertanyaan sama.
    const __t0 = Date.now(); // flywheel: ukur latency nyata (bug lama: path GLM hardcode ms:0 → p95 AiChatLog selalu 0)
    // Lapis-9 (loop 24 Nov): konteks pasar di-hoist supaya allowlist linkify di bawah
    // mencakup ticker asing/movers (eval #4/#5/#7: BBCA/BMRI bold polos tanpa link
    // karena cuma ada di DATA PASAR, bukan di stocks[] hasil preset).
    let pasarCtx: Record<string, unknown> | null = null;
    const data = await singleFlight(`mlx-sc:${cacheKey}`, async () => {
      let glmText: string | null = null;
      try {
        pasarCtx = await buildPasarContext();
        const pasar = pasarCtx;
        const intentHint =
          intent === "market_ihsg"
            ? "INTENT=MARKET: jawab kondisi & mekanisme pergerakan IHSG/pasar dari DATA PASAR (IHSG, movers, asing); jangan menyodorkan daftar sinyal saham kecuali sebagai penggerak pasar."
            : intent === "foreign_flow"
              ? "INTENT=ASING: jawab pola arus dana asing (net buy/sell Rp miliar per emiten) dari DATA PASAR; sebut emiten teratas apa adanya."
              : intent === "education"
                ? "INTENT=EDUKASI: jelaskan konsep yang ditanya secara sederhana (2-4 kalimat) + caveat praktis; jangan menempelkan contoh saham yang tidak terverifikasi memenuhi konsep tersebut."
                : undefined;
        glmText = await glmScreenerChat(question, needScreen ? stocks : [], pasar, history, intentHint);
        return { ok: true as const, text: glmText, ms: Date.now() - __t0, provider: "glm-flash" };
      } catch (e) {
        console.warn(`[ai/screener] GLM flash gagal (${e instanceof Error ? e.message : "err"}) → fallback MLX`);
      }
      return withTicket("mlx", async () => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 60_000);
        const res = await fetch(`${MLX_URL}/screener-chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question, stocks }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          throw new Error(`AI server error (${res.status}) ${errText.slice(0, 200)}`);
        }
        return (await res.json()) as { ok?: boolean; text?: string; ms?: number; _queued?: number; provider?: string };
      });
    });

    // Loop 9 Nov: guard disclaimer deterministik (satu pintu, semua provider) —
    // compliance bukan-rekomendasi tidak boleh bergantung kepatuhan model.
    // Loop 11 Nov: linkify bold-ticker dari allowlist data server (konsistensi format).
    // Loop 16 Nov: normalizeUnit — "Rp X M" → "Rp X miliar" (lapis-4 deterministik).
    // Loop 18 Nov: enforceKeyLevels — S/R salah-digit + relasi SMA terbalik (lapis-7).
    // Loop 24 Nov: allowlist += konteks pasar (lapis-9) — ticker asing/movers yang
    // disebut jawaban dari DATA PASAR kini ikut ber-link, bukan cuma stocks[] preset.
    const finalText = linkifyBoldTickers(
      neutralizeFollowupFraming(ensureAiDisclaimer(enforceKeyLevels(normalizeUnit(data.text ?? ""), stocks))),
      [stocks, pasarCtx].filter(Boolean),
    );
    const payload = {
      ok: true,
      text: finalText,
      preset: chosen.preset,
      presetLabel: chosen.label,
      matched: stocks.length,
      stocks, // tabel: sama dengan data screener, client render
      ms: data.ms ?? null,
      provider: (data as { provider?: string }).provider ?? "mlx",
    };
    cacheSet(cacheKey, { text: finalText, presetLabel: payload.presetLabel, matched: payload.matched, stocks, at: Date.now() });

    // flywheel (owner 30 Okt): log QA — fire-and-forget, jangan blok/gagalkan response
    prisma.aiChatLog
      .create({
        data: {
          route: "screener",
          question: question.slice(0, 500),
          answer: String(payload.text ?? "").slice(0, 8000),
          provider: payload.provider ?? null,
          latencyMs: data.ms ?? null,
          anonId: cleanAnonId,
          userId: sessionUserId,
          isEval,
          isInternal,
        },
      })
      .catch(() => {});
    return NextResponse.json(payload);
  } catch (e) {
    if (e instanceof QueueFullError) {
      return NextResponse.json(
        { error: "AI sedang melayani antrean — coba lagi sebentar.", retryAfterMs: e.retryAfterMs, queueDepth: e.queueDepth },
        { status: 429, headers: { "Retry-After": String(Math.ceil(e.retryAfterMs / 1000)) } },
      );
    }
    return NextResponse.json(
      { error: "AI lokal tidak merespons — coba lagi sebentar." },
      { status: 504 },
    );
  }
}
