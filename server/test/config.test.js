// Settings that only matter in deployment: the trust proxy hop count, and that production
// refuses to start on development defaults.
import "./setup-env.js";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { parseTrustProxy } from "../config.js";

const serverDir = path.resolve(import.meta.dirname, "..");

describe("parseTrustProxy", () => {
  const cases = [
    [undefined, false],
    ["", false],
    ["false", false],
    ["0", false],
    ["-1", false],
    ["1.5", false],
    ["two", false],
    [" 1", false],
    ["true", 1],
    ["1", 1],
    ["2", 2],
  ];

  for (const [value, expected] of cases) {
    it(`${JSON.stringify(value)} gives ${expected}`, () => {
      assert.equal(parseTrustProxy(value), expected);
    });
  }
});

// Loads config.js alone in a new process with the given environment. Only config.js is
// imported, so a test can never open the real database files.
const loadConfig = (env) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", 'await import("./config.js");'], {
      cwd: serverDir,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.once("exit", (code) => resolve({ code, stderr }));
  });

describe("production start-up", () => {
  const base = { ...process.env, NODE_ENV: "production", JWT_SECRET: "a-test-secret", CORS_ORIGIN: "https://planner.example.com" };
  const without = (key) => {
    const env = { ...base };
    delete env[key];
    return env;
  };

  it("loads when JWT_SECRET and CORS_ORIGIN are set", async () => {
    const { code, stderr } = await loadConfig(base);
    assert.equal(code, 0, stderr);
  });

  it("refuses to start without JWT_SECRET", async () => {
    const { code, stderr } = await loadConfig(without("JWT_SECRET"));
    assert.notEqual(code, 0);
    assert.match(stderr, /JWT_SECRET must be set when NODE_ENV=production/);
  });

  it("refuses to start without CORS_ORIGIN, rather than allowing the development origin", async () => {
    const { code, stderr } = await loadConfig(without("CORS_ORIGIN"));
    assert.notEqual(code, 0);
    assert.match(stderr, /CORS_ORIGIN must be set when NODE_ENV=production/);
  });

  it("refuses to start with a blank CORS_ORIGIN", async () => {
    const { code, stderr } = await loadConfig({ ...base, CORS_ORIGIN: "  " });
    assert.notEqual(code, 0);
    assert.match(stderr, /CORS_ORIGIN must be set/);
  });
});
