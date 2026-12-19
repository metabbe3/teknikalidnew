// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of StockAlertBanner, written BEFORE its visibility stopped being set
// synchronously in an effect (react-hooks/set-state-in-effect). Behaviour kept: nothing without an alert; an
// alert shows the banner for five seconds; X hides it; the next alert shows it again; the same alert does not.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";

const alerts = vi.hoisted(() => ({ latest: null as null | { ticker: string; alerts: { message: string }[] } }));
vi.mock("../src/hooks/use-stock-alerts", () => ({
  useStockAlerts: () => ({ latestAlert: alerts.latest }),
}));

import { StockAlertBanner } from "../src/components/stock/stock-alert-banner";

const A = { ticker: "BBCA.JK", alerts: [{ message: "Harga menyentuh 9.500" }, { message: "Volume 2x rata-rata" }] };
const B = { ticker: "BBCA.JK", alerts: [{ message: "RSI di bawah 30" }] };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  alerts.latest = null;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("StockAlertBanner", () => {
  it("renders nothing without an alert", () => {
    const { container } = render(<StockAlertBanner ticker="BBCA.JK" />);
    expect(container.innerHTML).toBe("");
  });

  it("shows the alert with every message and hides it after five seconds", () => {
    alerts.latest = A;
    render(<StockAlertBanner ticker="BBCA.JK" />);
    expect(screen.getByText("Stock Alert")).toBeTruthy();
    expect(screen.getByText("Harga menyentuh 9.500")).toBeTruthy();
    expect(screen.getByText("Volume 2x rata-rata")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(4_999);
    });
    expect(screen.getByText("Stock Alert")).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByText("Stock Alert")).toBeNull();
  });

  it("an alert that arrives later is shown too", () => {
    const { rerender } = render(<StockAlertBanner ticker="BBCA.JK" />);
    alerts.latest = A;
    rerender(<StockAlertBanner ticker="BBCA.JK" />);
    expect(screen.getByText("Stock Alert")).toBeTruthy();
  });

  it("X hides the banner; the same alert does not bring it back, a new one does", () => {
    alerts.latest = A;
    const { rerender } = render(<StockAlertBanner ticker="BBCA.JK" />);
    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expect(screen.queryByText("Stock Alert")).toBeNull();
    rerender(<StockAlertBanner ticker="BBCA.JK" />);
    expect(screen.queryByText("Stock Alert")).toBeNull();
    alerts.latest = B;
    rerender(<StockAlertBanner ticker="BBCA.JK" />);
    expect(screen.getByText("RSI di bawah 30")).toBeTruthy();
  });

  it("a hidden banner stays hidden when the same alert re-renders", () => {
    alerts.latest = A;
    const { rerender } = render(<StockAlertBanner ticker="BBCA.JK" />);
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    rerender(<StockAlertBanner ticker="BBCA.JK" />);
    expect(screen.queryByText("Stock Alert")).toBeNull();
  });
});
