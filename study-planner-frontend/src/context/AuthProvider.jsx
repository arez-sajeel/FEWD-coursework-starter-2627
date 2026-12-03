import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthContext, LOGGED_OUT_ELSEWHERE_MESSAGE, SESSION_EXPIRED_MESSAGE } from "./AuthContext";
import { ApiError, loginUser, registerUser, setUnauthorizedHandler } from "../services/api";
import { SESSION_KEY, clearSession, loadSession, saveSession } from "../services/session";
import { msUntilExpiry } from "../utils/token";

// setTimeout stores its delay as a 32-bit signed integer; anything longer fires immediately.
const MAX_TIMER_DELAY = 2 ** 31 - 1;

// Reads localStorage once, on the first render. A stored token that has already expired
// produces the same notice as one that expires while the app is open.
const initialState = () => {
  const { session, expired } = loadSession();
  return { session, notice: expired ? SESSION_EXPIRED_MESSAGE : null };
};

export function AuthProvider({ children }) {
  const [{ session, notice }, setState] = useState(initialState);
  const token = session?.token ?? null;

  // The only place a session ends. `expired` decides whether the login page explains why.
  const logout = useCallback(({ expired = false } = {}) => {
    clearSession();
    setState({ session: null, notice: expired ? SESSION_EXPIRED_MESSAGE : null });
  }, []);

  // The current token, readable from the 401 handler below without re-registering it.
  const tokenRef = useRef(token);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  // Any API call that gets a 401 for the current token ends the session. A late 401 for an
  // older token (e.g. a request sent before logging in again) is ignored.
  useEffect(() => {
    setUnauthorizedHandler((usedToken) => {
      if (usedToken === tokenRef.current) logout({ expired: true });
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Tabs share localStorage, and a change to it fires a "storage" event in every other tab
  // (never in the tab that made it). Logging out in one tab therefore logs out all of them, and
  // logging in (possibly as someone else) elsewhere switches this tab to that session. App.jsx
  // keys the task data on the token, so a switch starts from an empty list.
  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== SESSION_KEY && event.key !== null) return;
      const { session: stored } = loadSession();
      setState((state) => {
        if (stored === null) {
          return state.session === null ? state : { session: null, notice: LOGGED_OUT_ELSEWHERE_MESSAGE };
        }
        if (stored.token === state.session?.token) return state;
        return { session: stored, notice: null };
      });
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // End the session when the token's own expiry time arrives, even if no request is made.
  // A delay too long for setTimeout is skipped; the server's 401 still catches that case.
  useEffect(() => {
    if (!token) return undefined;
    const delay = msUntilExpiry(token);
    if (delay > MAX_TIMER_DELAY) return undefined;
    const timer = setTimeout(() => logout({ expired: true }), delay);
    return () => clearTimeout(timer);
  }, [token, logout]);

  const login = useCallback(async (username, password) => {
    const data = await loginUser({ username, password });
    // The starter stored whatever came back, so a failed login saved the string "undefined".
    // Only a real token string is ever stored.
    if (typeof data?.token !== "string" || data.token === "") {
      throw new ApiError("Login failed: the server did not return a session. Please try again.");
    }
    // The token does not contain the username, so keep the one the user signed in with
    // (trimmed, as the server does).
    const newSession = { token: data.token, username: username.trim() };
    saveSession(newSession);
    setState({ session: newSession, notice: null });
  }, []);

  // Registration does not return a token, so log straight in with the same details.
  // If that login fails (e.g. rate-limited), say the account exists, so the user logs in
  // rather than trying to register again and getting "Username is already taken".
  const register = useCallback(
    async (username, password) => {
      await registerUser({ username, password });
      try {
        await login(username, password);
      } catch (err) {
        throw new ApiError(
          `Your account was created, but you could not be logged in automatically (${err.message}). Please log in.`,
          { status: err.status }
        );
      }
    },
    [login]
  );

  const clearNotice = useCallback(() => {
    setState((state) => (state.notice === null ? state : { ...state, notice: null }));
  }, []);

  const value = useMemo(
    () => ({
      token,
      username: session?.username ?? null,
      isAuthenticated: token !== null,
      notice,
      login,
      register,
      logout,
      clearNotice,
    }),
    [token, session, notice, login, register, logout, clearNotice]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
