import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SLOW_REQUEST_DELAY_MS, SLOW_REQUEST_MESSAGE } from "../components/SlowRequestNotice";
import { SESSION_EXPIRED_MESSAGE } from "../context/AuthContext";
import { SESSION_KEY } from "../services/session";
import { deferred, jsonResponse, makeToken, stubFetch } from "../test/helpers";
import { renderApp } from "../test/renderApp";
import { expectNoAxeViolations } from "../test/axe";

const usernameInput = () => screen.getByLabelText("Username");
const passwordInput = () => screen.getByLabelText("Password");

describe("LoginPage", () => {
  it("shows field errors for empty fields, focuses the first one and sends nothing", async () => {
    const fetchMock = stubFetch(() => undefined);
    const { user } = renderApp({ route: "/login" });

    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(usernameInput()).toBeInvalid();
    expect(usernameInput()).toHaveAccessibleDescription("Enter your username");
    expect(passwordInput()).toBeInvalid();
    expect(passwordInput()).toHaveAccessibleDescription("Enter your password");
    expect(usernameInput()).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("clears a field's error as soon as the user edits it", async () => {
    stubFetch(() => undefined);
    const { user } = renderApp({ route: "/login" });

    await user.click(screen.getByRole("button", { name: "Log in" }));
    await user.type(usernameInput(), "t");

    expect(usernameInput()).not.toBeInvalid();
    expect(passwordInput()).toBeInvalid();
  });

  it("shows the server's error for a wrong password and stores nothing", async () => {
    stubFetch(({ method, path }) => {
      if (method === "POST" && path === "/api/users/login") {
        return jsonResponse(401, { error: "Invalid username or password" });
      }
      return undefined;
    });
    const { user } = renderApp({ route: "/login" });

    await user.type(usernameInput(), "testuser");
    await user.type(passwordInput(), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    const message = await screen.findByText("Invalid username or password");
    expect(message.closest('[role="alert"]')).not.toBeNull();
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    // A 401 from the login form is a wrong password, not an expired session.
    expect(screen.queryByText(SESSION_EXPIRED_MESSAGE)).not.toBeInTheDocument();
  });

  it("disables the button and shows progress while the request is in flight", async () => {
    const response = deferred();
    stubFetch(() => response.promise);
    const { user } = renderApp({ route: "/login" });

    await user.type(usernameInput(), "testuser");
    await user.type(passwordInput(), "password123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    const button = screen.getByRole("button", { name: "Logging in…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");

    response.resolve(jsonResponse(401, { error: "Invalid username or password" }));
    expect(await screen.findByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("never stores 'undefined' when the server returns no token (the starter's bug)", async () => {
    stubFetch(() => jsonResponse(200, {}));
    const { user } = renderApp({ route: "/login" });

    await user.type(usernameInput(), "testuser");
    await user.type(passwordInput(), "password123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText(/the server did not return a session/)).toBeInTheDocument();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("logs in and stores the token with the trimmed username", async () => {
    const token = makeToken();
    stubFetch(({ method, path, body }) => {
      if (method === "POST" && path === "/api/users/login") {
        expect(body).toEqual({ username: "  testuser ", password: "password123" });
        return jsonResponse(200, { token });
      }
      if (method === "GET" && path === "/api/tasks") return jsonResponse(200, []);
      return undefined;
    });
    const { user } = renderApp({ route: "/login" });

    await user.type(usernameInput(), "  testuser ");
    await user.type(passwordInput(), "password123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(SESSION_KEY))).toEqual({ token, username: "testuser" });
  });
});

describe("LoginPage while the server is slow to answer", () => {
  it("explains a long wait (a sleeping server waking up) and clears it when the answer comes", async () => {
    // shouldAdvanceTime lets real time move the fake clock too, so findBy* can still poll.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const response = deferred();
    stubFetch(() => response.promise);
    const { user } = renderApp({ route: "/login", fakeTimers: true });

    await user.type(usernameInput(), "testuser");
    await user.type(passwordInput(), "password123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.queryByText(SLOW_REQUEST_MESSAGE)).not.toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(SLOW_REQUEST_DELAY_MS));
    expect(screen.getByText(SLOW_REQUEST_MESSAGE)).toHaveAttribute("role", "status");

    response.resolve(jsonResponse(401, { error: "Invalid username or password" }));
    expect(await screen.findByText("Invalid username or password")).toBeInTheDocument();
    expect(screen.queryByText(SLOW_REQUEST_MESSAGE)).not.toBeInTheDocument();
  });
});

describe("LoginPage demo account hint", () => {
  const hint = () => screen.queryByText(/Demo account:/);

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is shown in development", () => {
    stubFetch(() => undefined);
    renderApp({ route: "/login" });
    expect(hint()).toBeInTheDocument();
  });

  it("is hidden in a production build by default", () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_SHOW_DEMO_ACCOUNT", "");
    stubFetch(() => undefined);
    renderApp({ route: "/login" });
    expect(hint()).not.toBeInTheDocument();
  });

  it("is shown in a production build made with VITE_SHOW_DEMO_ACCOUNT=true", () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_SHOW_DEMO_ACCOUNT", "true");
    stubFetch(() => undefined);
    renderApp({ route: "/login" });
    expect(hint()).toHaveTextContent("Demo account: testuser / password123");
  });
});

describe("LoginPage accessibility", () => {
  it("has no axe violations, with and without field errors", async () => {
    stubFetch(() => undefined);
    const { user } = renderApp({ route: "/login" });
    await expectNoAxeViolations();

    await user.click(screen.getByRole("button", { name: "Log in" }));
    await expectNoAxeViolations();
  });
});
