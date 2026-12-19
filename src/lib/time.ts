export function timeAgo(
  date: string | Date | null,
  locale: "id" | "en" = "id",
): string {
  if (!date) return locale === "id" ? "Tidak ada" : "Never";
  const diff = Date.now() - new Date(date).getTime();
  const seconds = Math.floor(diff / 1000);

  if (locale === "en") {
    if (diff < 60_000) return `${Math.floor(diff / 1000)}s ago`;
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
    return `${Math.floor(diff / 86_400_000)}d ago`;
  }

  if (seconds < 60) return "baru saja";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} menit lalu`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} jam lalu`;
  if (seconds < 2592000) return `${Math.floor(seconds / 86400)} hari lalu`;
  return new Date(date).toLocaleDateString("id-ID");
}

// ---------------------------------------------------------------------------
// T-034: time reads at an explicit boundary (react-hooks/purity).
//
// react-hooks/purity forbids Date.now() during component render. Components
// call these helpers instead; each takes `now` explicitly so a caller (or
// test) can pin the clock, and the only Date.now() lives here, at the call
// boundary — outside the component body. For server components that is one
// read per request; for client components callers pin the clock in state.
// ---------------------------------------------------------------------------

/** Whole UTC days since the epoch (edu-card's deterministic daily rotation). */
export function dayIndexUtc(now: number = Date.now()): number {
  return Math.floor(now / 86_400_000);
}

/** Whole days between a snapshot and now; negative when the snapshot is in the future. */
export function snapshotAgeDays(from: Date, now: number = Date.now()): number {
  return Math.floor((now - from.getTime()) / 86_400_000);
}

/** True when the week's Monday is strictly after `now` (laporan-pasar future-week guard). */
export function isFutureWeek(monday: Date, now: number = Date.now()): boolean {
  return monday.getTime() > now;
}

/** True when `lastRun` is missing or older than `thresholdMs` (admin staleness badge). */
export function isStaleRun(
  lastRun: string | null,
  thresholdMs: number,
  now: number = Date.now(),
): boolean {
  if (!lastRun) return false;
  return now - new Date(lastRun).getTime() > thresholdMs;
}

/** `now - days`, formatted YYYY-MM-DD in UTC (admin sync-log date range defaults). */
export function isoDaysAgo(days: number, now: number = Date.now()): string {
  return new Date(now - days * 86_400_000).toISOString().slice(0, 10);
}

/** Today formatted YYYY-MM-DD in UTC. */
export function isoToday(now: number = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}
