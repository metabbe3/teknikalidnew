// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of the complete-profile and register pages, TelegramSubscribeCta,
// GuestStockTracker, OnboardingWizard and WelcomeBackBanner, written BEFORE their setState-in-effect went
// away (react-hooks/set-state-in-effect).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, fireEvent, cleanup, act, waitFor } from "@testing-library/react";

const session = vi.hoisted(() => ({
  status: "unauthenticated" as string,
  data: null as null | { user: { id: string; name?: string | null; email?: string | null } },
}));
const reg = vi.hoisted(() => ({ executeRegister: vi.fn(), ctx: "" }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: session.data, status: session.status, update: async () => null }),
  signIn: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(reg.ctx ? `ctx=${reg.ctx}` : ""),
  usePathname: () => "/",
}));
vi.mock("../src/components/engagement-instrument", () => ({ trackCtaEvent: () => {} }));
vi.mock("../src/lib/register-funnel", async (orig) => ({
  ...(await orig<typeof import("../src/lib/register-funnel")>()),
  executeRegister: reg.executeRegister,
}));
vi.mock("../src/components/auth/auth-brand-panel", () => ({ AuthBrandPanel: () => null }));

import CompleteProfilePage from "../src/app/auth/complete-profile/page";
import RegisterPage from "../src/app/auth/register/page";
import { TelegramSubscribeCta } from "../src/components/telegram/subscribe-cta";
import { GuestStockTracker } from "../src/components/ui/guest-stock-tracker";
import { OnboardingWizard } from "../src/components/ui/onboarding-wizard";
import { WelcomeBackBanner } from "../src/components/ui/welcome-back-banner";
import { tgAnonSuffix } from "../src/lib/tg-deeplink";

const calls: string[] = [];
const beacons: string[] = [];
let respond: (url: string) => unknown = () => ({});
const H24 = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-12-18T22:00:00Z").getTime();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  session.status = "unauthenticated";
  session.data = null;
  localStorage.clear();
  sessionStorage.clear();
  calls.length = 0;
  beacons.length = 0;
  respond = () => ({});
  reg.executeRegister.mockReset().mockResolvedValue({ ok: true });
  reg.ctx = "";
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string | URL | Request) => {
      calls.push(String(url));
      return Promise.resolve({ ok: true, json: () => Promise.resolve(respond(String(url))) });
    }),
  );
  // happy-dom 21 implements navigator.sendBeacon as a real, uncaught window.fetch to http://localhost:3000;
  // the fetch stub above does not cover it, and a browser beacon never rejects. Record it instead.
  vi.spyOn(navigator, "sendBeacon").mockImplementation((url: string | URL) => {
    beacons.push(String(url));
    return true;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("complete-profile page", () => {
  it("server: empty username, no suggestion", () => {
    localStorage.setItem("eng_anon", "x");
    const html = renderToString(<CompleteProfilePage />);
    expect(html).toContain('placeholder="trader_jakarta"');
    expect(html).not.toContain("Username sudah dipakai");
  });

  it("the username fills with the e-mail suggestion once the session arrives, unless the user typed first", () => {
    session.status = "authenticated";
    session.data = { user: { id: "u1", email: "Budi.Santoso@mail.com" } };
    render(<CompleteProfilePage />);
    expect((screen.getByPlaceholderText("trader_jakarta") as HTMLInputElement).value).toBe("budisantoso");
  });

  it("the username fills with the e-mail suggestion when the session arrives after mount and the user has not typed", () => {
    // T-034 (CTO 2026-12-19 18:47): pins the render-time sync that replaced the setState-in-effect —
    // the suggestion changes between renders (session ready after mount) and the form is still untouched.
    // Rerun: npx vitest run tests/pages-banners-quota.test.tsx -t "after mount"
    const { rerender } = render(<CompleteProfilePage />);
    expect((screen.getByPlaceholderText("trader_jakarta") as HTMLInputElement).value).toBe("");
    session.status = "authenticated";
    session.data = { user: { id: "u1", email: "Budi.Santoso@mail.com" } };
    rerender(<CompleteProfilePage />);
    expect((screen.getByPlaceholderText("trader_jakarta") as HTMLInputElement).value).toBe("budisantoso");
  });

  it("a username typed before the session arrives is kept", () => {
    const { rerender } = render(<CompleteProfilePage />);
    fireEvent.change(screen.getByPlaceholderText("trader_jakarta"), { target: { value: "mine_123" } });
    session.status = "authenticated";
    session.data = { user: { id: "u1", email: "Budi.Santoso@mail.com" } };
    rerender(<CompleteProfilePage />);
    expect((screen.getByPlaceholderText("trader_jakarta") as HTMLInputElement).value).toBe("mine_123");
  });

  it("a taken username is reported 400 ms later and the warning clears as soon as the name changes", async () => {
    session.status = "authenticated";
    session.data = { user: { id: "u1", email: "x@y.com" } };
    respond = (url) => ({ available: !url.includes("taken") });
    render(<CompleteProfilePage />);
    fireEvent.change(screen.getByPlaceholderText("trader_jakarta"), { target: { value: "taken_name" } });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 450));
    });
    expect(calls).toEqual(["/api/profile/check-username?username=taken_name"]);
    expect(screen.getByText("Username sudah dipakai — coba yang lain")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Lanjutkan|Simpan|Selesai|Buat|Mulai/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("trader_jakarta"), { target: { value: "free_name" } });
    expect(screen.queryByText("Username sudah dipakai — coba yang lain")).toBeNull();
  });
});

describe("register page", () => {
  async function fillAndSubmit() {
    render(<RegisterPage />);
    fireEvent.change(screen.getByPlaceholderText("nama@email.com"), { target: { value: "budi@mail.com" } });
    fireEvent.submit(document.querySelector('form[data-step="1"]')!);
    fireEvent.change(screen.getByPlaceholderText("Minimal 8 karakter"), { target: { value: "rahasia-123" } });
    fireEvent.change(screen.getByPlaceholderText("Ulangi password"), { target: { value: "rahasia-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Mulai Analisa Gratis" }));
  }

  it("passes ?ctx= from the URL to the registration", async () => {
    reg.ctx = "welcome-back";
    await fillAndSubmit();
    await waitFor(() => expect(reg.executeRegister).toHaveBeenCalledTimes(1));
    expect(reg.executeRegister.mock.calls[0][0]).toMatchObject({ email: "budi@mail.com", ctx: "welcome-back" });
  });

  it("without ?ctx= the context is null", async () => {
    await fillAndSubmit();
    await waitFor(() => expect(reg.executeRegister).toHaveBeenCalledTimes(1));
    expect(reg.executeRegister.mock.calls[0][0]).toMatchObject({ ctx: null });
  });
});

describe("TelegramSubscribeCta", () => {
  it("server: the plain link; client: with the identity suffix", () => {
    localStorage.setItem("eng_anon", "abcdef1234567890");
    const html = renderToString(<TelegramSubscribeCta variant="inline" ticker="BBCA.JK" />);
    expect(html).toBe(""); // mounted-gated: nothing until hydrated
    const { container } = render(<TelegramSubscribeCta variant="inline" ticker="BBCA.JK" />);
    const href = container.querySelector("a")!.getAttribute("href")!;
    expect(href).toBe(`https://t.me/TeknikalidAgentBot?start=web_${encodeURIComponent("BBCA" + tgAnonSuffix())}`);
  });
});

describe("GuestStockTracker", () => {
  it("counts a stock page once per ticker and day, and shows what is left of the daily quota", () => {
    localStorage.setItem("teknikal:guest_quota", JSON.stringify({ date: new Date().toLocaleDateString("sv-SE"), count: 23 }));
    const { unmount } = render(<GuestStockTracker ticker="BBCA.JK" />);
    expect(JSON.parse(localStorage.getItem("teknikal:guest_quota")!).count).toBe(24);
    expect(screen.getByText("1 saham gratis lagi hari ini")).toBeTruthy();
    unmount();
    render(<GuestStockTracker ticker="BBCA.JK" />);
    expect(JSON.parse(localStorage.getItem("teknikal:guest_quota")!).count).toBe(24);
    cleanup();
    render(<GuestStockTracker ticker="TLKM.JK" />);
    expect(JSON.parse(localStorage.getItem("teknikal:guest_quota")!).count).toBe(25);
    expect(screen.getByText("Kuota gratis hari ini habis")).toBeTruthy();
    // one quota event and one guest-pass claim per ticker first seen today; a ticker already seen sends nothing
    expect(beacons).toEqual(["/api/public/engagement", "/api/track/guest-pass", "/api/public/engagement", "/api/track/guest-pass"]);
  });

  it("a signed-in reader is not counted and sees no meter", () => {
    session.status = "authenticated";
    session.data = { user: { id: "u1" } };
    const { container } = render(<GuestStockTracker ticker="BBCA.JK" />);
    expect(localStorage.getItem("teknikal:guest_quota")).toBeNull();
    expect(container.innerHTML).toBe("");
    expect(beacons).toEqual([]);
  });
});

describe("OnboardingWizard", () => {
  beforeEach(() => {
    vi.useRealTimers(); // the file-level clock only fakes Date; the guide needs the timer too
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(NOW);
  });
  const W = "teknikal:wizard_done";
  const visitor = (views: number) => ({ firstVisitAt: NOW, totalPageViews: views, lastVisitedTickers: [] as string[] });

  // The card is always in the DOM; `show` only toggles its classes.
  const isShown = () => screen.queryByRole("region", { name: "Panduan singkat" })?.className.includes("opacity-100") === true;

  it("nothing on the server, and nothing before 1.5 s", () => {
    localStorage.setItem("teknikal:visitor", JSON.stringify(visitor(1)));
    expect(renderToString(<OnboardingWizard />)).not.toContain("opacity-100");
    render(<OnboardingWizard />);
    expect(isShown()).toBe(false);
  });

  it("a new visitor gets the guide after 1.5 s; the X hides it for good", () => {
    localStorage.setItem("teknikal:visitor", JSON.stringify(visitor(1)));
    render(<OnboardingWizard />);
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(isShown()).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Tutup panduan" }));
    expect(localStorage.getItem(W)).toBe("1");
    expect(isShown()).toBe(false);
  });

  it.each([
    ["finished before", () => localStorage.setItem(W, "1")],
    ["more than three page views", () => localStorage.setItem("teknikal:visitor", JSON.stringify(visitor(4)))],
  ])("never shows for a device that %s", (_name, seed) => {
    seed();
    render(<OnboardingWizard />);
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(isShown()).toBe(false);
  });

  it("activity already done counts, and the third step closes the guide", () => {
    // a stock page visited (score) and a saved watchlist (star) already count
    localStorage.setItem("teknikal:visitor", JSON.stringify({ ...visitor(1), stockVisits: { "BBCA.JK": 1 } }));
    localStorage.setItem("guest_watchlist", JSON.stringify(["BBCA.JK"]));
    render(<OnboardingWizard />);
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(isShown()).toBe(true);
    expect(document.body.textContent).toContain("2/3");
    fireEvent.click(screen.getByRole("button", { name: /Cari saham apa pun di kolom pencarian/ }));
    expect(isShown()).toBe(false);
    expect(localStorage.getItem(W)).toBe("1");
  });
});

describe("WelcomeBackBanner", () => {
  const KEY = "teknikal:visitor";
  const returning = { firstVisitAt: NOW - 2 * H24, lastVisitedTickers: ["BBCA.JK"], totalPageViews: 9 };
  const wibToday = new Date(NOW + 7 * 3600_000).toISOString().slice(0, 10);

  it("nothing on the server, for a first visit, for a signed-in reader or when dismissed today", () => {
    localStorage.setItem(KEY, JSON.stringify(returning));
    expect(renderToString(<WelcomeBackBanner />)).not.toContain("Selamat datang kembali");
    const { rerender, unmount } = render(<WelcomeBackBanner />);
    expect(screen.queryByText(/Selamat datang kembali/)).toBeTruthy();
    unmount();
    localStorage.setItem(KEY, JSON.stringify({ ...returning, firstVisitAt: NOW - H24 / 2 }));
    const first = render(<WelcomeBackBanner />);
    expect(screen.queryByText(/Selamat datang kembali/)).toBeNull();
    first.unmount();
    localStorage.setItem(KEY, JSON.stringify(returning));
    localStorage.setItem("teknikal:welcome_dismissed", wibToday);
    const snoozed = render(<WelcomeBackBanner />);
    expect(screen.queryByText(/Selamat datang kembali/)).toBeNull();
    snoozed.unmount();
    localStorage.removeItem("teknikal:welcome_dismissed");
    session.status = "authenticated";
    session.data = { user: { id: "u1" } };
    const authed = render(<WelcomeBackBanner />);
    expect(screen.queryByText(/Selamat datang kembali/)).toBeNull();
    authed.unmount();
    void rerender;
    // the impression beacon fires once per session, on the first render that shows the banner
    expect(beacons).toEqual(["/api/public/engagement"]);
  });

  it("a returning visitor sees the last ticker, the morning note when there is one, and the X snoozes for today", async () => {
    localStorage.setItem(KEY, JSON.stringify(returning));
    localStorage.setItem("guest_watchlist", JSON.stringify(["TLKM.JK"]));
    respond = (url) => (url.startsWith("/api/me/morning-delta") ? { data: { bullets: [{ text: "IHSG melemah 0,8%" }] } } : {});
    render(<WelcomeBackBanner />);
    expect(screen.getByText(/Selamat datang kembali/)).toBeTruthy();
    expect(calls).toEqual(["/api/me/morning-delta?tickers=TLKM.JK,BBCA.JK"]);
    expect(beacons).toEqual(["/api/public/engagement"]);
    expect(await screen.findByText(/Kabar pantauanmu/)).toBeTruthy();
    expect(screen.getByText("IHSG melemah 0,8%")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Tutup|Tidak, nanti|Nanti/ }));
    expect(localStorage.getItem("teknikal:welcome_dismissed")).toBe(wibToday);
    expect(screen.queryByText(/Kabar pantauanmu/)).toBeNull();
  });
});
