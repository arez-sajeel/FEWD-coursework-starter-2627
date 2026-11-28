// Bug 7: mass assignment on update, and empty strings skipping validation.
import { createTaskAs, registerAndLogin, startServer, validTask } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";

describe("task field validation", () => {
  let server, api, alice, bob;
  before(async () => {
    server = await startServer();
    api = server.api;
    alice = await registerAndLogin(api, "alice");
    bob = await registerAndLogin(api, "bob");
  });
  after(() => server.close());

  it("ignores protected and unknown fields on PUT (mass assignment)", async () => {
    const task = await createTaskAs(api, alice);
    const res = await api("PUT", `/api/tasks/${task._id}`, {
      token: alice.token,
      body: {
        title: "Updated",
        _id: "hijacked-id",
        userId: bob.id,
        createdAt: "1999-01-01",
        isAdmin: true,
        $where: "1",
      },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.title, "Updated");
    assert.equal(res.body._id, task._id);
    assert.equal(res.body.userId, alice.id);
    assert.equal(res.body.createdAt, task.createdAt);
    assert.equal(res.body.isAdmin, undefined);

    const bobView = await api("GET", "/api/tasks", { token: bob.token });
    assert.ok(!bobView.body.some((t) => t._id === task._id));
  });

  it("fills defaults on create", async () => {
    const task = await createTaskAs(api, alice, { module: undefined });
    assert.equal(task.status, "not-started");
    assert.equal(task.priority, "medium");
    assert.equal(task.module, "General");
    assert.deepEqual(task.tags, []);
    assert.equal(task.estimatedHours, 0);
  });

  it("trims text fields", async () => {
    const task = await createTaskAs(api, alice, { title: "  Padded  " });
    assert.equal(task.title, "Padded");
  });

  const invalidCreates = [
    ["missing title", { title: undefined }, "title"],
    ["whitespace-only title", { title: "   " }, "title"],
    ["title over 100 characters", { title: "x".repeat(101) }, "title"],
    ["numeric title", { title: 123 }, "title"],
    ["module over 100 characters", { module: "m".repeat(101) }, "module"],
    ["description over 1000 characters", { description: "d".repeat(1001) }, "description"],
    ["notes over 2000 characters", { notes: "n".repeat(2001) }, "notes"],
    ["empty-string priority", { priority: "" }, "priority"],
    ["unknown priority", { priority: "urgent" }, "priority"],
    ["empty-string status", { status: "" }, "status"],
    ["unknown status", { status: "done" }, "status"],
    ["negative estimatedHours", { estimatedHours: -1 }, "estimatedHours"],
    ["string estimatedHours", { estimatedHours: "5" }, "estimatedHours"],
    ["huge actualHours", { actualHours: 1001 }, "actualHours"],
    ["tags as a string", { tags: "react" }, "tags"],
    ["tags containing a number", { tags: [1] }, "tags"],
    ["an empty tag", { tags: [""] }, "tags"],
    ["a tag over 30 characters", { tags: ["t".repeat(31)] }, "tags"],
    ["more than 10 tags", { tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }, "tags"],
  ];

  for (const [name, overrides, field] of invalidCreates) {
    it(`rejects ${name} with 400 naming ${field}`, async () => {
      const res = await api("POST", "/api/tasks", { token: alice.token, body: validTask(overrides) });
      assert.equal(res.status, 400);
      assert.equal(typeof res.body.details[field], "string");
      assert.ok(res.body.error.length > 0);
    });
  }

  it("rejects a PUT with no recognised fields", async () => {
    const task = await createTaskAs(api, alice);
    for (const body of [{}, { isAdmin: true, userId: bob.id }]) {
      const res = await api("PUT", `/api/tasks/${task._id}`, { token: alice.token, body });
      assert.equal(res.status, 400, JSON.stringify(body));
    }
  });

  it("rejects empty-string priority and status on PUT", async () => {
    const task = await createTaskAs(api, alice);
    const res = await api("PUT", `/api/tasks/${task._id}`, {
      token: alice.token,
      body: { priority: "", status: "" },
    });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.priority);
    assert.ok(res.body.details.status);

    const unchanged = await api("GET", `/api/tasks/${task._id}`, { token: alice.token });
    assert.equal(unchanged.body.priority, "medium");
  });

  it("reports every invalid field at once", async () => {
    const res = await api("POST", "/api/tasks", {
      token: alice.token,
      body: { title: "", deadline: "banana", priority: "x", estimatedHours: -2 },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.details).sort(), ["deadline", "estimatedHours", "priority", "title"]);
  });

  it("rejects an invalid status on PATCH", async () => {
    const task = await createTaskAs(api, alice);
    for (const status of ["", "banana", null, ["completed"]]) {
      const res = await api("PATCH", `/api/tasks/${task._id}/status`, { token: alice.token, body: { status } });
      assert.equal(res.status, 400, `status ${JSON.stringify(status)}`);
    }
  });

  it("accepts a fully valid task", async () => {
    const res = await api("POST", "/api/tasks", {
      token: alice.token,
      body: validTask({
        description: "All fields",
        notes: "Some notes",
        priority: "high",
        status: "underway",
        estimatedHours: 4.5,
        actualHours: 0,
        tags: ["react", "hooks"],
      }),
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.priority, "high");
    assert.equal(res.body.estimatedHours, 4.5);
  });
});
