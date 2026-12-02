import { useCallback, useState } from "react";
import { useAuth } from "./useAuth";
import { DEFAULT_CAPACITY, parseCapacity } from "../utils/workload";

export const capacityStorageKey = (username) => `studyPlanner.dailyCapacity.${username}`;

const readCapacity = (key) => {
  try {
    return parseCapacity(localStorage.getItem(key)) ?? DEFAULT_CAPACITY;
  } catch {
    return DEFAULT_CAPACITY;
  }
};

// How many hours a day the logged-in user plans to study, for the workload forecast.
// It is a view preference like the theme, so it is kept in this browser's localStorage,
// per username, rather than on the server. A missing, blocked or invalid value gives the
// default. setCapacity ignores values parseCapacity rejects. (Logging out unmounts the
// dashboard, so the next user always starts by reading their own key.)
export function useDailyCapacity() {
  const { username } = useAuth();
  const key = capacityStorageKey(username);
  const [capacity, setStored] = useState(() => readCapacity(key));

  const setCapacity = useCallback(
    (value) => {
      const next = parseCapacity(value);
      if (next === null) return;
      setStored(next);
      try {
        localStorage.setItem(key, String(next));
      } catch {
        // Storage blocked: the value still applies until the page is reloaded.
      }
    },
    [key]
  );

  return [capacity, setCapacity];
}
