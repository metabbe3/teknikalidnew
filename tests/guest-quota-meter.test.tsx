// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of GuestQuotaMeter, written BEFORE the mount flag changed
// (react-hooks/set-state-in-effect). Behaviour kept: nothing on the server and until hydrated; nothing for a
// logged-in user or a loading session; nothing with no activity; otherwise the remaining free views.
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

const session = vi.hoisted(() => ({ status: "unauthenticated" as string }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: session.status, update: async () => null }),
}));

import { GuestQuotaMeter } from "../src/components/ui/guest-quota-meter";

afterEach(cleanup);

beforeEach(() => {
  session.status = "unauthenticated";
});

describe("GuestQuotaMeter", () => {
  it("SSR: renders nothing", () => {
    expect(renderToString(<GuestQuotaMeter stockViews={3} />)).toBe("");
  });

  it("shows the remaining free views out of 25", () => {
    const { container } = render(<GuestQuotaMeter stockViews={3} />);
    const meter = screen.getByRole("status");
    expect(meter.textContent).toContain("22 saham gratis lagi hari ini");
    expect(container.querySelector(".bg-accent")!.getAttribute("style")).toContain("width: 12%");
  });

  it("warns when one view is left", () => {
    render(<GuestQuotaMeter stockViews={24} />);
    const meter = screen.getByRole("status");
    expect(meter.textContent).toContain("1 saham gratis lagi hari ini");
    expect(meter.className).toContain("text-amber-600");
  });

  it("says the free quota is used up at 25", () => {
    render(<GuestQuotaMeter stockViews={25} />);
    expect(screen.getByRole("status").textContent).toContain("Kuota gratis hari ini habis");
  });

  it("renders nothing with no activity", () => {
    const { container } = render(<GuestQuotaMeter stockViews={0} />);
    expect(container.innerHTML).toBe("");
  });

  it("renders nothing for a loading or an authenticated session", () => {
    session.status = "loading";
    expect(render(<GuestQuotaMeter stockViews={3} />).container.innerHTML).toBe("");
    session.status = "authenticated";
    expect(render(<GuestQuotaMeter stockViews={3} />).container.innerHTML).toBe("");
  });
});
