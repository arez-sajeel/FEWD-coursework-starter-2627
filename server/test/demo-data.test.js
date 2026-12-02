// A fresh clone has no .db files (they are git-ignored), so the server creates the demo
// account on an empty database. Each test file runs in its own process with its own
// in-memory database, so this file starts empty.
import { startServer, daysFromToday } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { ensureDemoData, DEMO_USERNAME, DEMO_PASSWORD, DEMO_TASK_COUNT } from "../db/demoData.js";
import { userDB, taskDB } from "../db/database.js";

describe("demo data on an empty database", () => {
  let server, api;
  before(async () => {
    server = await startServer();
    api = server.api;
  });
  after(() => server.close());

  let tasks;

  it("creates the demo user and the demo tasks", async () => {
    assert.equal(await userDB.count({}), 0);
    assert.equal(await ensureDemoData(), true);

    const login = await api("POST", "/api/users/login", {
      body: { username: DEMO_USERNAME, password: DEMO_PASSWORD },
    });
    assert.equal(login.status, 200);

    const response = await api("GET", "/api/tasks", { token: login.body.token });
    assert.equal(response.status, 200);
    tasks = response.body;
    assert.equal(tasks.length, DEMO_TASK_COUNT);
    assert.ok(DEMO_TASK_COUNT >= 10);
  });

  // The demo should show every part of the app: overdue and due-today work, a mix of
  // statuses, several modules and logged hours.
  it("has a realistic mix of tasks, with dates relative to today", () => {
    const today = daysFromToday(0);
    const unfinished = tasks.filter((t) => t.status !== "completed");
    assert.ok(unfinished.some((t) => t.deadline < today), "some unfinished tasks are overdue");
    assert.ok(unfinished.some((t) => t.deadline === today), "a task is due today");
    assert.ok(tasks.some((t) => t.deadline > daysFromToday(7)), "some tasks are more than a week away");
    assert.deepEqual(new Set(tasks.map((t) => t.status)), new Set(["not-started", "underway", "completed"]));
    assert.ok(new Set(tasks.map((t) => t.module)).size >= 3, "at least three modules");

    const measured = tasks.filter((t) => t.status === "completed" && t.estimatedHours > 0 && t.actualHours > 0);
    assert.ok(measured.length >= 3, "enough completed tasks with hours for the estimate check");
    assert.ok(tasks.some((t) => t.startDate), "some tasks have a start date");
    assert.ok(tasks.every((t) => !t.startDate || t.startDate <= t.deadline), "no start date is after its deadline");
  });

  it("does nothing the second time", async () => {
    assert.equal(await ensureDemoData(), false);
    assert.equal(await userDB.count({}), 1);
    assert.equal(await taskDB.count({}), DEMO_TASK_COUNT);
  });
});
