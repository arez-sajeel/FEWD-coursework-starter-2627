import { describe, expect, it } from "vitest";
import { SESSION_KEY, clearSession, loadSession, saveSession } from "./session";
import { makeToken } from "../test/helpers";

describe("session storage", () => {
  it("saves and loads a session", () => {
    const session = { token: makeToken(), username: "testuser" };
    saveSession(session);
    expect(loadSession()).toEqual({ session, expired: false });
  });

  it("returns no session when nothing is stored", () => {
    expect(loadSession()).toEqual({ session: null, expired: false });
  });

  it("removes the starter's legacy token key, including the string 'undefined'", () => {
    localStorage.setItem("token", "undefined");
    expect(loadSession()).toEqual({ session: null, expired: false });
    expect(localStorage.getItem("token")).toBeNull();
  });

  it.each([
    ["invalid JSON", "{not json"],
    ["a missing token", JSON.stringify({ username: "testuser" })],
    ["an empty token", JSON.stringify({ token: "", username: "testuser" })],
    ["a non-string token", JSON.stringify({ token: 123, username: "testuser" })],
  ])("discards %s", (_label, raw) => {
    localStorage.setItem(SESSION_KEY, raw);
    expect(loadSession().session).toBeNull();
  });

  it("reports an expired token and clears it", () => {
    saveSession({ token: makeToken({ expiresInSeconds: -5 }), username: "testuser" });
    expect(loadSession()).toEqual({ session: null, expired: true });
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it("clears the session", () => {
    saveSession({ token: makeToken(), username: "testuser" });
    clearSession();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
