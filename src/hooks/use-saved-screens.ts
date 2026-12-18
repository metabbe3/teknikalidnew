"use client";

/**
 * Saved screener screens — guest localStorage "Simpananku" (Retention Loop v1).
 * SSR-safe: list kosong saat render server & hydration; dibaca lewat useSyncExternalStore begitu hydration
 * selesai (0 hydration mismatch) — tanpa setState di dalam effect.
 */
import { useCallback, useSyncExternalStore } from "react";
import { useSession } from "next-auth/react";
import { useHydrated } from "@/hooks/use-hydrated";
import {
  readSavedScreens,
  saveScreen as persistScreen,
  removeSavedScreen as removeScreen,
  SAVED_SCREENS_EVENT,
  REGISTER_PROMPT_EVENT,
  type SavedScreen,
} from "@/lib/guest-storage";

// Referensi stabil — getSnapshot useSyncExternalStore TIDAK BOLEH balik array baru (lihat guest-quota.tsx).
const NO_SCREENS: SavedScreen[] = [];
let cachedScreens: SavedScreen[] = NO_SCREENS;
let cachedKey = "";
function stableSavedScreens(): SavedScreen[] {
  const screens = readSavedScreens();
  const key = JSON.stringify(screens);
  if (key !== cachedKey) {
    cachedKey = key;
    cachedScreens = screens;
  }
  return cachedScreens;
}

export function useSavedScreens() {
  const { data: session } = useSession();
  const isGuest = !session?.user;
  const mounted = useHydrated();

  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!isGuest) return () => {};
      window.addEventListener(SAVED_SCREENS_EVENT, onChange);
      return () => window.removeEventListener(SAVED_SCREENS_EVENT, onChange);
    },
    [isGuest],
  );
  const screens = useSyncExternalStore(
    subscribe,
    () => (isGuest ? stableSavedScreens() : NO_SCREENS),
    () => NO_SCREENS,
  );

  const save = useCallback(
    (screen: { key: string; label: string; queryString: string }): SavedScreen[] | null => {
      if (!isGuest) return null;
      const next = persistScreen(screen);
      if (next) {
        window.dispatchEvent(new CustomEvent(SAVED_SCREENS_EVENT, { detail: next }));
        // Moment-of-intent (prd-2026-10-26-01): preset tersimpan = peak intent.
        window.dispatchEvent(new CustomEvent(REGISTER_PROMPT_EVENT, { detail: { source: "preset_save" } }));
      }
      return next;
    },
    [isGuest],
  );

  const remove = useCallback(
    (queryString: string): void => {
      if (!isGuest) return;
      const next = removeScreen(queryString);
      window.dispatchEvent(new CustomEvent(SAVED_SCREENS_EVENT, { detail: next }));
    },
    [isGuest],
  );

  return { screens, save, remove, mounted: mounted && isGuest, isGuest };
}
