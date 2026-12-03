import { useCallback, useEffect, useRef } from "react";

export const POLL_INTERVAL_MS = 30_000;
export const MAX_POLL_INTERVAL_MS = 5 * 60_000;
// Switching to a tab fires both "visibilitychange" and "focus"; a second trigger this soon
// after a run finished is skipped.
export const MIN_REFRESH_GAP_MS = 2_000;
// How soon to try again when a run's result could not be used (see TasksProvider).
export const RETRY_SOON_MS = 1_000;

const isVisible = () => document.visibilityState === "visible";
const isOnline = () => navigator.onLine !== false;

// Calls `run` every `intervalMs` while `enabled`, the tab is visible and the browser is online.
//
// run() -> promise of "ok" | "failed" | "retry"
//   "failed" doubles the wait (up to 5 minutes), "ok" resets it, "retry" tries again in 1 s.
//
// Requests never overlap: the next run is only scheduled once the previous one has finished
// (a setTimeout chain, not setInterval), and a trigger that arrives during a run is ignored.
// Hiding the tab cancels the timer; showing or focusing it again runs straight away.
// Returns requestRefresh(), which asks for a run soon (or right after the current one).
export function useVisiblePolling(run, { enabled = true, intervalMs = POLL_INTERVAL_MS } = {}) {
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  const requestRef = useRef(() => {});

  useEffect(() => {
    if (!enabled) return undefined;

    let timer = null;
    let inFlight = false;
    let stopped = false;
    let retrySoon = false;
    let delay = intervalMs;
    // Counts as a run: the data was loaded just before polling was enabled.
    let lastFinished = Date.now();

    const clear = () => {
      clearTimeout(timer);
      timer = null;
    };

    const schedule = (ms) => {
      clear();
      if (!stopped && isVisible() && isOnline()) timer = setTimeout(tick, ms);
    };

    async function tick() {
      timer = null;
      if (inFlight || stopped || !isVisible() || !isOnline()) return;
      inFlight = true;
      retrySoon = false;
      let result;
      try {
        result = await runRef.current();
      } catch {
        result = "failed";
      }
      inFlight = false;
      lastFinished = Date.now();
      if (result === "failed") delay = Math.min(delay * 2, MAX_POLL_INTERVAL_MS);
      else delay = intervalMs;
      schedule(result === "retry" || retrySoon ? RETRY_SOON_MS : delay);
    }

    // The tab is back (visible, focused or online again): refresh now, unless a run is in
    // flight or has only just finished, in which case make sure the next one is scheduled.
    const wake = () => {
      if (inFlight || !isVisible() || !isOnline()) return;
      if (Date.now() - lastFinished >= MIN_REFRESH_GAP_MS) tick();
      else if (timer === null) schedule(delay);
    };

    const handleVisibility = () => (isVisible() ? wake() : clear());

    requestRef.current = () => {
      if (inFlight) retrySoon = true;
      else schedule(RETRY_SOON_MS);
    };

    schedule(delay);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    window.addEventListener("offline", clear);
    return () => {
      stopped = true;
      clear();
      requestRef.current = () => {};
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", clear);
    };
  }, [enabled, intervalMs]);

  return useCallback(() => requestRef.current(), []);
}
