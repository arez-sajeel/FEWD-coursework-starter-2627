import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";

// Test-only: reports the router's current location and navigate function, so a test can
// read the URL or go Back. Used by renderApp.
export function RouterSpy({ onChange }) {
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    onChange({ url: `${location.pathname}${location.search}`, navigate });
  }, [location, navigate, onChange]);
  return null;
}
