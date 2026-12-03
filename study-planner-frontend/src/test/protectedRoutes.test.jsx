import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { jsonResponse, makeToken, stubFetch } from "./helpers";
import { readStoredSession, renderApp, validSession } from "./renderApp";
import { expectNoAxeViolations } from "./axe";

// A small fake API: a working login and an empty task list.
const fakeApi = () =>
  stubFetch(({ method, path }) => {
    if (method === "POST" && path === "/api/users/login") return jsonResponse(200, { token: makeToken() });
    if (method === "GET" && path === "/api/tasks") return jsonResponse(200, []);
    return undefined;
  });

describe("protected routes", () => {
  it("sends a logged-out visitor to login, then back to the page they wanted", async () => {
    fakeApi();
    const { user } = renderApp({ route: "/calendar" });

    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Calendar" })).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Username"), "testuser");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "Calendar" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Calendar" })).toHaveAttribute("aria-current", "page");
    expect(readStoredSession().username).toBe("testuser");
  });

  it("keeps the wanted page when the visitor goes via the register page", async () => {
    stubFetch(({ method, path }) => {
      if (method === "POST" && path === "/api/users/register") {
        return jsonResponse(201, { id: "u2", username: "newstudent" });
      }
      if (method === "POST" && path === "/api/users/login") return jsonResponse(200, { token: makeToken() });
      if (method === "GET" && path === "/api/tasks") return jsonResponse(200, []);
      return undefined;
    });
    const { user } = renderApp({ route: "/board" });

    await user.click(await screen.findByRole("link", { name: "Create an account" }));
    await user.type(screen.getByLabelText("Username"), "newstudent");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.type(screen.getByLabelText("Confirm password"), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Board" })).toBeInTheDocument();
  });

  it("says the account exists if registering works but the automatic login fails", async () => {
    stubFetch(({ method, path }) => {
      if (method === "POST" && path === "/api/users/register") {
        return jsonResponse(201, { id: "u3", username: "newstudent" });
      }
      if (method === "POST" && path === "/api/users/login") {
        return jsonResponse(429, { error: "Too many login attempts, please try again later" });
      }
      return undefined;
    });
    const { user } = renderApp({ route: "/register" });

    await user.type(screen.getByLabelText("Username"), "newstudent");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.type(screen.getByLabelText("Confirm password"), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(/Your account was created, but you could not be logged in/)).toBeInTheDocument();
    expect(screen.getByLabelText("Username")).not.toBeInvalid();
  });

  it("sends a logged-in user away from the login page to the dashboard", async () => {
    fakeApi();
    renderApp({ route: "/login", session: validSession() });

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Welcome back" })).not.toBeInTheDocument();
  });

  it("shows the 404 page for an unknown URL", async () => {
    fakeApi();
    renderApp({ route: "/no-such-page", session: validSession() });

    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to your dashboard" })).toHaveAttribute("href", "/dashboard");
  });

  it("shows the signed-in username in the app shell", async () => {
    fakeApi();
    renderApp({ route: "/dashboard", session: validSession({ username: "ada" }) });

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByText("Signed in as").nextSibling).toHaveTextContent("ada");
  });
});

describe("NotFoundPage accessibility", () => {
  it("has no axe violations", async () => {
    fakeApi();
    renderApp({ route: "/no-such-page" });
    await screen.findByRole("heading", { name: "Page not found" });
    await expectNoAxeViolations();
  });
});
