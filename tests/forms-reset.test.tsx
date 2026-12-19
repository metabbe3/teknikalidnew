// @vitest-environment happy-dom
// T-002 lint slice 3 — characterisation of the three forms that reset themselves when they open,
// written BEFORE the resetting setState left the effects (react-hooks/set-state-in-effect).
// (The AskAiFab block left with its component when main removed the AI features, PR #6.)
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

const mut = vi.hoisted(() => ({ add: vi.fn(), update: vi.fn(), invalidate: vi.fn(), toast: vi.fn(), sonner: vi.fn() }));
vi.mock("@tanstack/react-query", () => ({
  useMutation: (o: { mutationFn?: (...a: unknown[]) => unknown }) => ({ mutate: o.mutationFn, isPending: false }),
  useQueryClient: () => ({ invalidateQueries: mut.invalidate }),
}));
vi.mock("sonner", () => ({ toast: mut.sonner }));
vi.mock("../src/hooks/use-portfolio", () => ({
  useAddHolding: () => ({ mutateAsync: mut.add, isPending: false }),
  useUpdateHolding: () => ({ mutateAsync: mut.update, isPending: false }),
}));
vi.mock("../src/components/paper-trading/toast", () => ({ useToast: () => ({ toast: mut.toast }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => "/" }));
const session = vi.hoisted(() => ({
  status: "unauthenticated" as string,
  data: null as null | { user: { id: string; name?: string | null; email?: string | null } },
}));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: session.data, status: session.status, update: async () => null }),
}));

import { ArticleEditModal } from "../src/components/admin/article-edit-modal";
import { AddHoldingForm } from "../src/components/portfolio/add-holding-form";
import { EditHoldingForm } from "../src/components/portfolio/edit-holding-form";
import { IDX_STOCKS } from "../src/lib/constants";
import type { HoldingItem } from "../src/hooks/use-portfolio";

const ARTICLE_A = {
  id: "a1",
  slug: "laporan-keuangan-bbca",
  title: "Laporan Keuangan BBCA",
  excerpt: "Ringkasan kuartal",
  content: "# Isi",
  tags: ["perbankan", "BBCA"],
  tickerTag: "BBCA",
  isListed: true,
};
const ARTICLE_B = { ...ARTICLE_A, id: "b2", slug: "tlkm-analisa", title: "Analisa TLKM", tickerTag: null, tags: [] };

function holding(ticker: string, buyPrice: number): HoldingItem {
  return {
    ticker,
    name: ticker,
    sector: "",
    buyPrice,
    quantity: 200,
    buyDate: "2026-01-05",
    notes: `${ticker} catatan`,
    currentPrice: null,
    pnl: null,
    pnlPercent: null,
    marketValue: null,
    rsi14: null,
    macdSignal: null,
    sma50: null,
  } as HoldingItem;
}

beforeEach(() => {
  mut.add.mockReset().mockResolvedValue(undefined);
  mut.update.mockReset().mockResolvedValue(undefined);
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("ArticleEditModal", () => {
  it("renders nothing while closed", () => {
    const { container } = render(<ArticleEditModal article={ARTICLE_A} open={false} onClose={() => {}} />);
    expect(container.innerHTML).toBe("");
  });

  it("opens prefilled from the article, and re-opening for the same article discards the edits", () => {
    const { rerender } = render(<ArticleEditModal article={ARTICLE_A} open onClose={() => {}} />);
    expect(screen.getByDisplayValue("Laporan Keuangan BBCA")).toBeTruthy();
    expect(screen.getByDisplayValue("perbankan, BBCA")).toBeTruthy();
    expect(screen.getByDisplayValue("BBCA")).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue("Laporan Keuangan BBCA"), { target: { value: "Judul diubah" } });
    rerender(<ArticleEditModal article={ARTICLE_A} open={false} onClose={() => {}} />);
    rerender(<ArticleEditModal article={ARTICLE_A} open onClose={() => {}} />);
    expect(screen.getByDisplayValue("Laporan Keuangan BBCA")).toBeTruthy();
  });

  it("opening for another article shows that article", () => {
    const { rerender } = render(<ArticleEditModal article={ARTICLE_A} open onClose={() => {}} />);
    rerender(<ArticleEditModal article={ARTICLE_B} open onClose={() => {}} />);
    expect(screen.getByDisplayValue("Analisa TLKM")).toBeTruthy();
    expect(screen.getAllByDisplayValue("")).toHaveLength(2); // empty tags and empty ticker
    expect(screen.queryByDisplayValue("BBCA")).toBeNull();
  });
});

describe("AddHoldingForm", () => {
  it("renders nothing while closed", () => {
    const { container } = render(<AddHoldingForm open={false} onClose={() => {}} />);
    expect(container.innerHTML).toBe("");
  });

  it("a prefill ticker skips the search step; a re-open resets the fields", () => {
    const bbc = IDX_STOCKS.find((s) => s.ticker === "BBCA.JK")!;
    const { rerender } = render(<AddHoldingForm open onClose={() => {}} prefillTicker="BBCA.JK" />);
    expect(screen.getByText(bbc.ticker.replace(".JK", ""))).toBeTruthy();
    expect(screen.queryByPlaceholderText("Cari saham... (misal: BBCA, Bank Central)")).toBeNull();
    fireEvent.change(screen.getByPlaceholderText("9500"), { target: { value: "9100" } });
    fireEvent.change(screen.getByPlaceholderText("Dibeli karena..."), { target: { value: "catatan" } });
    rerender(<AddHoldingForm open={false} onClose={() => {}} prefillTicker="BBCA.JK" />);
    rerender(<AddHoldingForm open onClose={() => {}} prefillTicker="BBCA.JK" />);
    expect((screen.getByPlaceholderText("9500") as HTMLInputElement).value).toBe("");
    expect((screen.getByPlaceholderText("Dibeli karena...") as HTMLInputElement).value).toBe("");
    expect(screen.getByText(bbc.ticker.replace(".JK", ""))).toBeTruthy();
  });

  it("another ticker while the form is open starts a fresh form (the old effect reset on a new prefill)", () => {
    const tlkm = IDX_STOCKS.find((s) => s.ticker === "TLKM.JK")!;
    const { rerender } = render(<AddHoldingForm open onClose={() => {}} prefillTicker="BBCA.JK" />);
    fireEvent.change(screen.getByPlaceholderText("9500"), { target: { value: "9100" } });
    rerender(<AddHoldingForm open onClose={() => {}} prefillTicker="TLKM.JK" />);
    expect((screen.getByPlaceholderText("9500") as HTMLInputElement).value).toBe("");
    expect(screen.getByText(tlkm.ticker.replace(".JK", ""))).toBeTruthy();
  });

  it("without a prefill the search step shows", () => {
    render(<AddHoldingForm open onClose={() => {}} />);
    expect(screen.getByPlaceholderText("Cari saham... (misal: BBCA, Bank Central)")).toBeTruthy();
  });
});

describe("EditHoldingForm", () => {
  it("renders nothing while closed and fills from the holding when opened", () => {
    const { rerender } = render(<EditHoldingForm holding={holding("BBCA.JK", 9500)} open={false} onClose={() => {}} />);
    expect(document.body.textContent).not.toContain("Edit");
    rerender(<EditHoldingForm holding={holding("BBCA.JK", 9500)} open onClose={() => {}} />);
    expect(screen.getByDisplayValue("9500")).toBeTruthy();
    expect(screen.getByDisplayValue("2")).toBeTruthy(); // 200 shares = 2 lots
    expect(screen.getByDisplayValue("2026-01-05")).toBeTruthy();
    expect(screen.getByDisplayValue("BBCA.JK catatan")).toBeTruthy();
  });

  it("edits are dropped when the form re-opens, also for another holding", () => {
    const { rerender } = render(<EditHoldingForm holding={holding("BBCA.JK", 9500)} open onClose={() => {}} />);
    fireEvent.change(screen.getByDisplayValue("9500"), { target: { value: "1" } });
    rerender(<EditHoldingForm holding={holding("BBCA.JK", 9500)} open={false} onClose={() => {}} />);
    rerender(<EditHoldingForm holding={holding("BBCA.JK", 9500)} open onClose={() => {}} />);
    expect(screen.getByDisplayValue("9500")).toBeTruthy();
    rerender(<EditHoldingForm holding={holding("TLKM.JK", 3800)} open onClose={() => {}} />);
    expect(screen.getByDisplayValue("3800")).toBeTruthy();
    expect(screen.getByDisplayValue("TLKM.JK catatan")).toBeTruthy();
  });
});
