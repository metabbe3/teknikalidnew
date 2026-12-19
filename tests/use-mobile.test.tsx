// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of useIsMobile, written BEFORE the hook stopped calling setState in an
// effect (react-hooks/set-state-in-effect). Behaviour kept: false on the server and until hydrated; then
// window.innerWidth < 768, refreshed on the media query's change event; the listener is removed on unmount.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { renderHook, act, cleanup } from "@testing-library/react";

const mql = vi.hoisted(() => ({
  target: null as EventTarget | null,
  added: [] as unknown[],
  removed: [] as unknown[],
  matchMedia: (q: string) => ({
    media: q,
    onchange: null,
    addEventListener: (_: string, l: EventListener) => {
      mql.added.push(l);
      mql.target!.addEventListener("change", l);
    },
    removeEventListener: (_: string, l: EventListener) => {
      mql.removed.push(l);
      mql.target!.removeEventListener("change", l);
    },
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }),
}));

import { useIsMobile } from "../src/hooks/use-mobile";

function setWidth(w: number) {
  Object.defineProperty(window, "innerWidth", { value: w, configurable: true });
}
function Probe() {
  return <span>{String(useIsMobile())}</span>;
}

beforeEach(() => {
  mql.target = new EventTarget();
  mql.added = [];
  mql.removed = [];
  vi.stubGlobal("matchMedia", mql.matchMedia);
  setWidth(1200);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("useIsMobile", () => {
  it("is false on the server", () => {
    expect(renderToString(<Probe />)).toContain(">false<");
  });

  it("false for a wide viewport, true under 768px", () => {
    expect(renderHook(() => useIsMobile()).result.current).toBe(false);
    cleanup();
    setWidth(767);
    expect(renderHook(() => useIsMobile()).result.current).toBe(true);
  });

  it("follows the media query change event", () => {
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
    act(() => {
      setWidth(390);
      mql.target!.dispatchEvent(new Event("change"));
    });
    expect(result.current).toBe(true);
    act(() => {
      setWidth(1024);
      mql.target!.dispatchEvent(new Event("change"));
    });
    expect(result.current).toBe(false);
  });

  it("subscribes once and unsubscribes on unmount", () => {
    const { unmount } = renderHook(() => useIsMobile());
    expect(mql.added).toHaveLength(1);
    unmount();
    expect(mql.removed).toEqual(mql.added);
  });
});
