import { screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";
import { jsonResponse, stubFetch } from "./helpers";
import { renderApp, validSession } from "./renderApp";

// Shared fixtures and helpers for the Tasks page tests. Those tests pin today to
// Saturday 28 November 2026, so these deadlines give predictable labels.

export const task = (overrides) => ({
  module: "General",
  description: "",
  startDate: null,
  priority: "medium",
  status: "not-started",
  estimatedHours: 0,
  actualHours: 0,
  tags: [],
  notes: "",
  ...overrides,
});

export const TASKS = [
  task({
    _id: "t1",
    title: "Essay",
    module: "English",
    deadline: "2026-12-01",
    priority: "high",
    description: "Compare two war poems",
    tags: ["poetry"],
    notes: "Check the marking rubric",
    createdAt: "2026-11-20T09:00:00.000Z",
  }),
  task({
    _id: "t2",
    title: "Lab report",
    module: "Chemistry",
    deadline: "2026-11-26",
    status: "underway",
    createdAt: "2026-11-10T09:00:00.000Z",
  }),
  task({
    _id: "t3",
    title: "Revision",
    module: "Maths",
    deadline: "2026-11-28",
    status: "completed",
    createdAt: "2026-11-25T09:00:00.000Z",
  }),
];

const findTask = (tasks, path) => tasks.find((t) => path.startsWith(`/api/tasks/${t._id}`));

// A small in-memory API. `override(request)` can answer a request first (e.g. with an error).
// By default each change is answered from the original task; with `stateful` changes are kept,
// for tests that change the same task more than once.
// Returns the list of non-GET requests, for checking what was sent.
export const serveTasks = ({ tasks = TASKS, override, stateful = false } = {}) => {
  const requests = [];
  const saved = new Map();
  const keep = (task) => {
    if (stateful) saved.set(task._id, task);
    return task;
  };
  stubFetch(async (request) => {
    const { method, path, body } = request;
    if (method !== "GET") requests.push({ method, path, body });
    const custom = await override?.(request);
    if (custom) return custom;

    if (method === "GET" && path === "/api/tasks") return jsonResponse(200, tasks);
    if (method === "POST" && path === "/api/tasks") return jsonResponse(201, task({ _id: "new-1", ...body }));
    const original = findTask(tasks, path);
    if (!original) return undefined;
    const existing = saved.get(original._id) ?? original;
    if (method === "PUT") return jsonResponse(200, keep({ ...existing, ...body }));
    if (method === "PATCH") return jsonResponse(200, keep({ ...existing, status: body.status }));
    if (method === "DELETE") return jsonResponse(204);
    return undefined;
  });
  return requests;
};

// Renders the app at `route` (the Tasks page, optionally with a query string), logged in,
// and waits for the tasks to load.
export const renderTasksPage = async (route = "/tasks") => {
  const result = renderApp({ route, session: validSession() });
  await screen.findByRole("heading", { name: "Tasks", level: 1 });
  await waitFor(() => expect(screen.queryByText("Loading your tasks…")).not.toBeInTheDocument());
  return result;
};

// The titles of the cards in the list, in order (completed ones end in "(completed)").
export const cardNames = () =>
  within(screen.getByRole("list", { name: "Tasks" }))
    .getAllByRole("article")
    .map((card) => card.getAttribute("aria-labelledby"))
    .map((id) => document.getElementById(id).textContent);

export const card = (name) => screen.getByRole("article", { name });
