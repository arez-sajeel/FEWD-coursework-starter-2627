// The task list is polled by the client, so an unchanged list must be cheap to fetch again.
import { createTaskAs, registerAndLogin, startServer } from "./helpers.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";

// What a browser sends when its cache revalidates a stored response. Cache-Control is set
// explicitly because Node's fetch (following the Fetch standard) otherwise adds "no-cache" to any
// request with a hand-written If-None-Match, which tells the server to ignore the ETag.
const revalidate = (etag) => ({ "If-None-Match": etag, "Cache-Control": "max-age=0" });

describe("task list caching", () => {
  let server, api, carol, dave;

  before(async () => {
    server = await startServer();
    api = server.api;
    carol = await registerAndLogin(api, "carol");
    dave = await registerAndLogin(api, "dave");
    await createTaskAs(api, carol, { title: "Carol's essay" });
  });
  after(() => server.close());

  it("asks the browser to revalidate, privately, per token", async () => {
    const res = await api("GET", "/api/tasks", { token: carol.token });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "private, no-cache");
    assert.match(res.headers.get("vary"), /Authorization/);
    assert.ok(res.headers.get("etag"));
  });

  it("answers an unchanged list with an empty 304", async () => {
    const first = await api("GET", "/api/tasks", { token: carol.token });
    const again = await api("GET", "/api/tasks", {
      token: carol.token,
      headers: revalidate(first.headers.get("etag")),
    });
    assert.equal(again.status, 304);
    assert.equal(again.text, "");
  });

  it("sends the full list with a new ETag after a change", async () => {
    const first = await api("GET", "/api/tasks", { token: carol.token });
    await createTaskAs(api, carol, { title: "Carol's lab report" });
    const after = await api("GET", "/api/tasks", {
      token: carol.token,
      headers: revalidate(first.headers.get("etag")),
    });
    assert.equal(after.status, 200);
    assert.notEqual(after.headers.get("etag"), first.headers.get("etag"));
    assert.equal(after.body.length, first.body.length + 1);
  });

  it("never answers 304 to another user holding the first user's ETag", async () => {
    const carols = await api("GET", "/api/tasks", { token: carol.token });
    const daves = await api("GET", "/api/tasks", {
      token: dave.token,
      headers: revalidate(carols.headers.get("etag")),
    });
    assert.equal(daves.status, 200);
    assert.deepEqual(daves.body, []);
  });
});
