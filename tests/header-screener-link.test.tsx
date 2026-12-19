// @vitest-environment happy-dom
// T-034 (merge of main dd3c02d8): header.tsx sets isScreener from window.location.search
// inside an effect keyed on pathname (react-hooks/set-state-in-effect). Characterisation
// written BEFORE the change: on /stocks?view=screener the Screener nav link is the current
// page and Saham is not; on /stocks it is the other way round.
import { describe, it, expect, vi, afterEach } from "vitest";
import React from "react";
import { render, screen, cleanup, within } from "@testing-library/react";

const nav = vi.hoisted(() => ({ pathname: "/stocks" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push() {}, replace() {}, refresh() {} }),
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
  signOut: () => {},
}));
vi.mock("@/hooks/use-ihsg", () => ({ useIhsg: () => ({ data: null }) }));
vi.mock("@/components/layout/notif-bell", () => ({ NotifBell: () => null }));
vi.mock("@/components/layout/user-menu", () => ({ UserMenu: () => null }));

import { Header } from "../src/components/layout/header";

function currentPages(search: string) {
  window.history.replaceState(null, "", `/stocks${search}`);
  render(<Header />);
  const main = screen.getByRole("navigation", { name: "Main navigation" });
  const current = within(main)
    .getAllByRole("link")
    .filter((a) => a.getAttribute("aria-current") === "page")
    .map((a) => a.textContent?.trim());
  return current;
}

describe("Header: Screener vs Saham link follows ?view=screener", () => {
  afterEach(cleanup);

  it("on /stocks?view=screener the Screener link is current, Saham is not", () => {
    expect(currentPages("?view=screener")).toEqual(["Screener"]);
  });

  it("on /stocks the Saham link is current, Screener is not", () => {
    expect(currentPages("")).toEqual(["Saham"]);
  });
});
