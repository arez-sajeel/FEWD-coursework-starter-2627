import { describe, expect, it } from "vitest";
import { decodeTokenPayload, getTokenExpiry, isTokenExpired, msUntilExpiry } from "./token";
import { base64UrlJson, makeToken } from "../test/helpers";

const tokenWithPayload = (payload) => `${base64UrlJson({ alg: "HS256" })}.${base64UrlJson(payload)}.sig`;

describe("decodeTokenPayload", () => {
  it("returns the payload of a well-formed token", () => {
    const token = tokenWithPayload({ userId: "abc", exp: 1700000000 });
    expect(decodeTokenPayload(token)).toEqual({ userId: "abc", exp: 1700000000 });
  });

  it("decodes base64url characters (- and _) and UTF-8 text", () => {
    // "?>?" and "ÿ" produce + and / in standard base64, which base64url writes as - and _.
    const payload = { note: "?>?ÿ Zoë 試験" };
    const encoded = base64UrlJson(payload);
    expect(encoded).toMatch(/[-_]/);
    expect(decodeTokenPayload(`x.${encoded}.y`)).toEqual(payload);
  });

  it.each([1, 2, 3, 4, 5])("handles payloads whose length needs any amount of padding (%i)", (size) => {
    const payload = { v: "a".repeat(size) };
    expect(decodeTokenPayload(tokenWithPayload(payload))).toEqual(payload);
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["a number", 42],
    ["the string 'undefined'", "undefined"],
    ["an empty string", ""],
    ["two parts", "abc.def"],
    ["four parts", "a.b.c.d"],
    ["an empty payload", "abc..sig"],
    ["invalid base64", "abc.%%%.sig"],
    ["a payload that is not JSON", `abc.${btoa("not json")}.sig`],
  ])("returns null for %s", (_label, token) => {
    expect(decodeTokenPayload(token)).toBeNull();
  });

  it.each([
    ["an array", [1, 2]],
    ["null", null],
    ["a number", 7],
  ])("returns null when the payload is %s rather than an object", (_label, payload) => {
    expect(decodeTokenPayload(`abc.${base64UrlJson(payload)}.sig`)).toBeNull();
  });
});

describe("getTokenExpiry", () => {
  it("converts exp from seconds to milliseconds", () => {
    expect(getTokenExpiry(tokenWithPayload({ exp: 1700000000 }))).toBe(1700000000000);
  });

  it.each([
    ["no exp", {}],
    ["a string exp", { exp: "1700000000" }],
    ["a null exp", { exp: null }],
  ])("returns null for %s", (_label, payload) => {
    expect(getTokenExpiry(tokenWithPayload(payload))).toBeNull();
  });

  it("returns null for a malformed token", () => {
    expect(getTokenExpiry("garbage")).toBeNull();
  });
});

describe("isTokenExpired", () => {
  const now = Date.UTC(2026, 10, 28, 12, 0, 0);

  it("is false before the expiry time", () => {
    expect(isTokenExpired(makeToken({ now, expiresInSeconds: 60 }), now)).toBe(false);
  });

  it("is true exactly at the expiry time", () => {
    expect(isTokenExpired(makeToken({ now, expiresInSeconds: 0 }), now)).toBe(true);
  });

  it("is true after the expiry time", () => {
    expect(isTokenExpired(makeToken({ now, expiresInSeconds: -1 }), now)).toBe(true);
  });

  it("treats a token without a readable exp as expired", () => {
    expect(isTokenExpired(tokenWithPayload({ userId: "abc" }), now)).toBe(true);
    expect(isTokenExpired("undefined", now)).toBe(true);
  });
});

describe("msUntilExpiry", () => {
  const now = Date.UTC(2026, 10, 28, 12, 0, 0);

  it("returns the remaining time in milliseconds", () => {
    expect(msUntilExpiry(makeToken({ now, expiresInSeconds: 90 }), now)).toBe(90000);
  });

  it("returns 0 once expired, never a negative number", () => {
    expect(msUntilExpiry(makeToken({ now, expiresInSeconds: -30 }), now)).toBe(0);
  });

  it("returns 0 for a token without a readable exp", () => {
    expect(msUntilExpiry("not-a-token", now)).toBe(0);
  });
});
