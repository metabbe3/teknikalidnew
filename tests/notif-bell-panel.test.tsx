// @vitest-environment happy-dom
// T-034 (merge of main dd3c02d8): notif-bell.tsx sets `mounted` in an effect
// (react-hooks/set-state-in-effect) and renders the panel only when open && mounted.
// Characterisation written BEFORE the change: a signed-in user sees the bell; a click
// opens the panel dialog (portal to document.body) with its close button.
import { describe, it, expect, vi, afterEach } from "vitest";
import React from "react";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {}, replace() {}, refresh() {} }) }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "u1", name: "U" } }, status: "authenticated", update: async () => null }),
}));

import { NotifBell } from "../src/components/layout/notif-bell";

describe("NotifBell panel", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("a click on the bell opens the panel dialog in the document", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve({ ok: true, json: async () => ({ items: [], unread: 0 }) }));
    render(<NotifBell />);

    const bell = screen.getByRole("button", { name: "Notifikasi (0 belum dibaca)" });
    expect(screen.queryByRole("dialog", { name: "Panel notifikasi" })).toBeNull();
    fireEvent.click(bell);

    const panel = await screen.findByRole("dialog", { name: "Panel notifikasi" });
    expect(document.body.contains(panel)).toBe(true);
    expect(within(panel).getByRole("button", { name: "Tutup notifikasi" })).toBeTruthy();
    expect(bell.getAttribute("aria-expanded")).toBe("true");
  });
});
