/**
 * Safe redirect validator untuk return-to-context (?next=).
 *
 * Aturan anti open-redirect:
 * - Wajib path internal yang diawali "/"
 * - DILARANG diawali "//" (protocol-relative URL)
 * - DILARANG diawali "/\\" (backslash bypass)
 * - DILARANG memuat "://" (skema protokol apa pun)
 * - DILARANG memuat karakter kontrol (\r, \n, \t)
 */
export function sanitizeNextUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.startsWith("/\\") &&
    !/^\/[/\\]/.test(trimmed) &&
    !trimmed.includes("://") &&
    !/[\r\n\t]/.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

export const AUTH_NEXT_STORAGE_KEY = "tk_auth_next";

export function storeAuthNext(url: string | null | undefined): void {
  if (typeof window === "undefined") return;
  const safe = sanitizeNextUrl(url);
  if (safe) {
    try {
      sessionStorage.setItem(AUTH_NEXT_STORAGE_KEY, safe);
    } catch {
      // storage quota / restricted context
    }
  }
}

export function getStoredAuthNext(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(AUTH_NEXT_STORAGE_KEY);
    return sanitizeNextUrl(raw);
  } catch {
    return null;
  }
}

export function clearStoredAuthNext(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(AUTH_NEXT_STORAGE_KEY);
  } catch {
    // ignore
  }
}
