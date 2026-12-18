// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of BouncerHook, written BEFORE the mount flag and the dismissed
// state changed (react-hooks/set-state-in-effect). Behaviour kept: nothing on the server and for signed-in
// users; hidden for seven days after a dismiss; slides away once the page is scrolled.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

const session = vi.hoisted(() => ({ status: "unauthenticated" as string }));
const uhu = vi.hoisted(() => ({ openUhu: vi.fn() }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: session.status, update: async () => null }),
}));
vi.mock("../src/components/uhu/uhu-provider", () => ({
  useUhu: () => ({ openUhu: uhu.openUhu, setInput: () => {} }),
}));

import BouncerHook from "../src/components/stock/bouncer-hook";
import { tgDeepLink } from "../src/lib/tg-deeplink";

const KEY = "bouncer_hook_dismissed";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

beforeEach(() => {
  session.status = "unauthenticated";
  localStorage.clear();
  uhu.openUhu.mockReset();
  // the scroll handler is throttled through requestAnimationFrame: run it synchronously
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("BouncerHook", () => {
  it("renders nothing on the server", () => {
    expect(renderToString(<BouncerHook ticker="BBCA.JK" />)).toBe("");
  });

  it("guest: shows the strip with the question and the alert link for the ticker", () => {
    render(<BouncerHook ticker="BBCA.JK" signalScore={72.5} signalLabel="Akumulasi" />);
    const strip = screen.getByRole("complementary", { name: "Aksi cepat harga saham BBCA" });
    expect(strip.textContent).toContain("Mau analisa BBCA?");
    expect(strip.textContent).toContain("72,5");
    expect(screen.getByText("Pasang alert harga").getAttribute("href")).toBe(tgDeepLink(["BBCA.JK"]));
    fireEvent.click(screen.getByRole("button", { name: /Tanya AI/ }));
    expect(uhu.openUhu).toHaveBeenCalledWith("BBCA.JK");
  });

  it("without a score there is no score badge", () => {
    render(<BouncerHook ticker="BBCA.JK" />);
    expect(document.querySelector(".tabular-nums.px-1\\.5")).toBeNull();
  });

  it("signed in: nothing", () => {
    session.status = "authenticated";
    const { container } = render(<BouncerHook ticker="BBCA.JK" />);
    expect(container.innerHTML).toBe("");
    session.status = "unauthenticated";
    expect(render(<BouncerHook ticker="BBCA.JK" isAuthed />).container.innerHTML).toBe("");
  });

  it("dismiss hides the strip and remembers it for seven days", () => {
    render(<BouncerHook ticker="BBCA.JK" />);
    fireEvent.click(screen.getByRole("button", { name: "Tutup strip aksi" }));
    expect(screen.queryByRole("complementary")).toBeNull();
    const stamp = Number(localStorage.getItem(KEY));
    expect(Date.now() - stamp).toBeLessThan(5000);
    cleanup();
    render(<BouncerHook ticker="BBCA.JK" />);
    expect(screen.queryByRole("complementary")).toBeNull();
    localStorage.setItem(KEY, String(Date.now() - SEVEN_DAYS_MS - 1000));
    cleanup();
    render(<BouncerHook ticker="BBCA.JK" />);
    expect(screen.getByRole("complementary")).toBeTruthy();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("a corrupt dismissal stamp is ignored", () => {
    localStorage.setItem(KEY, "soon");
    render(<BouncerHook ticker="BBCA.JK" />);
    expect(screen.getByRole("complementary")).toBeTruthy();
  });

  it("the strip slides away once the page is scrolled past 300px", () => {
    Object.defineProperty(window, "scrollY", { value: 400, configurable: true });
    const { container } = render(<BouncerHook ticker="BBCA.JK" />);
    expect(container.querySelector("aside")!.className).toContain("translate-y-full");
  });
});
