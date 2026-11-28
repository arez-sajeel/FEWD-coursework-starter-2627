import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { App } from "../App";
import { AuthProvider } from "../context/AuthProvider";
import { ToastProvider } from "../context/ToastProvider";
import { SESSION_KEY } from "../services/session";
import { makeToken } from "./helpers";
import { RouterSpy } from "./RouterSpy";

export const storeSession = (session) => {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
};

export const readStoredSession = () => JSON.parse(localStorage.getItem(SESSION_KEY));

export const validSession = (overrides = {}) => ({
  token: makeToken(),
  username: "testuser",
  ...overrides,
});

// Renders the real app (routes, layouts, providers) at `route`, the same way main.jsx
// does but with an in-memory router. Pass `session` to start logged in.
// Also returns location() (the current path and query string, e.g. to "reload" the app at
// it) and back(), which acts like the browser's Back button.
export const renderApp = ({ route = "/", session, fakeTimers = false } = {}) => {
  if (session) storeSession(session);
  const user = userEvent.setup(fakeTimers ? { advanceTimers: vi.advanceTimersByTime } : {});
  const router = {};
  const updateRouter = (current) => Object.assign(router, current);
  const result = render(
    <MemoryRouter initialEntries={[route]} useTransitions={false}>
      <RouterSpy onChange={updateRouter} />
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
  const location = () => router.url;
  const back = () => act(() => router.navigate(-1));
  return { user, location, back, ...result };
};
