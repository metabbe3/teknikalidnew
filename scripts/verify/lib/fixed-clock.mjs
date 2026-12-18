/**
 * scripts/verify/lib/fixed-clock.mjs — preloaded into the local server with
 * `NODE_OPTIONS=--import ./verify/lib/fixed-clock.mjs`.
 *
 * "Same input, same result": the server sees one fixed clock, and no request can
 * leave the machine, so no page depends on the time of day or on the internet.
 * Loopback (the app itself, Next's internals) stays allowed. The app talks to
 * the outside world only through fetch (src/lib/yahoo-finance.ts, cachedFetch).
 */

const FIXED_NOW = "2026-12-18T13:00:00.000Z"; // Friday 20:00 WIB — same value as verify/lib/dataset.ts
const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

const RealDate = Date;
class FixedDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(Date.parse(FIXED_NOW));
    else super(...args);
  }
  static now() {
    return Date.parse(FIXED_NOW);
  }
}
FixedDate.parse = RealDate.parse;
FixedDate.UTC = RealDate.UTC;
globalThis.Date = FixedDate;

const blocked = (host) => !LOOPBACK.has(host);
const refusal = (where, host) => new Error(`verify: ${where} request to ${host} blocked (fixed input)`);

const realFetch = globalThis.fetch;
globalThis.fetch = function fixedFetch(input, init) {
  const raw = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
  let host = raw;
  try {
    host = new URL(raw).hostname;
  } catch {
    /* keep raw */
  }
  if (blocked(host)) return Promise.reject(refusal("fetch", host));
  return realFetch.call(this, input, init);
};
