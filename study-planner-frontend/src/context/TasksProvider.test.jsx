import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AuthProvider } from "./AuthProvider";
import { TasksProvider } from "./TasksProvider";
import { ToastProvider } from "./ToastProvider";
import { useTasks } from "../hooks/useTasks";
import { SESSION_KEY } from "../services/session";
import { deferred, jsonResponse, stubFetch } from "../test/helpers";
import { storeSession, validSession } from "../test/renderApp";

const TASKS = [
  { _id: "t1", title: "Essay", status: "not-started", deadline: "2026-12-10" },
  { _id: "t2", title: "Lab report", status: "underway", actualHours: 1.3 },
  { _id: "t3", title: "Revision", status: "not-started" },
];

// A minimal consumer: shows the list and offers buttons that call the provider's actions.
// Rejections are caught here because the provider already reports them with a toast.
function Probe() {
  const { tasks, status, error, update, changeStatus, reschedule, logTime, remove } = useTasks();
  if (status === "error") return <p>Load error: {error}</p>;
  if (status !== "ready") return <p>Loading</p>;

  return (
    <>
      <ul aria-label="Tasks">
        {tasks.map((task) => (
          <li key={task._id}>
            {task.title} ({task.status}){task.deadline && ` due ${task.deadline}`}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => update("t1", { title: "Final essay" }).catch(() => {})}>
        Rename first
      </button>
      <button type="button" onClick={() => changeStatus("t3", "completed").catch(() => {})}>
        Complete third
      </button>
      <button type="button" onClick={() => reschedule("t1", "2026-12-18").catch(() => {})}>
        Move first
      </button>
      <p>Logged on Lab report: {tasks.find((task) => task._id === "t2")?.actualHours} h</p>
      <button type="button" onClick={() => logTime("t2", 0.5).catch(() => {})}>
        Log 30 minutes on second
      </button>
      <button type="button" onClick={() => remove("t2").catch(() => {})}>
        Delete second
      </button>
    </>
  );
}

const renderTasks = () => {
  storeSession(validSession());
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <AuthProvider>
        <TasksProvider>
          <Probe />
        </TasksProvider>
      </AuthProvider>
    </ToastProvider>
  );
  return { user };
};

// Serves the initial list; the test supplies the response for the change it is testing.
const apiWith = (mutation) =>
  stubFetch((request) => {
    if (request.method === "GET" && request.path === "/api/tasks") return jsonResponse(200, TASKS);
    return mutation(request);
  });

const listedTasks = () =>
  within(screen.getByRole("list", { name: "Tasks" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

const errorToasts = () => screen.getByRole("alert");

describe("TasksProvider", () => {
  it("loads the tasks when it mounts", async () => {
    apiWith(() => undefined);
    renderTasks();

    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Tasks" })).toBeInTheDocument();
    expect(listedTasks()).toEqual(["Essay (not-started) due 2026-12-10", "Lab report (underway)", "Revision (not-started)"]);
  });

  it("exposes a load error", async () => {
    stubFetch(() => jsonResponse(500, { error: "Internal server error" }));
    renderTasks();

    expect(await screen.findByText("Load error: Internal server error")).toBeInTheDocument();
  });

  it("shows an update at once and keeps the server's version when it succeeds", async () => {
    const put = deferred();
    apiWith(({ method, path }) => (method === "PUT" && path === "/api/tasks/t1" ? put.promise : undefined));
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Rename first" }));
    expect(listedTasks()[0]).toBe("Final essay (not-started) due 2026-12-10");

    put.resolve(jsonResponse(200, { ...TASKS[0], title: "Final essay", status: "underway" }));
    await waitFor(() => expect(listedTasks()[0]).toBe("Final essay (underway) due 2026-12-10"));
    expect(errorToasts()).toBeEmptyDOMElement();
  });

  it("rolls an update back and shows an error toast when it fails", async () => {
    const put = deferred();
    apiWith(({ method, path }) => (method === "PUT" && path === "/api/tasks/t1" ? put.promise : undefined));
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Rename first" }));
    expect(listedTasks()[0]).toBe("Final essay (not-started) due 2026-12-10");

    put.resolve(jsonResponse(500, { error: "Internal server error" }));
    await waitFor(() => expect(listedTasks()[0]).toBe("Essay (not-started) due 2026-12-10"));
    expect(errorToasts()).toHaveTextContent('Could not save "Essay", so your change was undone.');
    expect(errorToasts()).toHaveTextContent("Internal server error");
  });

  it("rolls an update back without a toast when the server returns field errors (the form shows them)", async () => {
    apiWith(({ method }) =>
      method === "PUT"
        ? jsonResponse(400, { error: "title is required", details: { title: "title is required" } })
        : undefined
    );
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Rename first" }));

    await waitFor(() => expect(listedTasks()[0]).toBe("Essay (not-started) due 2026-12-10"));
    expect(errorToasts()).toBeEmptyDOMElement();
  });

  it("moves a task to another day at once and keeps it there when the server agrees", async () => {
    const put = deferred();
    apiWith(({ method, path }) => (method === "PUT" && path === "/api/tasks/t1" ? put.promise : undefined));
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Move first" }));
    expect(listedTasks()[0]).toBe("Essay (not-started) due 2026-12-18");

    put.resolve(jsonResponse(200, { ...TASKS[0], deadline: "2026-12-18" }));
    await waitFor(() => expect(listedTasks()[0]).toBe("Essay (not-started) due 2026-12-18"));
    expect(errorToasts()).toBeEmptyDOMElement();
  });

  it("puts a moved task back with a toast even when the server returns field errors", async () => {
    apiWith(({ method }) =>
      method === "PUT"
        ? jsonResponse(400, {
            error: "deadline cannot be in the past",
            details: { deadline: "deadline cannot be in the past" },
          })
        : undefined
    );
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Move first" }));

    await waitFor(() => expect(listedTasks()[0]).toBe("Essay (not-started) due 2026-12-10"));
    expect(errorToasts()).toHaveTextContent(
      'Could not move "Essay", so it was put back. Deadline cannot be in the past.'
    );
  });

  it("rolls a status change back and shows an error toast when it fails", async () => {
    const patch = deferred();
    apiWith(({ method, path }) =>
      method === "PATCH" && path === "/api/tasks/t3/status" ? patch.promise : undefined
    );
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Complete third" }));
    expect(listedTasks()[2]).toBe("Revision (completed)");

    patch.resolve(jsonResponse(400, { error: "status must be one of: not-started, underway, completed" }));
    await waitFor(() => expect(listedTasks()[2]).toBe("Revision (not-started)"));
    expect(errorToasts()).toHaveTextContent('Could not update the status of "Revision"');
  });

  it("adds logged time at once, sending the new total, and keeps it when the server agrees", async () => {
    const put = deferred();
    const fetchMock = apiWith(({ method, path }) => (method === "PUT" && path === "/api/tasks/t2" ? put.promise : undefined));
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Log 30 minutes on second" }));
    // 1.3 + 0.5 is 1.8, not 1.8000000000000003.
    expect(screen.getByText("Logged on Lab report: 1.8 h")).toBeInTheDocument();
    const [, options] = fetchMock.mock.calls.at(-1);
    expect(JSON.parse(options.body)).toEqual({ actualHours: 1.8 });

    put.resolve(jsonResponse(200, { ...TASKS[1], actualHours: 1.8 }));
    await waitFor(() => expect(screen.getByText("Logged on Lab report: 1.8 h")).toBeInTheDocument());
    expect(errorToasts()).toBeEmptyDOMElement();
  });

  it("takes logged time back off with a toast when the server refuses it", async () => {
    const put = deferred();
    apiWith(({ method, path }) => (method === "PUT" && path === "/api/tasks/t2" ? put.promise : undefined));
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Log 30 minutes on second" }));
    expect(screen.getByText("Logged on Lab report: 1.8 h")).toBeInTheDocument();

    put.resolve(jsonResponse(500, { error: "Internal server error" }));
    await waitFor(() => expect(screen.getByText("Logged on Lab report: 1.3 h")).toBeInTheDocument());
    expect(errorToasts()).toHaveTextContent('Could not log time on "Lab report", so it was undone. Internal server error');
  });

  it("removes a task at once and keeps it removed when the delete succeeds", async () => {
    const del = deferred();
    apiWith(({ method, path }) => (method === "DELETE" && path === "/api/tasks/t2" ? del.promise : undefined));
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Delete second" }));
    expect(listedTasks()).toEqual(["Essay (not-started) due 2026-12-10", "Revision (not-started)"]);

    del.resolve(jsonResponse(204));
    await waitFor(() => expect(errorToasts()).toBeEmptyDOMElement());
    expect(listedTasks()).toEqual(["Essay (not-started) due 2026-12-10", "Revision (not-started)"]);
  });

  it("restores a deleted task at its old position and shows an error toast when the delete fails", async () => {
    const del = deferred();
    apiWith(({ method, path }) => (method === "DELETE" && path === "/api/tasks/t2" ? del.promise : undefined));
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Delete second" }));
    expect(listedTasks()).toEqual(["Essay (not-started) due 2026-12-10", "Revision (not-started)"]);

    del.resolve(jsonResponse(500, { error: "Internal server error" }));
    await waitFor(() =>
      expect(listedTasks()).toEqual([
        "Essay (not-started) due 2026-12-10",
        "Lab report (underway)",
        "Revision (not-started)",
      ])
    );
    expect(errorToasts()).toHaveTextContent('Could not delete "Lab report", so it was put back.');
  });

  it("on a 401 rolls back and ends the session without a second error toast", async () => {
    apiWith(({ method }) => (method === "PUT" ? jsonResponse(401, { error: "Invalid or expired token" }) : undefined));
    const { user } = renderTasks();
    await screen.findByRole("list", { name: "Tasks" });

    await user.click(screen.getByRole("button", { name: "Rename first" }));

    await waitFor(() => expect(localStorage.getItem(SESSION_KEY)).toBeNull());
    expect(errorToasts()).toBeEmptyDOMElement();
  });
});
