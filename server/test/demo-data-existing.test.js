// If any user already exists, startup must not add the demo account or touch tasks,
// and the manual reset (npm run seed) must only replace the demo user's tasks.
import { startServer, registerAndLogin, createTaskAs } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { ensureDemoData, resetDemoData, DEMO_USERNAME, DEMO_PASSWORD, DEMO_TASK_COUNT } from "../db/demoData.js";
import { userDB, taskDB } from "../db/database.js";

describe("demo data when users already exist", () => {
  let server, api, kate, kateTask;
  before(async () => {
    server = await startServer();
    api = server.api;
    kate = await registerAndLogin(api, "kate");
    kateTask = await createTaskAs(api, kate, { title: "Kate's own task" });
  });
  after(() => server.close());

  const loginDemo = () =>
    api("POST", "/api/users/login", { body: { username: DEMO_USERNAME, password: DEMO_PASSWORD } });

  it("startup does not create the demo user or any tasks", async () => {
    assert.equal(await ensureDemoData(), false);
    assert.equal(await userDB.count({}), 1);
    assert.equal(await taskDB.count({}), 1);
    assert.equal((await loginDemo()).status, 401);
  });

  describe("npm run seed (resetDemoData)", () => {
    let demoToken;

    it("creates the demo user and tasks and leaves another user's tasks alone", async () => {
      await resetDemoData();

      const login = await loginDemo();
      assert.equal(login.status, 200);
      demoToken = login.body.token;

      const demoTasks = await api("GET", "/api/tasks", { token: demoToken });
      assert.equal(demoTasks.body.length, DEMO_TASK_COUNT);

      const kateTasks = await api("GET", "/api/tasks", { token: kate.token });
      assert.deepEqual(kateTasks.body, [kateTask]);
    });

    it("replaces only the demo user's tasks when run again", async () => {
      // Give the demo user an extra task that a reset should remove.
      await createTaskAs(api, { token: demoToken }, { title: "Demo user's extra task" });
      assert.equal((await api("GET", "/api/tasks", { token: demoToken })).body.length, DEMO_TASK_COUNT + 1);

      await resetDemoData();

      const demoTasks = await api("GET", "/api/tasks", { token: demoToken });
      assert.equal(demoTasks.body.length, DEMO_TASK_COUNT);
      assert.ok(!demoTasks.body.some((t) => t.title === "Demo user's extra task"));

      const kateTasks = await api("GET", "/api/tasks", { token: kate.token });
      assert.deepEqual(kateTasks.body, [kateTask]);

      assert.equal(await userDB.count({}), 2);
      // The demo user's tasks plus Kate's one.
      assert.equal(await taskDB.count({}), DEMO_TASK_COUNT + 1);
    });
  });
});
