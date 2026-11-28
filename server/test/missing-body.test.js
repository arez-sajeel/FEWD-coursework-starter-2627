// Express 5 sets req.body to undefined when a request has no body (Express 4 gave {}).
// Every route that reads the body must answer 400, not 500.
import { createTaskAs, registerAndLogin, startServer } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";

describe("requests with no usable body", () => {
  let server, api, user, task;
  before(async () => {
    server = await startServer();
    api = server.api;
    user = await registerAndLogin(api, "julia");
    task = await createTaskAs(api, user);
  });
  after(() => server.close());

  const routes = () => [
    ["POST /api/users/register", "POST", "/api/users/register", false],
    ["POST /api/users/login", "POST", "/api/users/login", false],
    ["POST /api/tasks", "POST", "/api/tasks", true],
    ["PUT /api/tasks/:id", "PUT", `/api/tasks/${task._id}`, true],
    ["PATCH /api/tasks/:id/status", "PATCH", `/api/tasks/${task._id}/status`, true],
  ];

  const variants = [
    ["no body and no Content-Type", {}],
    ["a JSON Content-Type with an empty body", { headers: { "Content-Type": "application/json" } }],
    ["a text/plain body", { rawBody: "hello", headers: { "Content-Type": "text/plain" } }],
  ];

  for (const [variantName, options] of variants) {
    describe(variantName, () => {
      it("returns 400 from every route that reads the body", async () => {
        for (const [name, method, path, needsAuth] of routes()) {
          const res = await api(method, path, { ...options, token: needsAuth ? user.token : undefined });
          assert.equal(res.status, 400, `${name} returned ${res.status}: ${res.text}`);
          assert.equal(typeof res.body.error, "string");
        }
      });
    });
  }

  it("leaves the task unchanged", async () => {
    const res = await api("GET", `/api/tasks/${task._id}`, { token: user.token });
    assert.equal(res.body.title, task.title);
    assert.equal(res.body.status, task.status);
  });
});
