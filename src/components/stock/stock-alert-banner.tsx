"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { useStockAlerts } from "@/hooks/use-stock-alerts";
import { useHydrated } from "@/hooks/use-hydrated";

type Alert = ReturnType<typeof useStockAlerts>["latestAlert"];

export function StockAlertBanner({ ticker }: { ticker: string }) {
  const { latestAlert } = useStockAlerts(ticker);
  const hydrated = useHydrated();
  // The banner hides for the alert it was closed or timed out for; any other alert shows it.
  // (was a visible flag set synchronously in an effect)
  const [hiddenFor, setHiddenFor] = useState<Alert>(null);
  // no alert → forget the hidden one, so the same alert coming back shows again
  const [seenAlert, setSeenAlert] = useState(latestAlert);
  if (seenAlert !== latestAlert) {
    setSeenAlert(latestAlert);
    if (!latestAlert) setHiddenFor(null);
  }

  useEffect(() => {
    if (!latestAlert) return;
    const timer = setTimeout(() => setHiddenFor(latestAlert), 5000);
    return () => clearTimeout(timer);
  }, [latestAlert]);

  const visible = hydrated && !!latestAlert && hiddenFor !== latestAlert;
  if (!visible || !latestAlert) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-bg-card border border-border rounded-xl p-4 depth-shadow-strong z-50 max-w-sm animate-in slide-in-from-right">
      <div className="flex items-start gap-3">
        <Bell className="w-[18px] h-[18px] text-accent shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-accent uppercase tracking-wide">
            Stock Alert
          </p>
          <div className="mt-1 space-y-0.5">
            {latestAlert.alerts.map((a, i) => (
              <p key={i} className="text-sm text-text-primary">
                {a.message}
              </p>
            ))}
          </div>
        </div>
        <button
          onClick={() => setHiddenFor(latestAlert)}
          className="text-text-tertiary hover:text-text-primary shrink-0 p-2 -m-2"
          aria-label="Tutup"
        >
          <X className="w-[14px] h-[14px]" />
        </button>
      </div>
    </div>
  );
}
