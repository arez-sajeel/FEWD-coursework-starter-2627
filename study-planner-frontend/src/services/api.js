const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";

// Sends a request to the API. Throws an Error carrying the server's message when the
// response is not OK, so callers handle failures in their own try/catch.
const request = async (path, { method = "GET", token, body } = {}) => {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    const error = new Error(data?.error ?? `Request failed (${res.status})`);
    error.status = res.status;
    error.details = data?.details;
    throw error;
  }

  return data;
};

export const loginUser = (credentials) =>
  request("/users/login", { method: "POST", body: credentials });

export const getTasks = (token) => request("/tasks", { token });
