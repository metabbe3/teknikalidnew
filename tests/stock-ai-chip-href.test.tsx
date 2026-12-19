// @vitest-environment happy-dom
// T-034 (merge of main dd3c02d8): stock-ai-chip.tsx appends the Telegram anon suffix to
// its href in an effect + setState (react-hooks/set-state-in-effect). Characterisation
// written BEFORE the change: with eng_anon in localStorage the anchor href carries the
// suffix inside the start= payload; without it the base href is kept.
import { describe, it, expect, afterEach } from "vitest";
import React from "react";
import { render, cleanup } from "@testing-library/react";

import { StockAiChip } from "../src/components/stock/stock-ai-chip";

const BASE = "https://t.me/TeknikalidAgentBot?start=BBCA_JK_entry";

function hrefNow() {
  const { container } = render(
    <StockAiChip baseHref={BASE} chipKey="entry" engagement="chip_aiPromptEntry">
      x
    </StockAiChip>,
  );
  return container.querySelector("a")!.getAttribute("href");
}

describe("StockAiChip href", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("with eng_anon in localStorage: the start= payload ends with __a_<12 hex>", () => {
    localStorage.setItem("eng_anon", "abcdef123456-7abc");
    expect(hrefNow()).toBe("https://t.me/TeknikalidAgentBot?start=BBCA_JK_entry__a_abcdef123456");
  });

  it("without a usable anon id: the base href is kept as is", () => {
    expect(hrefNow()).toBe(BASE);
    localStorage.setItem("eng_anon", "not-hex");
    cleanup();
    expect(hrefNow()).toBe(BASE);
  });
});
