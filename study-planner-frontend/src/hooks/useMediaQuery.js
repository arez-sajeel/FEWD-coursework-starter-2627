import { useCallback, useSyncExternalStore } from "react";

// Whether a CSS media query matches, kept up to date as the window or device changes.
// useSyncExternalStore subscribes to the browser's own change event, so there is no state
// copy that could fall out of step.
export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query]
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
