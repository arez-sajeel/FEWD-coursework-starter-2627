// Starting the API while its port is taken used to crash with
// "Cannot read properties of null (reading 'port')" and a stack trace. Like crash.test.js,
// this runs the real server.js as a separate process and checks how it exits.
import "./setup-env.js";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import net from "node:net";
import path from "node:path";

const serverDir = path.resolve(import.meta.dirname, "..");
const EXIT_TIMEOUT_MS = 10_000;

// Runs server.js on `port` and resolves with { code, stdout, stderr } once it exits.
const runServer = (port) =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["server.js"], {
      cwd: serverDir,
      env: { ...process.env, NODE_ENV: "test", PORT: String(port) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`server did not exit within ${EXIT_TIMEOUT_MS} ms: ${stdout}${stderr}`));
    }, EXIT_TIMEOUT_MS);
    child.once("exit", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });

describe("starting the server on a port that is already in use", () => {
  let blocker, port;

  // Listens on every interface, as the server does, so the two really collide.
  before(async () => {
    blocker = net.createServer().listen(0);
    await once(blocker, "listening");
    port = blocker.address().port;
  });

  after(() => blocker?.close());

  it("explains the problem and exits with code 1, without a stack trace", async () => {
    const { code, stdout, stderr } = await runServer(port);

    assert.equal(code, 1);
    assert.match(stderr, new RegExp(`Port ${port} is already in use`));
    assert.match(stderr, /PORT environment variable/);
    assert.doesNotMatch(stderr, /\bat .+:\d+:\d+|TypeError|node:internal/);
    assert.doesNotMatch(stdout, /Server listening/);
  });
});
