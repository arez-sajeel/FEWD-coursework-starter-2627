// Bug 6: impossible and past dates were accepted.
import { createTaskAs, daysFromToday, registerAndLogin, startServer, validTask } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { isRealDate } from "../validation/dates.js";
import { taskDB } from "../db/database.js";

describe("isRealDate", () => {
  for (const value of ["2026-02-31", "2026-04-31", "2026-02-29", "2026-13-01", "2026-00-10", "banana", "2026-3-5", "2026/03/05", "", 20260305, null]) {
    it(`rejects ${JSON.stringify(value)}`, () => assert.equal(isRealDate(value), false));
  }
  for (const value of ["2028-02-29", "2026-12-31", "2026-01-01"]) {
    it(`accepts ${value}`, () => assert.equal(isRealDate(value), true));
  }
});

describe("task dates through the API", () => {
  let server, api, user;
  before(async () => {
    server = await startServer();
    api = server.api;
    user = await registerAndLogin(api, "ivy");
  });
  after(() => server.close());

  const create = (overrides) => api("POST", "/api/tasks", { token: user.token, body: validTask(overrides) });

  for (const deadline of ["2026-02-31", "2026-04-31", "banana", "2027-02-29"]) {
    it(`rejects deadline ${deadline} with 400`, async () => {
      const res = await create({ deadline });
      assert.equal(res.status, 400);
      assert.match(res.body.details.deadline, /real date/);
    });
  }

  it("requires a deadline", async () => {
    const res = await api("POST", "/api/tasks", { token: user.token, body: { title: "No deadline" } });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.deadline);
  });

  it("rejects a deadline in the past when creating", async () => {
    const res = await create({ deadline: daysFromToday(-1) });
    assert.equal(res.status, 400);
    assert.match(res.body.details.deadline, /past/);
  });

  it("accepts today as a deadline and stores it as a YYYY-MM-DD string", async () => {
    const res = await create({ deadline: daysFromToday(0) });
    assert.equal(res.status, 201);
    assert.equal(res.body.deadline, daysFromToday(0));
  });

  it("rejects an impossible startDate", async () => {
    const res = await create({ startDate: "2026-04-31" });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.startDate);
  });

  it("rejects a startDate after the deadline when creating", async () => {
    const res = await create({ startDate: daysFromToday(11), deadline: daysFromToday(10) });
    assert.equal(res.status, 400);
    assert.match(res.body.details.startDate, /after the deadline/);
  });

  it("accepts a startDate in the past and on the deadline", async () => {
    const past = await create({ startDate: daysFromToday(-5) });
    const same = await create({ startDate: daysFromToday(10), deadline: daysFromToday(10) });
    assert.equal(past.status, 201);
    assert.equal(same.status, 201);
  });

  it("rejects a PUT that moves only the startDate after the stored deadline", async () => {
    const task = await createTaskAs(api, user, { deadline: daysFromToday(10) });
    const res = await api("PUT", `/api/tasks/${task._id}`, {
      token: user.token,
      body: { startDate: daysFromToday(20) },
    });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.startDate);
  });

  it("rejects a PUT that moves only the deadline before the stored startDate", async () => {
    const task = await createTaskAs(api, user, { startDate: daysFromToday(5), deadline: daysFromToday(10) });
    const res = await api("PUT", `/api/tasks/${task._id}`, {
      token: user.token,
      body: { deadline: daysFromToday(3) },
    });
    assert.equal(res.status, 400);
    assert.ok(res.body.details.startDate);
  });

  it("rejects an impossible date on PUT", async () => {
    const task = await createTaskAs(api, user);
    const res = await api("PUT", `/api/tasks/${task._id}`, { token: user.token, body: { deadline: "2026-02-31" } });
    assert.equal(res.status, 400);
  });

  describe("a task whose deadline has already passed", () => {
    let overdue;
    before(async () => {
      // Inserted directly: the API would refuse a past deadline.
      overdue = await taskDB.insert({
        _id: "overdue-task",
        userId: user.id,
        title: "Overdue",
        deadline: daysFromToday(-3),
        status: "underway",
      });
    });

    it("can still have its other fields edited", async () => {
      const res = await api("PUT", `/api/tasks/${overdue._id}`, {
        token: user.token,
        body: { title: "Overdue (renamed)", deadline: overdue.deadline },
      });
      assert.equal(res.status, 200);
      assert.equal(res.body.title, "Overdue (renamed)");
    });

    it("cannot have its deadline moved to another past date", async () => {
      const res = await api("PUT", `/api/tasks/${overdue._id}`, {
        token: user.token,
        body: { deadline: daysFromToday(-1) },
      });
      assert.equal(res.status, 400);
      assert.match(res.body.details.deadline, /past/);
    });
  });
});
