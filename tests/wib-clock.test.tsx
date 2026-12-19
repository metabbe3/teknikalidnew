// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of WibClock, written BEFORE it stopped calling setState in an effect
// (react-hooks/set-state-in-effect). Behaviour kept: "--:--" on the server, the WIB time on the client, a tick
// every 30 seconds, no interval left behind.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, cleanup, act } from "@testing-library/react";

import { WibClock } from "../src/app/(public)/pasar/wib-clock";

const fmt = (d: Date) =>
  d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-18T22:17:00Z")); // 05:17 WIB
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("WibClock", () => {
  it("renders the placeholder on the server", () => {
    const html = renderToString(<WibClock />);
    expect(html).toContain("--:--");
    expect(html).toContain("WIB");
    expect(html).not.toMatch(/>\d\d\.\d\d</);
  });

  it("shows the current WIB time on the client", () => {
    render(<WibClock />);
    expect(screen.getByText(`${fmt(new Date())} WIB`)).toBeTruthy();
  });

  it("ticks every 30 seconds", () => {
    render(<WibClock />);
    expect(screen.getByText("05.17 WIB")).toBeTruthy();
    // a tick that does not cross a minute changes nothing
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByText("05.17 WIB")).toBeTruthy();
    // jump the wall clock to 05:17:59; the next tick lands after the minute
    vi.setSystemTime(new Date("2026-12-18T22:17:59Z"));
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(screen.getByText("05.18 WIB")).toBeTruthy();
    expect(screen.queryByText("05.17 WIB")).toBeNull();
  });

  it("stops the interval on unmount", () => {
    const clear = vi.spyOn(globalThis, "clearInterval");
    const { unmount } = render(<WibClock />);
    unmount();
    expect(clear).toHaveBeenCalled();
  });
});
