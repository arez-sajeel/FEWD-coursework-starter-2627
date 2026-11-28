// A fresh clone has no .db files (they are git-ignored), so the server creates the demo
// account on an empty database. Each test file runs in its own process with its own
// in-memory database, so this file starts empty.
import { startServer, daysFromToday } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { ensureDemoData, DEMO_USERNAME, DEMO_PASSWORD } from "../db/demoData.js";
import { userDB, taskDB } from "../db/database.js";

describe("demo data on an empty database", () => {
  let server, api;
  before(async () => {
    server = await startServer();
    api = server.api;
  });
  after(() => server.close());

  it("creates the demo user and three tasks", async () => {
    assert.equal(await userDB.count({}), 0);
    assert.equal(await ensureDemoData(), true);

    const login = await api("POST", "/api/users/login", {
      body: { username: DEMO_USERNAME, password: DEMO_PASSWORD },
    });
    assert.equal(login.status, 200);

    const tasks = await api("GET", "/api/tasks", { token: login.body.token });
    assert.equal(tasks.status, 200);
    assert.equal(tasks.body.length, 3);
    assert.ok(tasks.body.every((t) => t.deadline >= daysFromToday(0)), "demo deadlines are not in the past");
  });

  it("does nothing the second time", async () => {
    assert.equal(await ensureDemoData(), false);
    assert.equal(await userDB.count({}), 1);
    assert.equal(await taskDB.count({}), 3);
  });
});
