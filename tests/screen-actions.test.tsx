// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of ScreenActions, written BEFORE the mount flag and the "already
// saved" derivation changed (react-hooks/set-state-in-effect). Behaviour kept: nothing on the server; a guest
// saves to the device and the star shows the stored state; a signed-in user saves to the account; Copy Link.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { SAVED_SCREENS_KEY, type SavedScreen } from "../src/lib/guest-storage";

const session = vi.hoisted(() => ({ user: null as null | { name?: string } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: session.user ? { user: session.user } : null,
    status: "unauthenticated",
    update: async () => null,
  }),
}));

import { ScreenActions } from "../src/components/screener/screen-actions";

const SAVED: SavedScreen = {
  key: "Cap < 20",
  label: "Cap < 20",
  queryString: "view=screener&cap=20",
  createdAt: "2026-12-01T00:00:00.000Z",
};
const fetchCalls: { url: string; init: RequestInit }[] = [];
let respond: () => Promise<Response> = () => Promise.resolve({ ok: true } as Response);

beforeEach(() => {
  session.user = null;
  localStorage.clear();
  fetchCalls.length = 0;
  respond = () => Promise.resolve({ ok: true } as Response);
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string | URL | Request, init?: RequestInit) => {
      fetchCalls.push({ url: String(url), init: init ?? {} });
      return respond();
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const props = { currentUrl: "/stocks?view=screener", shareQuery: "view=screener&cap=20", saveLabel: "Cap < 20" };

describe("ScreenActions", () => {
  it("renders nothing on the server", () => {
    expect(renderToString(<ScreenActions {...props} />)).toBe("");
  });

  it("guest, not saved yet: the save button is unpressed; saving stores the preset and shows it saved", () => {
    render(<ScreenActions {...props} />);
    const save = screen.getByRole("button", { name: "Simpan preset ini di perangkat" });
    expect(save.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(save);
    const saved = screen.getByRole("button", { name: "Preset sudah tersimpan" });
    expect(saved.getAttribute("aria-pressed")).toBe("true");
    expect(saved.textContent).toContain("Tersimpan");
    expect(screen.getByRole("status").textContent).toBe("Preset tersimpan di perangkat ini");
    expect(JSON.parse(localStorage.getItem(SAVED_SCREENS_KEY)!)).toMatchObject([{ label: "Cap < 20", queryString: "view=screener&cap=20" }]);
  });

  it("guest with the preset already stored: shown as saved from the start", () => {
    localStorage.setItem(SAVED_SCREENS_KEY, JSON.stringify([SAVED]));
    render(<ScreenActions {...props} />);
    expect(screen.getByRole("button", { name: "Preset sudah tersimpan" }).textContent).toContain("Tersimpan");
  });

  it("guest: a preset that cannot be saved says so", () => {
    render(<ScreenActions currentUrl="/x" shareQuery="q=not-a-view" saveLabel="x" />);
    fireEvent.click(screen.getByRole("button", { name: /Simpan preset/ }));
    expect(screen.getByRole("status").textContent).toBe("Gagal menyimpan preset");
  });

  it("signed in: saves to the account and disables the button", async () => {
    session.user = { name: "x" };
    render(<ScreenActions {...props} />);
    const save = screen.getByRole("button", { name: "Simpan filter ini ke akun" });
    fireEvent.click(save);
    expect(await screen.findByText("Filter tersimpan ke akun")).toBeTruthy();
    expect((save as HTMLButtonElement).disabled).toBe(true);
    expect(fetchCalls).toHaveLength(1);
    expect(fetchCalls[0].url).toBe("/api/screener/saved");
    expect(JSON.parse(String(fetchCalls[0].init.body))).toEqual({ name: "Cap < 20", filters: { view: "screener", cap: "20" } });
  });

  it("signed in: a failed save says so and keeps the button enabled", async () => {
    session.user = { name: "x" };
    respond = () => Promise.resolve({ ok: false, status: 500 } as Response);
    render(<ScreenActions {...props} />);
    const save = screen.getByRole("button", { name: "Simpan filter ini ke akun" });
    fireEvent.click(save);
    expect(await screen.findByText("Gagal menyimpan — coba lagi")).toBeTruthy();
    expect((save as HTMLButtonElement).disabled).toBe(false);
  });

  it("Copy Link copies the full URL and says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboardboard", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<ScreenActions {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link hasil screener" }));
    expect(await screen.findByText("Link hasil screener dikopi — tempel di WA/IG")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/stocks?view=screener&cap=20`);
  });

  it("Copy Link falls back to a DOM copy when the clipboard API is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    const exec = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, "execCommand", { value: exec, configurable: true });
    render(<ScreenActions {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link hasil screener" }));
    expect(await screen.findByText("Link hasil screener dikopi — tempel di WA/IG")).toBeTruthy();
    expect(exec).toHaveBeenCalledWith("copy");
  });
});
