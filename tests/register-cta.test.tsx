// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of RegisterCta, written BEFORE the mount flag changed
// (react-hooks/set-state-in-effect). Behaviour kept: SSR markup is the hidden card; an anonymous client shows it.
import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

const session = vi.hoisted(() => ({ status: "unauthenticated" as string }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: session.status, update: async () => null }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { RegisterCta, registerCtaHref } from "../src/components/signal/register-cta";

afterEach(cleanup);

beforeEach(() => {
  session.status = "unauthenticated";
});

describe("RegisterCta", () => {
  it("SSR: renders the card hidden (aria-hidden, opacity-0), copy included", () => {
    const html = renderToString(<RegisterCta slug="saham-oversold" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("opacity-0");
    expect(html).toContain("Simpan rebound watchlist Anda");
    // markup escapes & as &amp;
    expect(html).toContain('href="/auth/register?utm_source=ai-search&amp;utm_medium=referral&amp;utm_campaign=saham-oversold"');
  });

  it("anonymous client: reveals the card with the register link", () => {
    render(<RegisterCta slug="saham-golden-cross" />);
    const card = screen.getByText("Dapatkan alert golden cross").closest("div")!;
    expect(card.getAttribute("aria-hidden")).toBe("false");
    expect(card.className).toContain("opacity-100");
    expect(screen.getByRole("link").getAttribute("href")).toBe(registerCtaHref("saham-golden-cross"));
  });

  it("stays hidden while the session is still loading", () => {
    session.status = "loading";
    render(<RegisterCta slug="saham-volume-spike" />);
    const card = screen.getByText("Sinyal volume spike real-time").closest("div")!;
    expect(card.getAttribute("aria-hidden")).toBe("true");
    expect(card.className).toContain("opacity-0");
  });

  it("authenticated: no CTA at all", () => {
    session.status = "authenticated";
    const { container } = render(<RegisterCta slug="saham-oversold" />);
    expect(container.innerHTML).toBe("");
  });
});
