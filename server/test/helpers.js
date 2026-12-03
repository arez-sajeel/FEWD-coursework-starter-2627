import "./setup-env.js";
import { once } from "node:events";
import { createApp } from "../app.js";
import { addDays, todayString } from "../validation/dates.js";

export const daysFromToday = (days) => addDays(todayString(), days);

// Sends a request and returns { status, body, text, headers }. `body` is JSON-encoded;
// `rawBody` is sent as-is for malformed-input tests.
export const makeClient = (baseUrl) => async (method, path, options = {}) => {
  const { token, body, rawBody, headers = {} } = options;
  const finalHeaders = { ...headers };
  if (body !== undefined) finalHeaders["Content-Type"] = "application/json";
  if (token) finalHeaders.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: finalHeaders,
    body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, body: json, text, headers: res.headers };
};

// Starts the app on a free port. Returns the base URL, a request function and close().
export const startServer = async (appOptions) => {
  const server = createApp(appOptions).listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  return {
    baseUrl,
    api: makeClient(baseUrl),
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(resolve);
      }),
  };
};

export const DEFAULT_PASSWORD = "correct-horse-1";

// Registers a user and logs them in. Returns { id, username, token }.
export const registerAndLogin = async (api, username, password = DEFAULT_PASSWORD) => {
  const reg = await api("POST", "/api/users/register", { body: { username, password } });
  if (reg.status !== 201) throw new Error(`register ${username} failed: ${reg.text}`);
  const login = await api("POST", "/api/users/login", { body: { username, password } });
  if (login.status !== 200) throw new Error(`login ${username} failed: ${login.text}`);
  return { id: reg.body.id, username, token: login.body.token };
};

export const validTask = (overrides = {}) => ({
  title: "Read chapter 3",
  module: "Web Development",
  deadline: daysFromToday(10),
  ...overrides,
});

export const createTaskAs = async (api, user, overrides = {}) => {
  const res = await api("POST", "/api/tasks", { token: user.token, body: validTask(overrides) });
  if (res.status !== 201) throw new Error(`create task failed: ${res.text}`);
  return res.body;
};
