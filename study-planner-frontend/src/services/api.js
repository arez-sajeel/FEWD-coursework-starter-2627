// Every HTTP call the app makes goes through this file.
// In development BASE_URL is "/api", which Vite proxies to the Express server. A deployed
// build sets VITE_API_URL to the API's full URL (for example https://my-api.example.com/api).
const BASE_URL = import.meta.env.VITE_API_URL || "/api";

// Called with the token when a request that carried it gets a 401: the token has expired or
// is no longer valid. AuthProvider registers its logout here, so expiry is handled in one
// place whichever call notices it first.
let onUnauthorized = null;

export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

// An error carrying the HTTP status and, for 400s, the server's { field: message } map.
// status 0 means the request never got a response.
export class ApiError extends Error {
  constructor(message, { status = 0, details } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

// Sends a request and resolves to the parsed JSON body (or null for 204 No Content).
// Throws ApiError for any failed response or network problem.
const request = async (path, { method = "GET", token, body, signal } = {}) => {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err.name === "AbortError") throw err;
    throw new ApiError("Cannot reach the server. Check your connection and try again.");
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    // Without a token a 401 just means wrong credentials (the login form shows it).
    if (res.status === 401 && token && onUnauthorized) onUnauthorized(token);
    throw new ApiError(data?.error ?? `Request failed (${res.status})`, {
      status: res.status,
      details: data?.details,
    });
  }

  return data;
};

// Builds "?module=x&status=y" from the non-empty filter values.
const toQuery = (filters = {}) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
};

const taskPath = (id) => `/tasks/${encodeURIComponent(id)}`;

export const loginUser = (credentials) =>
  request("/users/login", { method: "POST", body: credentials });

export const registerUser = (credentials) =>
  request("/users/register", { method: "POST", body: credentials });

export const getTasks = (token, filters, { signal } = {}) =>
  request(`/tasks${toQuery(filters)}`, { token, signal });

export const createTask = (token, task) =>
  request("/tasks", { method: "POST", token, body: task });

export const updateTask = (token, id, changes) =>
  request(taskPath(id), { method: "PUT", token, body: changes });

export const updateTaskStatus = (token, id, status) =>
  request(`${taskPath(id)}/status`, { method: "PATCH", token, body: { status } });

export const deleteTask = (token, id) => request(taskPath(id), { method: "DELETE", token });
