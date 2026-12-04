// Bugs 5, 8, 9: operator injection on login, weak registration, token handling.
import { registerAndLogin, startServer, DEFAULT_PASSWORD } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import config from "../config.js";
import { userDB } from "../db/database.js";

describe("registration (bug 8)", () => {
  let server, api;
  before(async () => {
    server = await startServer();
    api = server.api;
  });
  after(() => server.close());

  const register = (body) => api("POST", "/api/users/register", { body });

  it("returns 201 with only id and username, never the password hash", async () => {
    const res = await register({ username: "carol", password: DEFAULT_PASSWORD });
    assert.equal(res.status, 201);
    assert.deepEqual(Object.keys(res.body).sort(), ["id", "username"]);
    assert.equal(res.body.username, "carol");
    assert.doesNotMatch(res.text, /\$2[aby]\$/);
  });

  it("returns 409 for a duplicate username, including after trimming", async () => {
    await register({ username: "dave", password: DEFAULT_PASSWORD });
    const same = await register({ username: "dave", password: DEFAULT_PASSWORD });
    const padded = await register({ username: "  dave  ", password: DEFAULT_PASSWORD });
    assert.equal(same.status, 409);
    assert.equal(padded.status, 409);
  });

  it("treats usernames as case-sensitive", async () => {
    await register({ username: "Erin", password: DEFAULT_PASSWORD });
    const res = await register({ username: "erin", password: DEFAULT_PASSWORD });
    assert.equal(res.status, 201);
  });

  const invalid = [
    ["empty username", { username: "", password: DEFAULT_PASSWORD }, "username"],
    ["whitespace username", { username: "   ", password: DEFAULT_PASSWORD }, "username"],
    ["2-character username", { username: "ab", password: DEFAULT_PASSWORD }, "username"],
    ["31-character username", { username: "a".repeat(31), password: DEFAULT_PASSWORD }, "username"],
    ["empty password", { username: "frank", password: "" }, "password"],
    ["7-character password", { username: "frank", password: "1234567" }, "password"],
    ["73-byte password", { username: "frank", password: "a".repeat(73) }, "password"],
    ["password over 72 bytes in multi-byte characters", { username: "frank", password: "é".repeat(37) }, "password"],
    ["username as an object", { username: { $gt: "" }, password: DEFAULT_PASSWORD }, "username"],
    ["password as a number", { username: "frank", password: 12345678 }, "password"],
    ["missing username", { password: DEFAULT_PASSWORD }, "username"],
  ];

  for (const [name, body, field] of invalid) {
    it(`rejects ${name} with 400`, async () => {
      const res = await register(body);
      assert.equal(res.status, 400);
      assert.ok(res.body.details[field], `expected an error for ${field}`);
    });
  }

  it("accepts a 72-byte password", async () => {
    const res = await register({ username: "grace", password: "a".repeat(72) });
    assert.equal(res.status, 201);
  });
});

describe("login and operator injection (bug 5)", () => {
  let server, api;
  before(async () => {
    server = await startServer();
    api = server.api;
    await registerAndLogin(api, "testuser");
  });
  after(() => server.close());

  const login = (body) => api("POST", "/api/users/login", { body });

  it("logs in with correct credentials", async () => {
    const res = await login({ username: "testuser", password: DEFAULT_PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.token, "string");
  });

  it('rejects {"$gt":"t","$lt":"u"} as a username even with the right password', async () => {
    const res = await login({ username: { $gt: "t", $lt: "u" }, password: DEFAULT_PASSWORD });
    assert.equal(res.status, 400);
    assert.equal(res.body.token, undefined);
  });

  for (const username of [{ $regex: "x" }, { $ne: null }, ["testuser"]]) {
    it(`rejects username ${JSON.stringify(username)} with 400`, async () => {
      const res = await login({ username, password: DEFAULT_PASSWORD });
      assert.equal(res.status, 400);
    });
  }

  it("rejects a non-string password with 400", async () => {
    const res = await login({ username: "testuser", password: { $ne: "" } });
    assert.equal(res.status, 400);
  });

  it("gives the same 401 for a wrong password and an unknown user", async () => {
    const wrong = await login({ username: "testuser", password: "wrong-password" });
    const unknown = await login({ username: "nobody", password: "wrong-password" });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(wrong.body, unknown.body);
  });
});

describe("token handling (bug 9)", () => {
  let server, api, user;
  before(async () => {
    server = await startServer();
    api = server.api;
    user = await registerAndLogin(api, "henry");
  });
  after(() => server.close());

  const withHeader = (authorization) =>
    api("GET", "/api/tasks", { headers: { Authorization: authorization } });

  it("accepts Authorization: Bearer <token>", async () => {
    const res = await withHeader(`Bearer ${user.token}`);
    assert.equal(res.status, 200);
  });

  it("signs tokens with the secret from config, not a hard-coded one", () => {
    assert.doesNotThrow(() => jwt.verify(user.token, config.jwtSecret));
    assert.throws(() => jwt.verify(user.token, "supersecretkey"));
  });

  it("returns 401 with no Authorization header", async () => {
    const res = await api("GET", "/api/tasks");
    assert.equal(res.status, 401);
  });

  const now = Math.floor(Date.now() / 1000);
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

  // Each entry builds the full Authorization header value (built lazily, after login).
  const badHeaders = [
    ["a raw token without Bearer", () => user.token],
    ["the wrong scheme", () => `Basic ${user.token}`],
    ["Bearer with no token", () => "Bearer "],
    ["a garbage token", () => "Bearer not.a.token"],
    ["a token signed with another secret", () => `Bearer ${jwt.sign({ userId: user.id }, "supersecretkey")}`],
    ["an expired token", () => `Bearer ${jwt.sign({ userId: user.id, exp: now - 60 }, config.jwtSecret)}`],
    ["a token without userId", () => `Bearer ${jwt.sign({ sub: user.id }, config.jwtSecret)}`],
    ["a token with a numeric userId", () => `Bearer ${jwt.sign({ userId: 42 }, config.jwtSecret)}`],
    ['an unsigned "alg: none" token', () => `Bearer ${b64({ alg: "none", typ: "JWT" })}.${b64({ userId: user.id })}.`],
  ];

  for (const [name, buildHeader] of badHeaders) {
    it(`returns 401 for ${name}`, async () => {
      const res = await withHeader(buildHeader());
      assert.equal(res.status, 401);
    });
  }
});

describe("login rate limiting", () => {
  let server, api;
  before(async () => {
    server = await startServer({ loginRateLimit: { enabled: true, windowMs: 60_000, limit: 3 } });
    api = server.api;
  });
  after(() => server.close());

  it("returns 429 after too many attempts", async () => {
    const attempt = () => api("POST", "/api/users/login", { body: { username: "x", password: "wrong-pass" } });
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await attempt()).status);
    assert.deepEqual(statuses, [401, 401, 401, 429]);
  });
});

// On a host the API sits behind a proxy that adds the client's address to X-Forwarded-For.
// With trust proxy 1, req.ip is the last address in that header: the one the proxy added.
describe("login rate limiting behind one proxy", () => {
  let server, api;
  before(async () => {
    server = await startServer({ loginRateLimit: { enabled: true, windowMs: 60_000, limit: 2 }, trustProxy: 1 });
    api = server.api;
  });
  after(() => server.close());

  const attempt = (forwardedFor) =>
    api("POST", "/api/users/login", {
      body: { username: "x", password: "wrong-pass" },
      headers: { "X-Forwarded-For": forwardedFor },
    });

  it("limits each client separately, not everyone behind the proxy together", async () => {
    const first = [];
    for (let i = 0; i < 3; i++) first.push((await attempt("203.0.113.1")).status);
    assert.deepEqual(first, [401, 401, 429]);
    assert.equal((await attempt("203.0.113.2")).status, 401);
  });

  it("ignores addresses a client adds to the header itself", async () => {
    for (let i = 0; i < 2; i++) await attempt("203.0.113.3");
    const spoofed = await attempt("198.51.100.7, 203.0.113.3");
    assert.equal(spoofed.status, 429);
  });
});

// A database wipe (the free host's disk does not survive a restart) leaves tokens that are
// correctly signed but belong to an account that no longer exists.
describe("a token for an account that no longer exists", () => {
  let server, api;
  before(async () => {
    server = await startServer();
    api = server.api;
  });
  after(() => server.close());

  it("returns 401 once the account is gone", async () => {
    const user = await registerAndLogin(api, "wiped-user");
    assert.equal((await api("GET", "/api/tasks", { token: user.token })).status, 200);

    await userDB.remove({ _id: user.id }, {});
    const res = await api("GET", "/api/tasks", { token: user.token });
    assert.equal(res.status, 401);
    assert.equal(res.body.error, "Invalid or expired token");
  });
});
