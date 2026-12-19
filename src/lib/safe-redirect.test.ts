import { describe, it } from "vitest"; // was node:test on main; T-034 runs the unit suites with vitest
import assert from "node:assert/strict";
import { sanitizeNextUrl } from "./safe-redirect";

describe("sanitizeNextUrl (anti open-redirect)", () => {
  it("menerima path internal valid", () => {
    assert.equal(sanitizeNextUrl("/"), "/");
    assert.equal(sanitizeNextUrl("/stocks/BBCA.JK"), "/stocks/BBCA.JK");
    assert.equal(
      sanitizeNextUrl("/stocks/BBCA.JK?view=screener&tab=analisa"),
      "/stocks/BBCA.JK?view=screener&tab=analisa"
    );
    assert.equal(sanitizeNextUrl("/agent"), "/agent");
  });

  it("menolak protocol-relative URL (//evil.com)", () => {
    assert.equal(sanitizeNextUrl("//evil.com"), null);
    assert.equal(sanitizeNextUrl("//evil.com/path"), null);
    assert.equal(sanitizeNextUrl("///evil.com"), null);
  });

  it("menolak backslash bypass (/\\evil.com)", () => {
    assert.equal(sanitizeNextUrl("/\\evil.com"), null);
    assert.equal(sanitizeNextUrl("/\\/evil.com"), null);
  });

  it("menolak absolute URL dengan skema", () => {
    assert.equal(sanitizeNextUrl("https://evil.com"), null);
    assert.equal(sanitizeNextUrl("http://evil.com/stocks"), null);
    assert.equal(sanitizeNextUrl("javascript:alert(1)"), null);
    assert.equal(sanitizeNextUrl("data:text/html,evil"), null);
  });

  it("menolak karakter kontrol", () => {
    assert.equal(sanitizeNextUrl("/\tevil.com"), null);
    assert.equal(sanitizeNextUrl("/\nevil.com"), null);
    assert.equal(sanitizeNextUrl("/\revil.com"), null);
  });

  it("menolak input non-string atau kosong", () => {
    assert.equal(sanitizeNextUrl(null), null);
    assert.equal(sanitizeNextUrl(undefined), null);
    assert.equal(sanitizeNextUrl(""), null);
    assert.equal(sanitizeNextUrl("   "), null);
  });
});
