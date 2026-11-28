// Bugs 1-3: tasks saved without an owner, no ownership checks, unauthenticated status route.
import { createTaskAs, registerAndLogin, startServer } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";

describe("task ownership", () => {
  let server, api, alice, bob;

  before(async () => {
    server = await startServer();
    api = server.api;
    alice = await registerAndLogin(api, "alice");
    bob = await registerAndLogin(api, "bob");
  });
  after(() => server.close());

  it("saves a new task with the logged-in user as owner (bug 1)", async () => {
    const task = await createTaskAs(api, alice);
    assert.equal(task.userId, alice.id);
  });

  it("ignores a userId sent in the body when creating", async () => {
    const task = await createTaskAs(api, alice, { userId: bob.id });
    assert.equal(task.userId, alice.id);
  });

  it("only lists the caller's own tasks", async () => {
    const task = await createTaskAs(api, alice, { title: "Alice private" });
    const res = await api("GET", "/api/tasks", { token: bob.token });
    assert.equal(res.status, 200);
    assert.ok(!res.body.some((t) => t._id === task._id));
    assert.ok(res.body.every((t) => t.userId === bob.id));
  });

  it("returns 404 when another user reads, edits, deletes or changes status (bug 2)", async () => {
    const task = await createTaskAs(api, alice, { title: "Alice original" });
    const path = `/api/tasks/${task._id}`;

    const get = await api("GET", path, { token: bob.token });
    const put = await api("PUT", path, { token: bob.token, body: { title: "Hacked by Bob" } });
    const patch = await api("PATCH", `${path}/status`, { token: bob.token, body: { status: "completed" } });
    const del = await api("DELETE", path, { token: bob.token });

    assert.deepEqual([get.status, put.status, patch.status, del.status], [404, 404, 404, 404]);

    const after = await api("GET", path, { token: alice.token });
    assert.equal(after.status, 200);
    assert.equal(after.body.title, "Alice original");
    assert.equal(after.body.status, "not-started");
  });

  it("gives the same 404 for a task that does not exist", async () => {
    const path = "/api/tasks/does-not-exist";
    const put = await api("PUT", path, { token: alice.token, body: { title: "x" } });
    const patch = await api("PATCH", `${path}/status`, { token: alice.token, body: { status: "completed" } });
    const del = await api("DELETE", path, { token: alice.token });
    assert.deepEqual([put.status, patch.status, del.status], [404, 404, 404]);
    assert.equal(put.body.error, "Task not found");
  });

  it("requires a token on every task route, including PATCH status (bug 3)", async () => {
    const task = await createTaskAs(api, alice);
    const path = `/api/tasks/${task._id}`;
    const results = await Promise.all([
      api("GET", "/api/tasks"),
      api("POST", "/api/tasks", { body: { title: "x", deadline: "2099-01-01" } }),
      api("GET", path),
      api("PUT", path, { body: { title: "x" } }),
      api("PATCH", `${path}/status`, { body: { status: "completed" } }),
      api("DELETE", path),
    ]);
    assert.deepEqual(results.map((r) => r.status), [401, 401, 401, 401, 401, 401]);

    const unchanged = await api("GET", path, { token: alice.token });
    assert.equal(unchanged.body.status, "not-started");
  });

  it("lets the owner edit, change status and delete", async () => {
    const task = await createTaskAs(api, alice);
    const path = `/api/tasks/${task._id}`;

    const put = await api("PUT", path, { token: alice.token, body: { title: "Renamed" } });
    assert.equal(put.status, 200);
    assert.equal(put.body.title, "Renamed");

    const patch = await api("PATCH", `${path}/status`, { token: alice.token, body: { status: "underway" } });
    assert.equal(patch.status, 200);
    assert.equal(patch.body.status, "underway");

    const del = await api("DELETE", path, { token: alice.token });
    assert.equal(del.status, 204);

    const gone = await api("GET", path, { token: alice.token });
    assert.equal(gone.status, 404);
  });
});
