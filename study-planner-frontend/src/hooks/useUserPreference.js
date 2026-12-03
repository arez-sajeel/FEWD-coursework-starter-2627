import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./useAuth";

export const preferenceStorageKey = (name, username) => `studyPlanner.${name}.${username}`;

const readPreference = (key, parse, fallback) => {
  try {
    return parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

// A number the logged-in user chooses for how a view behaves (the dashboard's daily capacity,
// the board's work-in-progress limit). It is a view preference like the theme, so it is kept
// in this browser's localStorage, per username, rather than on the server.
//
// parse(value)  the clean value, or null when the value is missing or invalid
// fallback      used when nothing valid is stored, or storage is blocked
//
// Returns [value, setValue]; setValue ignores anything parse rejects. Logging out unmounts
// the pages that use this, so the next user always starts by reading their own key.
// A change made in another tab (a "storage" event for this key) is picked up straight away.
export function useUserPreference(name, parse, fallback) {
  const { username } = useAuth();
  const key = preferenceStorageKey(name, username);
  const [value, setStored] = useState(() => readPreference(key, parse, fallback));

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === key || event.key === null) setStored(readPreference(key, parse, fallback));
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [key, parse, fallback]);

  const setValue = useCallback(
    (input) => {
      const next = parse(input);
      if (next === null) return;
      setStored(next);
      try {
        localStorage.setItem(key, String(next));
      } catch {
        // Storage blocked: the value still applies until the page is reloaded.
      }
    },
    [key, parse]
  );

  return [value, setValue];
}
