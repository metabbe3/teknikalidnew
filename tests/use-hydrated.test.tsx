// @vitest-environment happy-dom
// T-002 lint slice 3 — written BEFORE src/hooks/use-hydrated.ts existed (seen failing: module not found).
// useHydrated() replaces the `useState(false) + useEffect(() => setMounted(true), [])` pattern in 11 places
// (react-hooks/set-state-in-effect). What must stay true is the behaviour of that pattern:
//   SSR markup shows the pre-hydration state, a client render shows the hydrated state, and hydrating the
//   SSR markup switches to the hydrated state with no hydration mismatch.
import { describe, it, expect, vi, afterEach } from "vitest";
import React, { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot as reactHydrateRoot } from "react-dom/client";
import { render } from "@testing-library/react";
import { useHydrated } from "../src/hooks/use-hydrated";

function Probe({ label }: { label?: string }) {
  const hydrated = useHydrated();
  return <span data-hydrated={hydrated ? "client" : "server"}>{label ?? "probe"}</span>;
}

// @testing-library/react sets this for its own render(); the hydration test drives react-dom directly.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useHydrated", () => {
  it("is false on the server: SSR markup carries the pre-hydration state", () => {
    const html = renderToString(<Probe />);
    expect(html).toContain('data-hydrated="server"');
    expect(html).not.toContain('data-hydrated="client"');
  });

  it("is true for a client render", () => {
    const { container } = render(<Probe />);
    expect(container.innerHTML).toContain('data-hydrated="client"');
  });

  it("stays true across re-renders", () => {
    const { container, rerender } = render(<Probe label="a" />);
    rerender(<Probe label="b" />);
    expect(container.innerHTML).toContain('data-hydrated="client"');
    expect(container.textContent).toBe("b");
  });

  it("switches to true right after hydrating the SSR markup, with no hydration mismatch", async () => {
    const html = renderToString(<Probe />);
    const errors: unknown[] = [];
    vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
    });
    const container = document.createElement("div");
    container.innerHTML = html;
    expect(container.innerHTML).toContain('data-hydrated="server"');
    await act(async () => {
      reactHydrateRoot(container, <Probe />);
    });
    expect(container.innerHTML).toContain('data-hydrated="client"');
    expect(errors.filter((e) => /hydrat|did not match/i.test(String(e)))).toEqual([]);
  });
});
