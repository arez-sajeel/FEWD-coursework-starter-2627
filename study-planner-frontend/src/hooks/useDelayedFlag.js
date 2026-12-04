import { useEffect, useState } from "react";

// True once `active` has stayed true for `delayMs`, and false again as soon as it is not.
// Used to say something only when a wait is longer than usual.
export function useDelayedFlag(active, delayMs) {
  const [elapsed, setElapsed] = useState(false);

  useEffect(() => {
    if (!active) return undefined;
    const timer = setTimeout(() => setElapsed(true), delayMs);
    return () => {
      clearTimeout(timer);
      setElapsed(false);
    };
  }, [active, delayMs]);

  // `elapsed` is only reset by the cleanup above, which runs after the render where `active`
  // turns false; checking `active` here keeps that render from showing a stale true.
  return active && elapsed;
}
