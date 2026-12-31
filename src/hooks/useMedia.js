import { useSyncExternalStore } from "react";

/** Téléphone : même limite que les styles. */
export const PHONE = "(max-width: 759.98px)";

export function useMedia(query) {
  return useSyncExternalStore(
    (callback) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", callback);
      return () => list.removeEventListener("change", callback);
    },
    () => window.matchMedia(query).matches,
  );
}
