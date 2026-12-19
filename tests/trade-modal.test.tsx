// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of TradeModal, written BEFORE the mount flag and the ticker name
// changed (react-hooks/set-state-in-effect). Behaviour kept: nothing on the server; the sheet opens in a
// portal; the stock name next to the ticker comes from the initial ticker.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { IDX_STOCKS } from "../src/lib/constants";

const order = vi.hoisted(() => ({ place: vi.fn(), toast: vi.fn() }));
vi.mock("../src/hooks/use-paper-trading", () => ({
  usePlaceOrder: () => ({ mutateAsync: order.place, isPending: false }),
}));
vi.mock("../src/components/paper-trading/toast", () => ({
  useToast: () => ({ toast: order.toast }),
}));

import { TradeModal } from "../src/components/paper-trading/trade-modal";

const known = IDX_STOCKS[0];

beforeEach(() => {
  order.place.mockReset();
  order.toast.mockReset();
});
afterEach(cleanup);

describe("TradeModal", () => {
  it("renders nothing on the server", () => {
    const html = renderToString(<TradeModal onClose={() => {}} initialTicker={known.ticker} />);
    expect(html).toBe("");
  });

  it("opens the sheet in a portal on the client", () => {
    render(<TradeModal onClose={() => {}} />);
    expect(screen.getByRole("heading", { level: 2, name: "Trade Simulasi" })).toBeTruthy();
    expect(document.body.textContent).toContain("Trade Simulasi");
  });

  it("shows the name of the initial ticker", () => {
    render(<TradeModal onClose={() => {}} initialTicker={known.ticker} />);
    const label = screen.getByText(known.name.replace(/\.JK$/, ""));
    expect(label.textContent).toBe(known.name);
    expect(label.className).toContain("ml-1.5");
  });

  it("picking a stock from the search shows its name", () => {
    render(<TradeModal onClose={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText("Ketik ticker atau nama..."), {
      target: { value: known.ticker.replace(".JK", "") },
    });
    const hit = screen.getAllByRole("button").find((b) => b.textContent?.includes(known.name))!;
    expect(hit).toBeTruthy();
    fireEvent.click(hit);
    expect(document.body.querySelector(".ml-1\\.5")!.textContent).toBe(known.name);
  });

  it("a new initial ticker resyncs the name", () => {
    const other = IDX_STOCKS[1];
    const { rerender } = render(<TradeModal onClose={() => {}} initialTicker={known.ticker} />);
    expect(document.body.querySelector(".ml-1\\.5")!.textContent).toBe(known.name);
    rerender(<TradeModal onClose={() => {}} initialTicker={other.ticker} />);
    expect(document.body.querySelector(".ml-1\\.5")!.textContent).toBe(other.name);
  });

  it("an unknown initial ticker shows an empty name", () => {
    const { container } = render(<TradeModal onClose={() => {}} initialTicker="ZZZZ99" />);
    expect(document.body.querySelector(".ml-1\\.5")!.textContent).toBe("");
    expect(container.innerHTML).toBe("");
  });
});
