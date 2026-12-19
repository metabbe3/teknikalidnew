"use client";

import { useSyncExternalStore } from "react";
import { tgDeepLink, tgAnonSuffix } from "@/lib/tg-deeplink";

const botStart = (payload: string) => `https://t.me/TeknikalidAgentBot?start=${encodeURIComponent(payload)}`;
// The identity suffix lives in localStorage: the full link is a snapshot of that store, read once per
// render after hydration (the suffix does not change during a session, so there is nothing to subscribe to).
const subscribeToNothing = () => () => {};

/**
 * WatchTelegramButton (PRD prd-2026-11-18-01 AC1): tombol "Pantau via Telegram"
 * di halaman saham — satu pintu tgDeepLink() supaya suffix identitas web
 * (__a_<12hex> dari localStorage eng_anon) IKUT terkirim; server component
 * tidak bisa baca localStorage makanya href lama inline selalu polos.
 *
 * Hydration-safe: render href dasar (tanpa suffix) saat SSR/hydration, lalu href penuh — tanpa mismatch.
 */
export function WatchTelegramButton({
  ticker,
  engagement,
  className,
  children,
  startParam,
}: {
  ticker: string;
  engagement: string;
  className: string;
  children: React.ReactNode;
  /** Base payload tanpa suffix (default: CODE_JK). Utk varian web_CODE. */
  startParam?: string;
}) {
  const baseParam =
    startParam ??
    `${ticker.replace(/\.JK$/, "").toUpperCase()}_JK`;
  const href = useSyncExternalStore(
    subscribeToNothing,
    () => (startParam ? botStart(startParam + tgAnonSuffix()) : tgDeepLink([ticker])),
    () => botStart(baseParam)
  );

  return (
    <a
      href={href}
      data-engagement={engagement}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}
