// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of RepeatVisitHint, written BEFORE it stopped calling setState in an
// effect (react-hooks/set-state-in-effect). Behaviour kept: nothing on the server, for signed-in users, when
// the ticker is already watched or the hint was dismissed; the first visit counts and shows after 45 s; the
// second visit shows at once; a click dismisses it for good and presses the star.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { GUEST_WATCHLIST_KEY } from "../src/lib/guest-storage";

const session = vi.hoisted(() => ({ status: "unauthenticated" as string }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: session.status, update: async () => null }),
}));

import { RepeatVisitHint } from "../src/components/stock/repeat-visit-hint";

const T = "BBCA.JK";
const visits = () => localStorage.getItem(`teknikal_visits_${T}`);
const dismissed = () => localStorage.getItem(`teknikal_visits_dismissed_${T}`);
const LABEL = `Sering kembali ke ${T}? Ketuk untuk lihat tombol simpan pantauan`;

let starClicks: number;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.setSystemTime(new Date("2026-12-18T22:00:00Z"));
  session.status = "unauthenticated";
  localStorage.clear();
  starClicks = 0;
  const star = document.createElement("button");
  star.setAttribute("aria-label", `Pantau ${T}`);
  star.addEventListener("click", () => {
    starClicks++;
  });
  document.body.appendChild(star);
});
afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("RepeatVisitHint", () => {
  it("renders nothing on the server and counts nothing", () => {
    expect(renderToString(<RepeatVisitHint ticker={T} />)).toBe("");
    expect(visits()).toBeNull();
  });

  it("first visit: counts it and shows the hint only after 45 seconds", () => {
    render(<RepeatVisitHint ticker={T} />);
    expect(visits()).toBe("1");
    expect(screen.queryByRole("button", { name: LABEL })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(44_999);
    });
    expect(screen.queryByRole("button", { name: LABEL })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole("button", { name: LABEL }).textContent).toContain("Suka memantau BBCA.JK?");
  });

  it("second visit: shows the hint at once and stays", () => {
    localStorage.setItem(`teknikal_visits_${T}`, "1");
    render(<RepeatVisitHint ticker={T} />);
    expect(visits()).toBe("2");
    expect(screen.getByRole("button", { name: LABEL })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByRole("button", { name: LABEL })).toBeTruthy();
  });

  it("already in the guest watchlist: no count, no hint", () => {
    localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify([T]));
    localStorage.setItem(`teknikal_visits_${T}`, "5");
    render(<RepeatVisitHint ticker={T} />);
    expect(visits()).toBe("5");
    expect(screen.queryByRole("button", { name: LABEL })).toBeNull();
  });

  it("dismissed earlier: no count, no hint", () => {
    localStorage.setItem(`teknikal_visits_dismissed_${T}`, "1");
    localStorage.setItem(`teknikal_visits_${T}`, "1");
    render(<RepeatVisitHint ticker={T} />);
    expect(visits()).toBe("1");
    expect(screen.queryByRole("button", { name: LABEL })).toBeNull();
  });

  it.each(["authenticated", "loading"])("%s: no count, no hint", (status) => {
    session.status = status;
    render(<RepeatVisitHint ticker={T} />);
    expect(visits()).toBeNull();
    expect(screen.queryByRole("button", { name: LABEL })).toBeNull();
  });

  it("a click dismisses it for good and presses the star button", () => {
    localStorage.setItem(`teknikal_visits_${T}`, "1");
    render(<RepeatVisitHint ticker={T} />);
    fireEvent.click(screen.getByRole("button", { name: LABEL }));
    expect(dismissed()).toBe("1");
    expect(starClicks).toBe(1);
    expect(screen.queryByRole("button", { name: LABEL })).toBeNull();
  });

  // New since the hint is derived from the visit counter (slice 3): the old latched flag kept the hint up
  // until it was clicked, even after the ticker had been saved or the reader signed in.
  it("hides at once once the ticker is in the guest watchlist", () => {
    localStorage.setItem(`teknikal_visits_${T}`, "1");
    const { rerender } = render(<RepeatVisitHint ticker={T} />);
    expect(screen.getByRole("button", { name: LABEL })).toBeTruthy();
    localStorage.setItem(GUEST_WATCHLIST_KEY, JSON.stringify([T]));
    rerender(<RepeatVisitHint ticker={T} />);
    expect(screen.queryByRole("button", { name: LABEL })).toBeNull();
  });

  it("a new ticker restarts the evaluation and cancels the pending dwell timer", () => {
    const { rerender } = render(<RepeatVisitHint ticker={T} />);
    rerender(<RepeatVisitHint ticker="TLKM.JK" />);
    expect(localStorage.getItem("teknikal_visits_TLKM.JK")).toBe("1");
    act(() => {
      vi.advanceTimersByTime(45_000);
    });
    expect(screen.getByRole("button", { name: "Sering kembali ke TLKM.JK? Ketuk untuk lihat tombol simpan pantauan" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: LABEL })).toBeNull();
  });
});
