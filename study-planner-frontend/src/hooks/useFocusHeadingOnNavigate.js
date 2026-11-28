import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";

// Moves keyboard and screen-reader focus to the page's <h1> after an in-app navigation,
// as a full page load would. Without this, focus stays on the link that was clicked
// (or is lost when that link disappears) and the new page is not announced.
// The first load ("POP" navigation, e.g. typing the URL or reloading) is left alone so the
// browser's normal start position is kept; later back/forward navigations still move focus.
export function useFocusHeadingOnNavigate(containerRef) {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const lastFocusedPath = useRef(navigationType === "POP" ? pathname : null);

  useEffect(() => {
    if (lastFocusedPath.current === pathname) return;
    lastFocusedPath.current = pathname;
    const container = containerRef.current;
    const target = container?.querySelector("h1") ?? container;
    target?.focus();
  }, [pathname, containerRef]);
}
