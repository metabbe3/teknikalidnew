import { useSyncExternalStore } from "react";

// Shared "has this component hydrated on the client?" flag.
//
// Replaces `const [mounted, setMounted] = useState(false); useEffect(() => setMounted(true), [])` (or the
// useLayoutEffect form). That form renders the pre-hydration state on the server AND on the first client
// render, then calls setState inside an effect, which is a cascading render (react-hooks/set-state-in-effect).
// useSyncExternalStore reads the server snapshot during SSR and hydration and the client snapshot right after,
// so the visible behaviour is the same (placeholder on the server, hydrated content on the client, no
// hydration mismatch) without the extra render pass. Same pattern as guest-quota.tsx.
//
// There is nothing to subscribe to: the store never changes after hydration.
const emptySubscribe = () => () => {};

/** True once the component is running on the client (after hydration); false on the server and during hydration. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}
