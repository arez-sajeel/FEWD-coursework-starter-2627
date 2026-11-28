import { vi } from "vitest";

// base64url-encodes a JSON value (UTF-8 safe), as a JWT does.
export const base64UrlJson = (value) => {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

// An unsigned test JWT. The client never verifies signatures (the server does), so only
// the payload matters here. `expiresInSeconds` may be negative for an expired token.
export const makeToken = ({ expiresInSeconds = 3600, now = Date.now(), payload = {} } = {}) => {
  const issuedAt = Math.floor(now / 1000);
  return [
    base64UrlJson({ alg: "HS256", typ: "JWT" }),
    base64UrlJson({ userId: "user-1", iat: issuedAt, exp: issuedAt + expiresInSeconds, ...payload }),
    "test-signature",
  ].join(".");
};

export const jsonResponse = (status, body) =>
  new Response(status === 204 || body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

// A promise the test resolves later, to hold an API call "in flight" while asserting
// on the optimistic state.
export const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

// Replaces global fetch. `handler({ method, path, body, headers })` returns a Response
// (or a promise of one); anything it does not handle becomes a 599 naming the request,
// so an unexpected call shows up clearly in a failing test.
export const stubFetch = (handler) => {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const method = options.method ?? "GET";
    const { pathname, search } = new URL(url, "http://localhost");
    const body = typeof options.body === "string" ? JSON.parse(options.body) : undefined;
    const response = await handler({ method, path: pathname, search, body, headers: options.headers ?? {} });
    return response ?? jsonResponse(599, { error: `Unexpected request: ${method} ${pathname}` });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};
