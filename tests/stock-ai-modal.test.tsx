// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of StockAiModal, written BEFORE the mount flag changed
// (react-hooks/set-state-in-effect). Behaviour kept: the dialog opens in a portal only on the client, locks
// scroll while open, closes on Escape, and shows the summary / error of the /api/ai/stock call.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

vi.mock("../src/components/ai/ai-markdown", () => ({
  AiMarkdown: ({ text }: { text: string }) => <div data-md>{text}</div>,
}));
vi.mock("../src/components/ai/ai-thinking", () => ({
  AiThinking: () => <div data-thinking />,
}));
vi.mock("../src/components/uhu/uhu-provider", () => ({
  useUhu: () => ({ openUhu: () => {}, setInput: () => {} }),
}));

import { StockAiModal } from "../src/components/stock/stock-ai-modal";

type FetchCall = { url: string; init: RequestInit }[];
const calls: FetchCall = [];
let respond: () => Promise<Response> = () => new Promise(() => {});

beforeEach(() => {
  calls.length = 0;
  respond = () => new Promise(() => {});
  document.body.style.overflow = "";
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} });
      return respond();
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function json(body: unknown, ok = true) {
  return { ok, json: async () => body } as unknown as Response;
}

describe("StockAiModal", () => {
  it("renders nothing on the server", () => {
    expect(renderToString(<StockAiModal ticker="BBCA.JK" name="Bank Central Asia" onClose={() => {}} />)).toBe("");
    expect(calls).toEqual([]);
  });

  it("opens in a portal on the client, locks scroll, asks for the summary, closes on Escape", () => {
    const onClose = vi.fn();
    render(<StockAiModal ticker="BBCA.JK" name="Bank Central Asia" onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "Analisa AI Bank Central Asia" });
    expect(document.body.contains(dialog)).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("/api/ai/stock");
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ mode: "summarize", ticker: "BBCA.JK", name: "Bank Central Asia" });
    expect(dialog.textContent).toContain("Menganalisa Bank Central Asia");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the summary once the call answers", async () => {
    respond = () => Promise.resolve(json({ ok: true, text: "Ringkasan singkat Bank Central Asia" }));
    render(<StockAiModal ticker="BBCA.JK" name="Bank Central Asia" onClose={() => {}} />);
    expect(await screen.findByText(/Ringkasan singkat Bank Central Asia/, { selector: "[data-md]" })).toBeTruthy();
    expect(document.querySelector("[data-thinking]")).toBeNull();
  });

  it("shows the error the API returns", async () => {
    respond = () => Promise.resolve(json({ ok: false, error: "AI sedang tidak tersedia" }, false));
    render(<StockAiModal ticker="BBCA.JK" name="Bank Central Asia" onClose={() => {}} />);
    expect(await screen.findByText("AI sedang tidak tersedia — coba lagi nanti.")).toBeTruthy();
  });

  it("shows a connection error when the call fails", async () => {
    respond = () => Promise.reject(new TypeError("fetch failed"));
    render(<StockAiModal ticker="BBCA.JK" name="Bank Central Asia" onClose={() => {}} />);
    expect(await screen.findByText("Koneksi bermasalah — coba lagi.")).toBeTruthy();
  });

  it("unmounting restores scroll", async () => {
    const { unmount } = render(<StockAiModal ticker="BBCA.JK" name="Bank Central Asia" onClose={() => {}} />);
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("");
    await waitFor(() => expect(calls).toHaveLength(1));
  });
});
