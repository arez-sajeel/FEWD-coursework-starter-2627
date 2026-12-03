import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "./AuthProvider";
import { TasksProvider } from "./TasksProvider";
import { ToastProvider } from "./ToastProvider";
import { useTasks } from "../hooks/useTasks";
import { POLL_INTERVAL_MS } from "../hooks/useVisiblePolling";
import { deferred, jsonResponse, stubFetch } from "../test/helpers";
import { storeSession, validSession } from "../test/renderApp";
import { setVisibility } from "../test/sync";

// Background sync: polling while visible, refreshing on focus, never overlapping, and never
// letting a stale response overwrite newer data or a pending optimistic change.

const TASKS = [
  { _id: "t1", title: "Essay", status: "not-started", updatedAt: "2026-12-01T09:00:00.000Z" },
  { _id: "t2", title: "Lab report", status: "underway", updatedAt: "2026-12-01T09:00:00.000Z" },
];

function Probe() {
  const { tasks, status, create, update, changeStatus } = useTasks();
  if (status !== "ready") return <p>Loading</p>;
  return (
    <>
      <ul aria-label="Tasks">
        {tasks.map((task) => (
          <li key={task._id}>
            {task.title} ({task.status})
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => update("t1", { title: "Final essay" }).catch(() => {})}>
        Rename first
      </button>
      <button type="button" onClick={() => changeStatus("t2", "completed").catch(() => {})}>
        Complete second
      </button>
      <button type="button" onClick={() => create({ title: "Poster", deadline: "2026-12-20" }).catch(() => {})}>
        Create
      </button>
    </>
  );
}

const listed = () =>
  within(screen.getByRole("list", { name: "Tasks" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

// Lets pending promises (the stubbed fetch, response.json()) run. Node's setImmediate is not faked.
const settle = async () => {
  for (let i = 0; i < 10; i += 1) {
    await act(() => new Promise((resolve) => globalThis.setImmediate(resolve)));
  }
};

const advance = async (ms) => {
  await act(() => vi.advanceTimersByTimeAsync(ms));
  await settle();
};

// A server whose list can be changed by the test, and whose GET responses can be held open.
// `nextGet()` returns a deferred the next GET waits on.
const fakeServer = ({ mutation } = {}) => {
  let list = TASKS;
  const held = [];
  const gets = [];
  stubFetch(async (request) => {
    const { method, path } = request;
    if (method === "GET" && path === "/api/tasks") {
      gets.push(request);
      const snapshot = list;
      const hold = held.shift();
      if (hold) await hold.promise;
      return jsonResponse(200, snapshot);
    }
    return mutation?.(request);
  });
  return {
    gets,
    setList: (next) => {
      list = next;
    },
    holdNextGet: () => {
      const hold = deferred();
      held.push(hold);
      return hold;
    },
  };
};

const renderProvider = async () => {
  storeSession(validSession());
  render(
    <ToastProvider>
      <AuthProvider>
        <TasksProvider>
          <Probe />
        </TasksProvider>
      </AuthProvider>
    </ToastProvider>
  );
  await settle();
  expect(screen.getByRole("list", { name: "Tasks" })).toBeInTheDocument();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  vi.setSystemTime(new Date(2026, 11, 2, 10, 0));
});

describe("TasksProvider background sync", () => {
  it("fetches every 30 seconds while the tab is visible, without a loading state", async () => {
    const server = fakeServer();
    await renderProvider();
    expect(server.gets).toHaveLength(1);

    await advance(POLL_INTERVAL_MS - 1000);
    expect(server.gets).toHaveLength(1);

    server.setList([{ ...TASKS[0], title: "Essay v2" }, TASKS[1]]);
    await advance(1000);
    expect(server.gets).toHaveLength(2);
    expect(listed()).toEqual(["Essay v2 (not-started)", "Lab report (underway)"]);

    await advance(POLL_INTERVAL_MS);
    expect(server.gets).toHaveLength(3);
  });

  it("sends the token with each sync", async () => {
    const server = fakeServer();
    await renderProvider();
    await advance(POLL_INTERVAL_MS);
    expect(server.gets[1].headers.Authorization).toMatch(/^Bearer /);
  });

  it("does not poll while the tab is hidden, and refreshes as soon as it is shown again", async () => {
    const server = fakeServer();
    await renderProvider();

    setVisibility("hidden");
    await advance(POLL_INTERVAL_MS * 5);
    expect(server.gets).toHaveLength(1);

    server.setList([TASKS[1]]);
    setVisibility("visible");
    await settle();
    expect(server.gets).toHaveLength(2);
    expect(listed()).toEqual(["Lab report (underway)"]);
  });

  it("refreshes when the window gains focus, once for focus and visibility together", async () => {
    const server = fakeServer();
    await renderProvider();
    await advance(10_000);

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await settle();
    expect(server.gets).toHaveLength(2);

    // Switching tabs fires both; the second is within the minimum gap and is skipped.
    setVisibility("visible");
    await settle();
    expect(server.gets).toHaveLength(2);
  });

  it("never sends a second request while one is still in flight", async () => {
    const server = fakeServer();
    await renderProvider();

    const hold = server.holdNextGet();
    await advance(POLL_INTERVAL_MS);
    expect(server.gets).toHaveLength(2);

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await advance(POLL_INTERVAL_MS * 3);
    expect(server.gets).toHaveLength(2);

    hold.resolve();
    await settle();
    // The next one is only scheduled once this one has finished.
    await advance(POLL_INTERVAL_MS - 1);
    expect(server.gets).toHaveLength(2);
    await advance(1);
    expect(server.gets).toHaveLength(3);
  });

  it("waits longer after a failed sync and keeps the list it has", async () => {
    let fail = false;
    const gets = [];
    stubFetch(({ method, path }) => {
      if (method !== "GET" || path !== "/api/tasks") return undefined;
      gets.push(path);
      return fail ? jsonResponse(500, { error: "Internal server error" }) : jsonResponse(200, TASKS);
    });
    await renderProvider();

    fail = true;
    await advance(POLL_INTERVAL_MS);
    expect(gets).toHaveLength(2);
    expect(listed()).toEqual(["Essay (not-started)", "Lab report (underway)"]);
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();

    await advance(POLL_INTERVAL_MS);
    expect(gets).toHaveLength(2);
    await advance(POLL_INTERVAL_MS);
    expect(gets).toHaveLength(3);
  });
});

describe("TasksProvider sync races", () => {
  it("keeps an optimistic change that is still pending when an older list arrives", async () => {
    const patch = deferred();
    const server = fakeServer({ mutation: ({ method }) => (method === "PATCH" ? patch.promise : undefined) });
    await renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Complete second" }));
    expect(listed()[1]).toBe("Lab report (completed)");

    // The server has not applied the change yet, but someone renamed the first task.
    server.setList([{ ...TASKS[0], title: "Essay v2" }, TASKS[1]]);
    await advance(POLL_INTERVAL_MS);
    expect(server.gets).toHaveLength(2);
    expect(listed()).toEqual(["Essay v2 (not-started)", "Lab report (completed)"]);

    patch.resolve(jsonResponse(200, { ...TASKS[1], status: "completed" }));
    await settle();
    expect(listed()).toEqual(["Essay v2 (not-started)", "Lab report (completed)"]);
  });

  it("throws away a list fetched before a change was saved, then fetches again", async () => {
    const server = fakeServer({
      mutation: ({ method, body }) =>
        method === "PUT" ? jsonResponse(200, { ...TASKS[0], ...body, updatedAt: "2026-12-02T10:00:31.000Z" }) : undefined,
    });
    await renderProvider();

    const hold = server.holdNextGet();
    await advance(POLL_INTERVAL_MS);
    expect(server.gets).toHaveLength(2);

    // The rename is saved while the sync is in flight; the sync's list still has the old title.
    fireEvent.click(screen.getByRole("button", { name: "Rename first" }));
    await settle();
    expect(listed()[0]).toBe("Final essay (not-started)");

    server.setList([{ ...TASKS[0], title: "Final essay" }, TASKS[1]]);
    hold.resolve();
    await settle();
    expect(listed()[0]).toBe("Final essay (not-started)");

    // A follow-up sync a second later picks up the server's current list.
    await advance(1000);
    expect(server.gets).toHaveLength(3);
    expect(listed()[0]).toBe("Final essay (not-started)");
  });

  it("does not remove a task created while a sync was in flight", async () => {
    const server = fakeServer({
      mutation: ({ method, body }) =>
        method === "POST" ? jsonResponse(201, { _id: "t3", status: "not-started", ...body }) : undefined,
    });
    await renderProvider();

    const hold = server.holdNextGet();
    await advance(POLL_INTERVAL_MS);
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await settle();
    expect(listed()).toContain("Poster (not-started)");

    hold.resolve();
    await settle();
    expect(listed()).toContain("Poster (not-started)");
  });

  it("removes a task that was deleted elsewhere when a change to it gets a 404", async () => {
    fakeServer({ mutation: ({ method }) => (method === "PUT" ? jsonResponse(404, { error: "Task not found" }) : undefined) });
    await renderProvider();

    fireEvent.click(screen.getByRole("button", { name: "Rename first" }));
    await settle();

    expect(listed()).toEqual(["Lab report (underway)"]);
    expect(screen.getByRole("alert")).toHaveTextContent('"Essay" was deleted in another tab or on another device.');
  });
});
