// Bug 4: malformed requests used to crash the whole Node process with an unhandled
// promise rejection. This runs the real server.js as a separate process, so a crash
// shows up as the child exiting rather than as a failed request.
import "./setup-env.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { makeClient } from "./helpers.js";

const serverDir = path.resolve(import.meta.dirname, "..");

const startChildServer = () =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["server.js"], {
      cwd: serverDir,
      env: { ...process.env, NODE_ENV: "test", PORT: "0" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    const onData = (chunk) => {
      output += chunk;
      const match = /http:\/\/localhost:(\d+)/.exec(output);
      if (match) {
        child.stdout.off("data", onData);
        resolve({ child, baseUrl: `http://127.0.0.1:${match[1]}` });
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", (chunk) => (output += chunk));
    child.once("exit", (code) => reject(new Error(`server exited early (${code}): ${output}`)));
  });

describe("malformed requests do not crash the server", () => {
  let child, api, token, taskId;

  before(async () => {
    const started = await startChildServer();
    child = started.child;
    api = makeClient(started.baseUrl);

    await api("POST", "/api/users/register", { body: { username: "crashuser", password: "correct-horse-1" } });
    const login = await api("POST", "/api/users/login", { body: { username: "crashuser", password: "correct-horse-1" } });
    token = login.body.token;
    const task = await api("POST", "/api/tasks", { token, body: { title: "t", deadline: "2099-01-01" } });
    taskId = task.body._id;
  });

  after(() => child?.kill());

  const assertStillUp = async () => {
    assert.equal(child.exitCode, null, "server process exited");
    const res = await api("GET", "/");
    assert.equal(res.status, 200);
  };

  // No stack traces, file paths or library error text may reach the client.
  const assertNoInternals = (res) => {
    assert.doesNotMatch(res.text, /\bat .+:\d+:\d+|node_modules|stack|TypeError|ReferenceError/i);
  };

  const cases = [
    {
      name: "PATCH status with an invalid status value",
      send: () => api("PATCH", `/api/tasks/${taskId}/status`, { token, body: { status: "banana" } }),
      expected: 400,
    },
    {
      name: "PATCH status without a token",
      send: () => api("PATCH", `/api/tasks/${taskId}/status`, { body: { status: "banana" } }),
      expected: 401,
    },
    {
      name: "login with no password",
      send: () => api("POST", "/api/users/login", { body: { username: "crashuser" } }),
      expected: 400,
    },
    {
      name: 'login with {"username":{"$regex":"x"}}',
      send: () => api("POST", "/api/users/login", { body: { username: { $regex: "x" }, password: "x" } }),
      expected: 400,
    },
    {
      name: "register with no password",
      send: () => api("POST", "/api/users/register", { body: { username: "nopass" } }),
      expected: 400,
    },
    {
      name: "malformed JSON",
      send: () =>
        api("POST", "/api/users/login", { rawBody: '{"username": ', headers: { "Content-Type": "application/json" } }),
      expected: 400,
    },
    {
      name: "a JSON array as the body",
      send: () => api("POST", "/api/tasks", { token, body: [1, 2, 3] }),
      expected: 400,
    },
    {
      name: "a bare null body",
      send: () => api("POST", "/api/users/login", { rawBody: "null", headers: { "Content-Type": "application/json" } }),
      expected: 400,
    },
    {
      name: "a body over the size limit",
      send: () => api("POST", "/api/tasks", { token, body: { title: "x".repeat(200_000) } }),
      expected: 413,
    },
  ];

  for (const { name, send, expected } of cases) {
    it(`${name} returns ${expected} and the server keeps running`, async () => {
      const res = await send();
      assert.equal(res.status, expected);
      assert.equal(typeof res.body?.error, "string");
      assertNoInternals(res);
      await assertStillUp();
    });
  }
});
