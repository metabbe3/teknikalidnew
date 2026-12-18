// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of ThesisButton / ThesisForm, written BEFORE the mount flag changed
// (react-hooks/set-state-in-effect). Behaviour kept: guests get a sign-in link; a signed-in user gets a button
// that opens the form in a portal, prefilled from the saved thesis.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

const session = vi.hoisted(() => ({ status: "unauthenticated" as string }));
const thesis = vi.hoisted(() => ({
  data: undefined as unknown,
  upsert: vi.fn(),
  remove: vi.fn(),
}));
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
vi.mock("../src/hooks/use-thesis", () => ({
  useTheses: () => ({ data: thesis.data }),
  useUpsertThesis: () => ({ mutateAsync: thesis.upsert, isPending: false }),
  useDeleteThesis: () => ({ mutateAsync: thesis.remove, isPending: false }),
}));

import { ThesisButton } from "../src/components/stock/thesis-modal";

beforeEach(() => {
  session.status = "authenticated";
  thesis.data = undefined;
  thesis.upsert.mockReset().mockResolvedValue(undefined);
  thesis.remove.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("ThesisButton", () => {
  it("guest: a sign-in link, no button, no form on the server", () => {
    session.status = "unauthenticated";
    const html = renderToString(<ThesisButton ticker="BBCA.JK" />);
    expect(html).toContain('href="/auth/signin"');
    expect(html).not.toContain("<button");
    expect(html).not.toContain("Pandangan");
  });

  it("signed in: the button; the form is not rendered on the server", () => {
    const html = renderToString(<ThesisButton ticker="BBCA.JK" />);
    expect(html).not.toContain("/auth/signin");
    expect(html).toContain("<button");
    expect(html).not.toContain("Pandangan");
  });

  it("signed in: the button opens the form in a portal, prefilled for a new thesis", () => {
    render(<ThesisButton ticker="BBCA.JK" />);
    expect(document.body.textContent).not.toContain("Pandangan");
    fireEvent.click(screen.getByRole("button", { name: /Kunci tesis/ }));
    expect(screen.getByText("Kunci tesis BBCA")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Kunci tesis" })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Bullish" }).className).toContain("bg-bullish");
    fireEvent.click(screen.getByRole("button", { name: "Bearish" }));
    // first "—" input is Target, second is Stop loss
    fireEvent.change(screen.getAllByPlaceholderText("—")[0], {
      target: { value: "9500" },
    });
    fireEvent.change(screen.getByPlaceholderText("Kenapa Anda yakin?"), { target: { value: " breakout " } });
    // two buttons read "Kunci tesis" once the form is open: the opener and the form's save button
    fireEvent.click(screen.getAllByRole("button", { name: "Kunci tesis" }).at(-1)!);
    expect(thesis.upsert).toHaveBeenCalledWith({
      ticker: "BBCA.JK",
      bias: "BEARISH",
      targetPrice: 9500,
      stopLoss: null,
      rationale: "breakout",
    });
  });

  it("an existing thesis prefills the form and offers update and delete", () => {
    thesis.data = [
      {
        ticker: "BBCA.JK",
        bias: "NEUTRAL",
        targetPrice: 9000,
        stopLoss: 8500,
        rationale: "menunggu",
      },
    ];
    render(<ThesisButton ticker="BBCA.JK" />);
    fireEvent.click(screen.getByRole("button", { name: /Kunci tesis/ }));
    expect(screen.getByRole("button", { name: "Netral" }).className).toContain("bg-text-secondary");
    expect(screen.getByRole("button", { name: "Perbarui tesis" })).toBeTruthy();
    expect(screen.getByDisplayValue("9000")).toBeTruthy();
    expect(screen.getByDisplayValue("8500")).toBeTruthy();
    expect(screen.getByDisplayValue("menunggu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));
    expect(thesis.remove).toHaveBeenCalledWith("BBCA.JK");
  });

  it("a failed save shows the error and keeps the form open", async () => {
    thesis.upsert.mockRejectedValue(new Error("Server sibuk"));
    render(<ThesisButton ticker="BBCA.JK" />);
    fireEvent.click(screen.getAllByRole("button", { name: "Kunci tesis" })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: "Kunci tesis" }).at(-1)!);
    expect(await screen.findByText("Server sibuk")).toBeTruthy();
    expect(screen.getByText("Kunci tesis BBCA")).toBeTruthy();
  });
});
