// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of useGuestWatchlist, written BEFORE the hook stopped calling setState
// in an effect (react-hooks/set-state-in-effect). Behaviour kept: empty on the server and until hydrated; only
// active for an unauthenticated session; the list follows localStorage and the cross-component event.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { renderHook, act, cleanup } from "@testing-library/react";
import {
  GUEST_WATCHLIST_EVENT,
  GUEST_WATCHLIST_KEY,
  REGISTER_PROMPT_EVENT,
} from "../src/lib/guest-storage";

const session = vi.hoisted(() => ({ status: "unauthenticated" as string }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: session.status, update: async () => null }),
}));

import { useGuestWatchlist } from "../src/hooks/use-guest-watchlist";

function seed(list: string[]) {
  localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify(list));
}
function stored(): string[] | null {
  return JSON.parse(localStorage.getItem(GUEST_WATCHLIST_KEY) ?? "null");
}
function spyEvent(name: string) {
  const seen: unknown[] = [];
  const handler = (e: Event) => seen.push((e as CustomEvent).detail);
  window.addEventListener(name, handler);
  return { seen, stop: () => window.removeEventListener(name, handler) };
}
function Probe() {
  const { tickers, mounted } = useGuestWatchlist();
  return <span>{`${tickers.join(",")}|${mounted}`}</span>;
}

afterEach(cleanup);
beforeEach(() => {
  session.status = "unauthenticated";
  localStorage.clear();
});

describe("useGuestWatchlist", () => {
  it("SSR: empty list, not mounted", () => {
    seed(["BBCA.JK"]);
    expect(renderToString(<Probe />)).toContain("|false");
  });

  it("guest: the stored list after hydration, mounted and enabled", () => {
    seed(["BBCA.JK", "TLKM.JK"]);
    const { result } = renderHook(() => useGuestWatchlist());
    expect(result.current.tickers).toEqual(["BBCA.JK", "TLKM.JK"]);
    expect(result.current.mounted).toBe(true);
    expect(result.current.enabled).toBe(true);
  });

  it.each(["loading", "authenticated"])("%s: inactive — nothing read, toggle and addMany refuse", (status) => {
    session.status = status;
    seed(["BBCA.JK"]);
    const { result } = renderHook(() => useGuestWatchlist());
    expect(result.current.tickers).toEqual([]);
    expect(result.current.mounted).toBe(false);
    expect(result.current.enabled).toBe(false);
    act(() => {
      expect(result.current.toggle("TLKM")).toBeNull();
      expect(result.current.addMany(["TLKM"])).toBeNull();
    });
    expect(stored()).toEqual(["BBCA.JK"]);
  });

  it("toggle removes a stored ticker (bare or .JK), updates the list and announces it", () => {
    seed(["BBCA.JK"]);
    const watch = spyEvent(GUEST_WATCHLIST_EVENT);
    const { result } = renderHook(() => useGuestWatchlist());
    act(() => {
      expect(result.current.toggle("BBCA")).toEqual({ added: false });
    });
    expect(result.current.tickers).toEqual([]);
    expect(stored()).toEqual([]);
    expect(watch.seen).toEqual([[]]);
    watch.stop();
  });

  it("toggle adds a ticker and the register prompt fires at the third save only", () => {
    seed(["BBCA.JK", "TLKM.JK"]);
    const watch = spyEvent(GUEST_WATCHLIST_EVENT);
    const prompt = spyEvent(REGISTER_PROMPT_EVENT);
    const { result } = renderHook(() => useGuestWatchlist());
    act(() => {
      expect(result.current.toggle("ASII")).toEqual({ added: true });
    });
    expect(result.current.tickers).toEqual(["BBCA.JK", "TLKM.JK", "ASII.JK"]);
    expect(watch.seen).toEqual([["BBCA.JK", "TLKM.JK", "ASII.JK"]]);
    expect(prompt.seen).toEqual([{ source: "star_add" }]);
    prompt.stop();
    watch.stop();
  });

  it("the second save does not fire the register prompt", () => {
    seed(["BBCA.JK"]);
    const prompt = spyEvent(REGISTER_PROMPT_EVENT);
    const { result } = renderHook(() => useGuestWatchlist());
    act(() => {
      result.current.toggle("TLKM");
    });
    expect(result.current.tickers).toEqual(["BBCA.JK", "TLKM.JK"]);
    expect(prompt.seen).toEqual([]);
    prompt.stop();
  });

  it("toggle refuses an invalid ticker", () => {
    const { result } = renderHook(() => useGuestWatchlist());
    act(() => {
      expect(result.current.toggle("not a ticker!")).toBeNull();
    });
    expect(stored()).toBeNull();
  });

  it("addMany adds the unknown tickers and fires preset_save once three are saved", () => {
    seed(["BBCA.JK"]);
    const prompt = spyEvent(REGISTER_PROMPT_EVENT);
    const { result } = renderHook(() => useGuestWatchlist());
    act(() => {
      expect(result.current.addMany(["BBCA", "TLKM", "ASII"])).toEqual({ addedCount: 2 });
    });
    expect(result.current.tickers).toEqual(["BBCA.JK", "TLKM.JK", "ASII.JK"]);
    expect(prompt.seen).toEqual([{ source: "preset_save" }]);
    prompt.stop();
  });

  it("addMany with nothing new adds nothing and fires nothing", () => {
    seed(["BBCA.JK"]);
    const watch = spyEvent(GUEST_WATCHLIST_EVENT);
    const { result } = renderHook(() => useGuestWatchlist());
    act(() => {
      expect(result.current.addMany(["BBCA"])).toEqual({ addedCount: 0 });
    });
    expect(result.current.tickers).toEqual(["BBCA.JK"]);
    expect(watch.seen).toEqual([]);
    watch.stop();
  });

  it("follows another component that wrote the storage and announced it", () => {
    const { result } = renderHook(() => useGuestWatchlist());
    act(() => {
      seed(["ADRO.JK"]);
      window.dispatchEvent(new CustomEvent(GUEST_WATCHLIST_EVENT, { detail: ["ADRO.JK"] }));
    });
    expect(result.current.tickers).toEqual(["ADRO.JK"]);
  });
});
