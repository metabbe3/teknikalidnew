// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of GatedContent, written BEFORE the mount flag changed
// (react-hooks/set-state-in-effect). Behaviour kept: SSR shows the content invisible; an anonymous client shows
// it blurred with the CTA; an authenticated user sees it plainly.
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

import { GatedContent } from "../src/components/ui/gated-content";

afterEach(cleanup);

beforeEach(() => {
  session.status = "unauthenticated";
});

describe("GatedContent", () => {
  it("SSR: content present but invisible (opacity 0), no CTA", () => {
    const html = renderToString(
      <GatedContent message="Daftar untuk membuka">rahasia</GatedContent>,
    );
    expect(html).toContain("rahasia");
    expect(html).toContain("opacity:0");
    expect(html).not.toContain("Daftar untuk membuka");
    expect(html).not.toContain("<a");
  });

  it("anonymous client: blurred copy, message and register link", () => {
    render(
      <GatedContent message="Daftar untuk membuka" context=" paper " blurPx={8}>
        rahasia
      </GatedContent>,
    );
    const blurred = screen.getByText("rahasia");
    expect(blurred.getAttribute("aria-hidden")).toBe("true");
    expect(blurred.style.filter).toBe("blur(8px)");
    expect(screen.getByText("Daftar untuk membuka")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Daftar Gratis" }).getAttribute("href")).toBe(
      "/auth/register?ctx=paper",
    );
  });

  it("no context: the link goes to the plain register page", () => {
    render(<GatedContent message="buka">x</GatedContent>);
    expect(screen.getByRole("link", { name: "Daftar Gratis" }).getAttribute("href")).toBe("/auth/register");
  });

  it("authenticated: children rendered plainly, no blur, no CTA", () => {
    session.status = "authenticated";
    const { container } = render(<GatedContent message="buka">rahasia</GatedContent>);
    expect(container.textContent).toBe("rahasia");
    expect(container.innerHTML).not.toContain("blur(");
    expect(container.querySelector("a")).toBeNull();
  });
});
