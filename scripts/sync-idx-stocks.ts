import { chromium } from "playwright";
import * as xlsx from "xlsx";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { runScript } from "./lib/run";

const API_URL = process.env.SYNC_API_URL || "http://localhost:3000/api/cron/sync-stocks";
const CRON_SECRET = process.env.CRON_SECRET || "";

interface ParsedStock {
  code: string;
  name: string;
  board: string;
}

// ── Fallback (ops-2026-11-22-02): TradingView IDX scanner add-only ──
// CF memblok www.idx.co.id (HTML + API) dari host ini sejak ~Okt; chromium
// ter-install ulang tapi "Just a moment..." tetap. TV scanner = sumber
// publik alternatif TAPI TIDAK LENGKAP (841 vs 939 aktif; saham suspensi
// panjang absen). STRATEGI ADD-ONLY — jangan pernah deaktivasi dari TV:
// absennya kode di TV ≠ delisting (bisa suspensi — insiden mass-deactivate
// 16 Okt tidak boleh terulang). Listing BARU tetap terdeteksi tiap Senin.
interface TVScanRow {
  s: string; // "IDX:AADI"
  d: (string | null)[]; // [name, description, subtype]
}

function cleanNameSync(name: string): string {
  return name
    .replace(/\s*Tb[kl]\.?\s*$/i, "")
    .replace(/\s*\(Persero\)\s*Tb[kl]\.?\s*$/i, "")
    .replace(/\s*\(Persero\)\s*$/i, "")
    .replace(/^Pt\s+/i, "")
    .trim();
}

async function fetchTradingViewList(): Promise<ParsedStock[]> {
  console.info("Fetching IDX stock list from TradingView scanner...");
  // Board tidak tersedia di TV — emiten BARU ditandai board verifikasi manual.
  // "Pengembangan" = default listing board IPO terbaru (mayoritas listing baru
  // 2025-2026); koreksi otomatis saat jalur IDX resmi pulih (name/board diff).
  const BOARD_DEFAULT_NEW = "Pengembangan";
  const res = await fetch("https://scanner.tradingview.com/indonesia/scan", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36",
    },
    body: JSON.stringify({
      filter: [
        { left: "type", operation: "equal", right: "stock" },
        { left: "subtype", operation: "in_range", right: ["common", "preferred"] },
      ],
      options: { lang: "en" },
      markets: ["indonesia"],
      symbols: { query: { types: [] }, tickers: [] },
      columns: ["name", "description", "subtype"],
      sort: { sortBy: "name", sortOrder: "asc" },
      range: [0, 1500],
    }),
  });
  if (!res.ok) {
    throw new Error(`TradingView scanner HTTP ${res.status}`);
  }
  const data = (await res.json()) as { totalCount: number; data: TVScanRow[] };
  if ((data.totalCount ?? 0) < 200 || (data.data?.length ?? 0) < 200) {
    // Fail-closed: daftar mencurigakan kecil = jangan sync (guard service 16 Okt)
    throw new Error(
      `TradingView list suspiciously small (totalCount=${data.totalCount}, rows=${data.data?.length}) — aborting`,
    );
  }
  const stocks: ParsedStock[] = [];
  for (const row of data.data) {
    const code = (row.d?.[0] ?? "").trim();
    const rawName = (row.d?.[1] ?? "").trim();
    const subtype = (row.d?.[2] ?? "").trim();
    if (!code || !rawName) continue;
    // DIRE/reksa dana real estet (XCID/XCIS/XSPI...) bukan saham — skip.
    // Pola: "DIRE ..." prefix dan "Dana Investasi ..." (ops-2026-11-22-02:
    // typo pertama "danai nvestasi" meloloskan XCIS/XSPI → ter-reactivate,
    // fixed + self-heal via re-sync).
    if (/\bdire\b|dana investasi/i.test(rawName)) continue;
    stocks.push({ code, name: cleanNameSync(rawName), board: BOARD_DEFAULT_NEW });
  }
  console.info(`TradingView returned ${stocks.length} equities (of ${data.totalCount} raw)`);
  return stocks;
}

function parseDbDump(envVar = "IDX_DB_ACTIVE_JSON"): ParsedStock[] {
  const raw = process.env[envVar];
  if (!raw) {
    throw new Error(`${envVar} not set — DB active dump missing, refusing to sync (add-only guard)`);
  }
  const rows = JSON.parse(raw) as ParsedStock[];
  if (!Array.isArray(rows) || rows.length < 200) {
    throw new Error(`DB dump suspiciously small (${rows?.length ?? 0} rows) — aborting`);
  }
  return rows;
}

async function buildAddOnlyPayload(): Promise<ParsedStock[]> {
  // Union: DB-aktif (identitas & board dari DB → zero churn) + emiten TV yang
  // belum ada di DB (listing baru; board default, dikoreksi saat IDX pulih).
  // DIRE/fund (XCID/XCIS/XSPI...) dibuang dari KEDUA sisi — mereka bukan
  // equity; yang terlanjur aktif akan dideaktivasi service (not-in-list).
  const tvList = await fetchTradingViewList();
  const dbList = parseDbDump().filter(
    (s) => !/\bdire\b|dana investasi/i.test(s.name) && !/^(XCID|XCIS|XSPI)$/.test(s.code),
  );
  const dbCodes = new Set(dbList.map((s) => s.code));
  const tvNew = tvList.filter((s) => !dbCodes.has(s.code));
  console.info(`DB active: ${dbList.length} | TV: ${tvList.length} | TV-new (add candidates): ${tvNew.length}`);
  for (const s of tvNew) {
    console.info(`  + new listing candidate: ${s.code} — ${s.name}`);
  }
  return [...dbList, ...tvNew];
}

async function downloadIDXXlsx(): Promise<string> {
  console.log("Launching browser to download IDX stock list...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36",
  });
  const page = await context.newPage();

  try {
    await page.goto("https://www.idx.co.id/id/data-pasar/data-saham/daftar-saham/", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    // Wait for the table or download button to appear (page is Nuxt SSR + dynamic)
    try {
      await page.waitForSelector("table, button.btn-download", { timeout: 30000 });
    } catch {
      // Debug: take screenshot to see what's on the page
      await page.screenshot({ path: "/tmp/idx-debug.png" });
      const title = await page.title();
      const url = page.url();
      throw new Error(`Timed out waiting for table/button. Title: "${title}", URL: ${url}. Screenshot saved to /tmp/idx-debug.png`);
    }

    // Extra wait for dynamic content to fully render
    await page.waitForTimeout(3000);

    // Find the download button - may need to scroll into view
    const downloadBtn = page.locator("button.btn-download");
    await downloadBtn.waitFor({ state: "visible", timeout: 10000 }).catch(async () => {
      // Fallback: try text-based selector
      const altBtn = page.locator('button:has-text("Unduh")');
      await altBtn.waitFor({ state: "visible", timeout: 5000 });
    });

    console.log("Clicking 'Unduh' button...");
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 30000 }),
      downloadBtn.isVisible().then(() => downloadBtn.click()).catch(() =>
        page.locator('button:has-text("Unduh")').click()
      ),
    ]);

    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "idx-stocks-"));
    const savePath = path.join(tmpDir, "daftar-saham.xlsx");
    await download.saveAs(savePath);
    console.log(`Downloaded to: ${savePath}`);

    return savePath;
  } finally {
    await browser.close();
  }
}

function parseXlsx(filePath: string): ParsedStock[] {
  console.log(`Parsing xlsx: ${filePath}`);
  const wb = xlsx.readFile(filePath);
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = xlsx.utils.sheet_to_json<Record<string, string>>(sheet);

  const stocks: ParsedStock[] = [];
  for (const row of rows) {
    const code = String(row["Kode"] || "").trim();
    const name = String(row["Nama Perusahaan"] || "").trim();
    const board = String(row["Papan Pencatatan"] || "").trim();
    if (code && name && board) {
      stocks.push({ code, name, board });
    }
  }

  console.log(`Parsed ${stocks.length} stocks from xlsx`);
  return stocks;
}

async function syncToAPI(stocks: ParsedStock[]): Promise<unknown> {
  console.log(`Syncing ${stocks.length} stocks to API at ${API_URL}...`);

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${CRON_SECRET}`,
    },
    body: JSON.stringify({ stocks }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API returned ${res.status}: ${text}`);
  }

  return res.json();
}

runScript("sync-idx-stocks", async () => {
  // Jalur 1 (primary): IDX resmi via Playwright. Jalur 2 (fallback,
  // ops-2026-11-22-02): TV add-only — dipakai kalau CF memblok IDX.
  let xlsxPath: string | null = null;
  let stocks: ParsedStock[];
  let mode = "idx-playwright";
  try {
    xlsxPath = await downloadIDXXlsx();
    stocks = parseXlsx(xlsxPath);
  } catch (idxError) {
    const msg = idxError instanceof Error ? idxError.message : String(idxError);
    console.warn(`[sync-idx-stocks] IDX path failed (${msg.slice(0, 140)}) — falling back to TradingView add-only`);
    stocks = await buildAddOnlyPayload();
    mode = "tv-addonly";
  }
  if (stocks.length === 0) {
    throw new Error("No stocks parsed");
  }
  console.info(`[sync-idx-stocks] mode=${mode}, ${stocks.length} entries`);

  try {
    const result = await syncToAPI(stocks);
    const data = (result as { data: Record<string, unknown> }).data;

    console.log("\n=== IDX Stock Sync Report ===");
    console.info(`Mode:    ${mode}`);
    console.log(`Added:   ${(data.added as string[]).length}`, (data.added as string[]).length > 0 ? data.added : "");
    console.log(`Removed: ${(data.removed as string[]).length}`, (data.removed as string[]).length > 0 ? data.removed : "");
    console.log(`Updated: ${(data.updated as unknown[]).length}`);
    for (const u of data.updated as Array<{ ticker: string; changes: string[] }>) {
      console.log(`  ${u.ticker}: ${u.changes.join(", ")}`);
    }
    console.log(`Unchanged: ${data.unchanged}`);
  } finally {
    if (xlsxPath) {
      // Cleanup temp file
      await fs.promises.unlink(xlsxPath).catch(() => {});
      await fs.promises.rmdir(path.dirname(xlsxPath)).catch(() => {});
    }
  }
});
