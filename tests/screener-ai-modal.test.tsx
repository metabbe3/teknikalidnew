// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of ScreenerAiButton, written BEFORE the mount flag changed
// (react-hooks/set-state-in-effect). Behaviour kept: a "Tanya AI" button on the server and until opened; the
// modal opens in a portal, closes on Escape and restores scroll; an ?ask= deep link opens Uhu with the question.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

const uhu = vi.hoisted(() => ({ openUhu: vi.fn(), setInput: vi.fn() }));
vi.mock("../src/components/ai/ai-markdown", () => ({
  AiMarkdown: ({ text }: { text: string }) => <div data-md>{text}</div>,
}));
vi.mock("../src/components/uhu/uhu-provider", () => ({
  useUhu: () => ({ openUhu: uhu.openUhu, setInput: uhu.setInput }),
}));

import { ScreenerAiButton } from "../src/components/screener/screener-ai-modal";

beforeEach(() => {
  uhu.openUhu.mockReset();
  uhu.setInput.mockReset();
  document.body.style.overflow = "";
  window.history.replaceState({}, "", "/stocks?view=screener");
});
afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/");
});

describe("ScreenerAiButton", () => {
  it("server: the Tanya AI button only", () => {
    const html = renderToString(<ScreenerAiButton />);
    expect(html).toContain('aria-label="Tanya AI"');
    expect(html).not.toContain("Screener bahasa manusia");
  });

  it("client: the button hands the page to Uhu (the modal's own state never opens it)", () => {
    render(<ScreenerAiButton />);
    expect(document.body.textContent).not.toContain("Screener bahasa manusia");
    fireEvent.click(screen.getByRole("button", { name: "Tanya AI" }));
    expect(uhu.openUhu).toHaveBeenCalledWith("/stocks");
    expect(document.body.textContent).not.toContain("Screener bahasa manusia");
    expect(document.body.style.overflow).toBe("");
  });

  it("an ?ask= deep link fills Uhu with the question and opens it", () => {
    window.history.replaceState({}, "", "/stocks?view=screener&ask=saham%20oversold%20hari%20ini");
    render(<ScreenerAiButton />);
    expect(uhu.setInput).toHaveBeenCalledWith("saham oversold hari ini");
    expect(uhu.openUhu).toHaveBeenCalledWith("/stocks");
  });

  it("without an ?ask= parameter Uhu is left alone", () => {
    render(<ScreenerAiButton />);
    expect(uhu.setInput).not.toHaveBeenCalled();
    expect(uhu.openUhu).not.toHaveBeenCalled();
  });
});
