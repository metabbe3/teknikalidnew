// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of useSavedScreens, written BEFORE the hook stopped calling setState in
// an effect (react-hooks/set-state-in-effect). Behaviour kept: empty on the server and until hydrated; only
// active for a guest; the list follows localStorage and the cross-component event.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { renderHook, act, cleanup } from "@testing-library/react";
import {
  REGISTER_PROMPT_EVENT,
  SAVED_SCREENS_EVENT,
  SAVED_SCREENS_KEY,
  type SavedScreen,
} from "../src/lib/guest-storage";

const session = vi.hoisted(() => ({ user: null as null | { name?: string } }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: session.user ? { user: session.user } : null, status: "unauthenticated", update: async () => null }),
}));

import { useSavedScreens } from "../src/hooks/use-saved-screens";

const A: SavedScreen = { key: "a", label: "A", queryString: "view=a", createdAt: "2026-12-01T00:00:00.000Z" };
const B: SavedScreen = { key: "b", label: "B", queryString: "view=b", createdAt: "2026-12-02T00:00:00.000Z" };

function seed(list: SavedScreen[]) {
  localStorage.setItem(SAVED_SCREENS_KEY, JSON.stringify(list));
}
function stored(): SavedScreen[] | null {
  return JSON.parse(localStorage.getItem(SAVED_SCREENS_KEY) ?? "null");
}
function spyEvent(name: string) {
  const seen: unknown[] = [];
  const handler = (e: Event) => seen.push((e as CustomEvent).detail);
  window.addEventListener(name, handler);
  return { seen, stop: () => window.removeEventListener(name, handler) };
}
function Probe() {
  const { screens, mounted } = useSavedScreens();
  return <span>{`${screens.map((s) => s.key).join(",")}|${mounted}`}</span>;
}

afterEach(cleanup);
beforeEach(() => {
  session.user = null;
  localStorage.clear();
});

describe("useSavedScreens", () => {
  it("SSR: empty list, not mounted", () => {
    seed([A]);
    expect(renderToString(<Probe />)).toContain("|false");
  });

  it("guest: the stored screens after hydration, mounted", () => {
    seed([A, B]);
    const { result } = renderHook(() => useSavedScreens());
    expect(result.current.screens.map((s) => s.key)).toEqual(["a", "b"]);
    expect(result.current.mounted).toBe(true);
    expect(result.current.isGuest).toBe(true);
  });

  it("logged in: nothing read, not mounted, save and remove refuse", () => {
    session.user = { name: "x" };
    seed([A]);
    const { result } = renderHook(() => useSavedScreens());
    expect(result.current.screens).toEqual([]);
    expect(result.current.mounted).toBe(false);
    expect(result.current.isGuest).toBe(false);
    act(() => {
      expect(result.current.save({ key: "c", label: "C", queryString: "view=c" })).toBeNull();
      result.current.remove("view=a");
    });
    expect(stored()).toEqual([A]);
  });

  it("save puts the new screen first, announces it and fires preset_save", () => {
    seed([A]);
    const screens = spyEvent(SAVED_SCREENS_EVENT);
    const prompt = spyEvent(REGISTER_PROMPT_EVENT);
    const { result } = renderHook(() => useSavedScreens());
    let next: SavedScreen[] | null = null;
    act(() => {
      next = result.current.save({ key: "b", label: "B", queryString: "view=b" });
    });
    expect(next!.map((s) => s.key)).toEqual(["b", "a"]);
    expect(result.current.screens.map((s) => s.key)).toEqual(["b", "a"]);
    expect(stored()!.map((s) => s.key)).toEqual(["b", "a"]);
    expect(screens.seen).toHaveLength(1);
    expect((screens.seen[0] as SavedScreen[]).map((s) => s.key)).toEqual(["b", "a"]);
    expect(prompt.seen).toEqual([{ source: "preset_save" }]);
    screens.stop();
    prompt.stop();
  });

  it("save re-uses the slot of a screen with the same query string", () => {
    seed([A]);
    const { result } = renderHook(() => useSavedScreens());
    act(() => {
      result.current.save({ key: "a2", label: "A renamed", queryString: "view=a" });
    });
    expect(result.current.screens.map((s) => s.key)).toEqual(["a2"]);
  });

  it("save refuses a query string that is not a screener view", () => {
    const screens = spyEvent(SAVED_SCREENS_EVENT);
    const { result } = renderHook(() => useSavedScreens());
    act(() => {
      expect(result.current.save({ key: "x", label: "X", queryString: "q=x" })).toBeNull();
    });
    expect(stored()).toBeNull();
    expect(screens.seen).toEqual([]);
    screens.stop();
  });

  it("remove drops the screen and announces the rest", () => {
    seed([A, B]);
    const screens = spyEvent(SAVED_SCREENS_EVENT);
    const { result } = renderHook(() => useSavedScreens());
    act(() => {
      result.current.remove("view=a");
    });
    expect(result.current.screens.map((s) => s.key)).toEqual(["b"]);
    expect(stored()!.map((s) => s.key)).toEqual(["b"]);
    expect((screens.seen[0] as SavedScreen[]).map((s) => s.key)).toEqual(["b"]);
    screens.stop();
  });

  it("follows another component that wrote the storage and announced it", () => {
    const { result } = renderHook(() => useSavedScreens());
    act(() => {
      seed([B]);
      window.dispatchEvent(new CustomEvent(SAVED_SCREENS_EVENT, { detail: [B] }));
    });
    expect(result.current.screens.map((s) => s.key)).toEqual(["b"]);
  });
});
