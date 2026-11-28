import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { App } from "../App";
import { AuthProvider } from "../context/AuthProvider";
import { ToastProvider } from "../context/ToastProvider";
import { SESSION_KEY } from "../services/session";
import { makeToken } from "./helpers";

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
export const renderApp = ({ route = "/", session, fakeTimers = false } = {}) => {
  if (session) storeSession(session);
  const user = userEvent.setup(fakeTimers ? { advanceTimers: vi.advanceTimersByTime } : {});
  const result = render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
  return { user, ...result };
};
