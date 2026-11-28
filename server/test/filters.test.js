// Bug 10: GET /api/tasks ignored filters, and DB paths depended on the working directory.
import { createTaskAs, registerAndLogin, startServer } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";

describe("GET /api/tasks filters", () => {
  let server, api, alice, bob;
  before(async () => {
    server = await startServer();
    api = server.api;
    alice = await registerAndLogin(api, "alice");
    bob = await registerAndLogin(api, "bob");

    await createTaskAs(api, alice, { title: "A1", module: "Maths", priority: "high", status: "completed" });
    await createTaskAs(api, alice, { title: "A2", module: "Maths", priority: "low", status: "underway" });
    await createTaskAs(api, alice, { title: "A3", module: "History", priority: "high", status: "not-started" });
    await createTaskAs(api, bob, { title: "B1", module: "Maths", priority: "high", status: "completed" });
  });
  after(() => server.close());

  const titles = async (query) => {
    const res = await api("GET", `/api/tasks${query}`, { token: alice.token });
    assert.equal(res.status, 200, res.text);
    return res.body.map((t) => t.title).sort();
  };

  it("returns all of the caller's tasks with no filter", async () => {
    assert.deepEqual(await titles(""), ["A1", "A2", "A3"]);
  });

  it("filters by status, priority and module, scoped to the caller", async () => {
    assert.deepEqual(await titles("?status=completed"), ["A1"]);
    assert.deepEqual(await titles("?priority=high"), ["A1", "A3"]);
    assert.deepEqual(await titles("?module=Maths"), ["A1", "A2"]);
    assert.deepEqual(await titles("?module=Maths&priority=high"), ["A1"]);
  });

  it("treats an empty filter value as no filter", async () => {
    assert.deepEqual(await titles("?status="), ["A1", "A2", "A3"]);
  });

  it("cannot be used to read another user's tasks", async () => {
    assert.deepEqual(await titles(`?userId=${bob.id}`), ["A1", "A2", "A3"]);
  });

  it("does not turn bracket syntax into database operators", async () => {
    // With the "simple" query parser, status[$ne] is just an unknown key and is ignored.
    assert.deepEqual(await titles("?status[$ne]=completed"), ["A1", "A2", "A3"]);
    assert.deepEqual(await titles("?status[$in]=completed"), ["A1", "A2", "A3"]);
  });

  for (const [name, query] of [
    ["an unknown status", "?status=bogus"],
    ["an unknown priority", "?priority=urgent"],
    ["a repeated parameter", "?status=completed&status=underway"],
    ["an over-long module", `?module=${"m".repeat(101)}`],
  ]) {
    it(`rejects ${name} with 400`, async () => {
      const res = await api("GET", `/api/tasks${query}`, { token: alice.token });
      assert.equal(res.status, 400);
      assert.ok(res.body.details);
    });
  }
});

describe("database file location", () => {
  it("does not depend on the working directory", () => {
    // Runs from the repository root, one level above server/. In test mode the stores
    // are in-memory, so this only proves the modules load and resolve from any folder.
    const serverDir = path.resolve(import.meta.dirname, "..");
    const result = spawnSync(
      process.execPath,
      ["--input-type=module", "-e", `const m = await import(${JSON.stringify(new URL("../db/database.js", import.meta.url).href)}); console.log(m.dataFilePath("tasks.db"));`],
      { cwd: path.dirname(serverDir), env: { ...process.env, NODE_ENV: "test" }, encoding: "utf8" }
    );
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), path.join(serverDir, "db", "tasks.db"));
  });
});
