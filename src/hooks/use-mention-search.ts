"use client";

import { useState, useEffect, useRef, useCallback } from "react";

export interface MentionUser {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  reputation: number;
  isFollowing: boolean;
}

export function useMentionSearch(query: string, debounceMs = 300) {
  // Results are stored with the query they answer, so a cleared or changed query shows nothing
  // stale and a slow answer for an older query cannot overwrite the current one.
  const [result, setResult] = useState<{ q: string; users: MentionUser[] } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const search = useCallback(async (q: string) => {
    if (!q) return;
    setIsLoading(true);
    let users: MentionUser[] | null = null;
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const json = await res.json();
        users = json.data ?? [];
      }
    } catch {
      users = [];
    } finally {
      const found = users;
      setResult((prev) => ({ q, users: found ?? (prev?.q === q ? prev.users : []) }));
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    clearTimeout(timerRef.current);
    if (!query) return;
    timerRef.current = setTimeout(() => search(query), debounceMs);
    return () => clearTimeout(timerRef.current);
  }, [query, debounceMs, search]);

  const users = result?.q === query ? result.users : [];
  return { users, isLoading };
}
