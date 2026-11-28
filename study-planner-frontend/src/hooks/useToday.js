import { useEffect, useState } from "react";
import { todayString } from "../utils/dates";

// One second past midnight, so the timer never fires a moment too early.
const MIDNIGHT_MARGIN_MS = 1000;

const msUntilNextMidnight = () => {
  const now = new Date();
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return nextMidnight - now + MIDNIGHT_MARGIN_MS;
};

// Today's local date as "YYYY-MM-DD", kept current: it updates at the next local midnight,
// and is re-checked whenever the tab becomes visible again (timers are paused while a laptop
// sleeps, so the midnight timer alone could be late). Labels like "Due today" use this.
export function useToday() {
  const [today, setToday] = useState(todayString);

  useEffect(() => {
    // Setting the same string again does not re-render.
    const refresh = () => setToday(todayString());
    const timer = setTimeout(refresh, msUntilNextMidnight());
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [today]);

  return today;
}
