// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of TickerTape, GuestWatchlistView and useMentionSearch, written
// BEFORE they stopped calling setState in an effect (react-hooks/set-state-in-effect).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, cleanup, act, renderHook, waitFor } from "@testing-library/react";
import { GUEST_WATCHLIST_KEY } from "../src/lib/guest-storage";

const session = vi.hoisted(() => ({ status: "unauthenticated" as string }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: session.status, update: async () => null }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { TickerTape } from "../src/components/home/ticker-tape";
import { GuestWatchlistView } from "../src/components/watchlist/guest-watchlist-view";
import { useMentionSearch } from "../src/hooks/use-mention-search";

type Call = { url: string };
const calls: Call[] = [];
let respond: (url: string) => unknown = () => ({});

beforeEach(() => {
  session.status = "unauthenticated";
  localStorage.clear();
  calls.length = 0;
  respond = () => Promise.resolve({});
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string | URL | Request) => {
      calls.push({ url: String(url) });
      return Promise.resolve({ ok: true, json: () => Promise.resolve(respond(String(url))) });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("TickerTape", () => {
  const items = [
    { ticker: "A.JK", changePercent: 1.2 },
    { ticker: "B.JK", changePercent: null },
    { ticker: "C.JK", changePercent: -0.5 },
  ];

  it("server: only items with a change, linked to their page", () => {
    const html = renderToString(<TickerTape items={items} />);
    expect(html).toContain('href="/stocks/A.JK"');
    expect(html).toContain('href="/stocks/C.JK"');
    expect(html).not.toContain('href="/stocks/B.JK"');
    expect(calls).toEqual([]);
  });

  it("nothing at all without items", () => {
    expect(renderToString(<TickerTape items={[]} />)).toBe("");
    const { container } = render(<TickerTape items={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("new props replace the tape", () => {
    const { rerender } = render(<TickerTape items={items} />);
    expect(screen.getAllByRole("link", { name: /A/ }).length).toBeGreaterThan(0);
    rerender(<TickerTape items={[{ ticker: "D.JK", changePercent: 3 }]} />);
    expect(screen.queryByRole("link", { name: /^A/ })).toBeNull();
    expect(screen.getAllByRole("link", { name: /^D/ }).length).toBeGreaterThan(0);
  });

  it("polls /api/market every 60 s and swaps in the movers; a hidden tab does not poll", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    respond = (url) => (url === "/api/market" ? { gainers: [{ ticker: "G.JK", changePercent: 9 }], losers: [] } : {});
    render(<TickerTape items={items} />);
    expect(calls).toEqual([]);
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(calls.map((c) => c.url)).toEqual(["/api/market"]);
    expect(screen.getAllByRole("link", { name: /^G/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: /^A/ })).toBeNull();
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(calls).toHaveLength(1);
  });

  it("a failed poll keeps the last good tape", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve({}) })),
    );
    render(<TickerTape items={items} />);
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getAllByRole("link", { name: /^A/ }).length).toBeGreaterThan(0);
  });
});

describe("GuestWatchlistView", () => {
  it("empty list: the empty state, no fetch", () => {
    render(<GuestWatchlistView />);
    expect(document.body.textContent).toContain("Belum ada pantauan"); // main 0b5e53e8 copy
    expect(calls).toEqual([]);
  });

  it("tickers: quotes are fetched for the whole list and a row is shown per quoted ticker", async () => {
    localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify(["BBCA.JK", "TLKM.JK"]));
    respond = () => ({ quotes: [{ ticker: "BBCA.JK", price: 9550, changePercent: 1.1 }] });
    render(<GuestWatchlistView />);
    expect(calls.map((c) => c.url)).toEqual(["/api/live-quotes?s=BBCA.JK,TLKM.JK"]);
    expect(await screen.findByText("Rp9.550")).toBeTruthy();
    expect(document.body.textContent).not.toContain("TLKM"); // no quote came back for it
  });

  it("a failed fetch leaves the rows in their loading state, with no price", async () => {
    localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify(["BBCA.JK"]));
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("offline"))));
    render(<GuestWatchlistView />);
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
    await act(async () => {
      await Promise.resolve();
    });
    expect(document.querySelector(".animate-pulse")).not.toBeNull();
    expect(document.body.textContent).not.toContain("Rp");
  });
});

describe("useMentionSearch", () => {
  it("an empty query never searches", () => {
    const { result } = renderHook(() => useMentionSearch(""));
    expect(result.current.users).toEqual([]);
    expect(result.current.isLoading).toBe(false);
    expect(calls).toEqual([]);
  });

  it("waits the debounce, then loads and shows the results for that query", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    respond = () => ({ data: [{ id: "1", name: "Alice" }] });
    const { result } = renderHook(() => useMentionSearch("ali", 300));
    expect(result.current.isLoading).toBe(false);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });
    expect(calls).toEqual([]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(calls.map((c) => c.url)).toEqual(["/api/users/search?q=ali"]);
    // the mocked fetch settles in microtasks; the timer fake does not cover waitFor's own timers
    await act(async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    });
    expect(result.current.users).toEqual([{ id: "1", name: "Alice" }]);
    expect(result.current.isLoading).toBe(false);
  });

  it("clearing the query clears the results", async () => {
    respond = () => ({ data: [{ id: "1", name: "Alice" }] });
    const { result, rerender } = renderHook(({ q }: { q: string }) => useMentionSearch(q, 0), {
      initialProps: { q: "ali" },
    });
    await waitFor(() => expect(result.current.users).toHaveLength(1));
    rerender({ q: "" });
    expect(result.current.users).toEqual([]);
  });

  it("a failed search gives an empty list, not an error", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("offline"))));
    const { result } = renderHook(() => useMentionSearch("ali", 0));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.users).toEqual([]);
  });
});
