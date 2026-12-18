// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of WatchTelegramButton, PromoBanner and LearningPath, written BEFORE
// they stopped calling setState in an effect (react-hooks/set-state-in-effect).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { tgDeepLink, tgAnonSuffix } from "../src/lib/tg-deeplink";
import { LEARNING_TRACKS } from "../src/lib/akademi/learning-path";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { WatchTelegramButton } from "../src/components/telegram/watch-button";
import { PromoBanner } from "../src/components/auth/promo-banner";
import { LearningPath } from "../src/components/akademi/learning-path";

const DONE_KEY = "akademi-done";
const step = LEARNING_TRACKS[0].steps[0];

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("WatchTelegramButton", () => {
  it("server and first paint: the plain deep link, no identity suffix", () => {
    const html = renderToString(
      <WatchTelegramButton ticker="BBCA.JK" engagement="stock_header" className="x">
        Pantau
      </WatchTelegramButton>
    );
    expect(html).toContain('href="https://t.me/TeknikalidAgentBot?start=BBCA_JK"');
    expect(html).not.toContain("__a_");
    expect(html).toContain('data-engagement="stock_header"');
  });

  it("client: the full deep link carries the anonymous suffix once there is one", () => {
    localStorage.setItem("eng_anon", "abcdef1234567890");
    render(
      <WatchTelegramButton ticker="BBCA.JK" engagement="e" className="x">
        Pantau
      </WatchTelegramButton>
    );
    const a = screen.getByRole("link", { name: "Pantau" });
    expect(a.getAttribute("href")).toBe(tgDeepLink(["BBCA.JK"]));
    expect(a.getAttribute("href")).toContain("__a_");
    expect(a.getAttribute("href")).toContain(encodeURIComponent(tgAnonSuffix()));
  });

  it("client: a startParam replaces the ticker payload", () => {
    localStorage.setItem("eng_anon", "abcdef1234567890");
    render(
      <WatchTelegramButton ticker="BBCA.JK" engagement="e" className="x" startParam="web_BBCA">
        Pantau
      </WatchTelegramButton>
    );
    expect(screen.getByRole("link", { name: "Pantau" }).getAttribute("href")).toBe(
      `https://t.me/TeknikalidAgentBot?start=${encodeURIComponent("web_BBCA" + tgAnonSuffix())}`
    );
  });

  it("without a stored identity the link stays plain", () => {
    render(
      <WatchTelegramButton ticker="BBCA.JK" engagement="e" className="x">
        Pantau
      </WatchTelegramButton>
    );
    expect(screen.getByRole("link", { name: "Pantau" }).getAttribute("href")).not.toContain("__a_");
  });
});

describe("PromoBanner", () => {
  it("renders nothing on the server", () => {
    expect(renderToString(<PromoBanner />)).toBe("");
  });

  it("shows the founding-member promo to a new visitor", () => {
    render(<PromoBanner />);
    expect(screen.getByRole("complementary", { name: "Promo Founding Member" })).toBeTruthy();
    expect(localStorage.getItem("promo_founding_banner_dismissed")).toBeNull();
  });

  it.each(["true", "1"])("stays away once dismissed (%s)", (val) => {
    localStorage.setItem("promo_founding_banner_dismissed", val);
    const { container } = render(<PromoBanner />);
    expect(container.innerHTML).toBe("");
  });

  it("a corrupt stamp does not hide it", () => {
    localStorage.setItem("promo_founding_banner_dismissed", "yes");
    render(<PromoBanner />);
    expect(screen.getByRole("complementary", { name: "Promo Founding Member" })).toBeTruthy();
  });

  it("the X dismisses it for good", () => {
    render(<PromoBanner />);
    fireEvent.click(screen.getByRole("button", { name: "Tutup promo" }));
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(localStorage.getItem("promo_founding_banner_dismissed")).toBe("true");
  });
});

describe("LearningPath", () => {
  const totalSteps = LEARNING_TRACKS.reduce((n, t) => n + t.steps.length, 0);

  it("server: zero progress, no checkmarks, no continue card", () => {
    localStorage.setItem(DONE_KEY, JSON.stringify([step.slug]));
    const html = renderToString(<LearningPath />);
    expect(html).toContain(`aria-valuenow="0"`);
    expect(html).not.toContain("bg-bullish border-bullish"); // no checkmark filled
  });

  it("client: progress counts the articles marked done", () => {
    localStorage.setItem(DONE_KEY, JSON.stringify([step.slug]));
    render(<LearningPath />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe(String(Math.round((1 / totalSteps) * 100)));
    expect(screen.getByText(`1/${totalSteps} materi`)).toBeTruthy();
  });

  it("a click marks the step done in the UI and in storage; a second click undoes it", () => {
    render(<LearningPath />);
    const toggle = screen.getAllByRole("button", { name: `Tandai ${step.title} selesai` })[0];
    fireEvent.click(toggle);
    expect(JSON.parse(localStorage.getItem(DONE_KEY)!)).toEqual([step.slug]);
    expect(screen.getByText(`1/${totalSteps} materi`)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: `Tandai ${step.title} belum selesai` })[0]);
    expect(JSON.parse(localStorage.getItem(DONE_KEY)!)).toEqual([]);
    expect(screen.getByText(`0/${totalSteps} materi`)).toBeTruthy();
  });

  it("a full storage does not break the toggle", () => {
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    render(<LearningPath />);
    fireEvent.click(screen.getAllByRole("button", { name: `Tandai ${step.title} selesai` })[0]);
    expect(screen.getByText(`1/${totalSteps} materi`)).toBeTruthy();
    set.mockRestore();
  });
});
