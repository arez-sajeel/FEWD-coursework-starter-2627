import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SESSION_EXPIRED_MESSAGE } from "../context/AuthContext";
import { SESSION_KEY } from "../services/session";
import { jsonResponse, makeToken, stubFetch } from "./helpers";
import { renderApp, validSession } from "./renderApp";

describe("session expiry", () => {
  it("logs out on a 401 from a task call and shows the message on the login page", async () => {
    let tokenStillValid = false;
    stubFetch(({ method, path }) => {
      if (method === "GET" && path === "/api/tasks") {
        return tokenStillValid
          ? jsonResponse(200, [])
          : jsonResponse(401, { error: "Invalid or expired token" });
      }
      if (method === "POST" && path === "/api/users/login") return jsonResponse(200, { token: makeToken() });
      return undefined;
    });
    const { user } = renderApp({ route: "/tasks", session: validSession() });

    expect(await screen.findByText(SESSION_EXPIRED_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();

    // Logging in again returns to the page the user was on.
    tokenStillValid = true;
    await user.type(screen.getByLabelText("Username"), "testuser");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Tasks" })).toBeInTheDocument();
    expect(screen.queryByText(SESSION_EXPIRED_MESSAGE)).not.toBeInTheDocument();
  });

  it("shows the message when the stored token has already expired at startup", async () => {
    const fetchMock = stubFetch(() => undefined);
    renderApp({ route: "/dashboard", session: validSession({ token: makeToken({ expiresInSeconds: -60 }) }) });

    expect(await screen.findByText(SESSION_EXPIRED_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("logs out when the token's expiry time passes, even without a request", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    stubFetch(({ method, path }) => (method === "GET" && path === "/api/tasks" ? jsonResponse(200, []) : undefined));
    renderApp({
      route: "/dashboard",
      session: validSession({ token: makeToken({ expiresInSeconds: 120 }) }),
      fakeTimers: true,
    });

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();

    // shouldAdvanceTime lets real time move the fake clock too (so findBy* can poll), so
    // the checks leave a wide margin either side of the 120 s expiry.
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByText(SESSION_EXPIRED_MESSAGE)).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(61_000));
    expect(screen.getByText(SESSION_EXPIRED_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });
});
