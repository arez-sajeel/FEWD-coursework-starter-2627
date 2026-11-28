import { isTokenExpired } from "../utils/token";

// The logged-in session ({ token, username }) is kept in localStorage so a page reload
// keeps the user signed in. Storage access is wrapped because browsers can block it.

export const SESSION_KEY = "studyPlanner.session";
// The starter stored a bare token under this key (sometimes the string "undefined").
const LEGACY_TOKEN_KEY = "token";

const isValidShape = (value) =>
  value !== null &&
  typeof value === "object" &&
  typeof value.token === "string" &&
  value.token !== "" &&
  typeof value.username === "string";

// Returns { session, expired }:
// - session: the stored session if it is well-formed and not expired, otherwise null
// - expired: true when a well-formed session was found but its token had run out, so the
//   app can tell the user why they are logged out
export const loadSession = (now = Date.now()) => {
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw === null) return { session: null, expired: false };

    const value = JSON.parse(raw);
    if (!isValidShape(value)) {
      localStorage.removeItem(SESSION_KEY);
      return { session: null, expired: false };
    }
    if (isTokenExpired(value.token, now)) {
      localStorage.removeItem(SESSION_KEY);
      return { session: null, expired: true };
    }
    return { session: { token: value.token, username: value.username }, expired: false };
  } catch {
    return { session: null, expired: false };
  }
};

export const saveSession = ({ token, username }) => {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token, username }));
  } catch {
    // Without storage the session still works until the page is reloaded.
  }
};

export const clearSession = () => {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage is unavailable, so there is nothing to clear.
  }
};
