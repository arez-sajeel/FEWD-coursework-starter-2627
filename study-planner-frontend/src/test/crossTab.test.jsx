import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../context/AuthProvider";
import { TasksProvider } from "../context/TasksProvider";
import { ToastProvider } from "../context/ToastProvider";
import { useTasks } from "../hooks/useTasks";
import { deferred, jsonResponse, makeToken, stubFetch } from "./helpers";
import { storeSession, validSession } from "./renderApp";
import { changeSessionInOtherTab, otherTab, sentTaskMessages } from "./sync";
import { TASKS, card, cardNames, renderTasksPage, serveTasks, task } from "./tasks";

// Several tabs of the app in one browser: changes reach the other tabs at once through
// BroadcastChannel (a stand-in here, see fakeBroadcastChannel.js), and the session is shared
// through localStorage, whose changes other tabs hear about as "storage" events.

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 28, 10, 0));
});

const getCount = () => vi.mocked(fetch).mock.calls.filter(([, options = {}]) => (options.method ?? "GET") === "GET").length;

describe("changes made in this tab", () => {
  // Every kind of change goes through the provider, so a minimal consumer can try them all.
  function Probe() {
    const { status, create, update, changeStatus, reschedule, logTime, remove } = useTasks();
    if (status !== "ready") return <p>Loading</p>;
    const run = (action) => () => action().catch(() => {});
    return (
      <>
        <button type="button" onClick={run(() => create({ title: "Poster", deadline: "2026-12-20" }))}>
          create
        </button>
        <button type="button" onClick={run(() => update("t1", { title: "Final essay" }))}>
          edit
        </button>
        <button type="button" onClick={run(() => changeStatus("t1", "underway"))}>
          status
        </button>
        <button type="button" onClick={run(() => reschedule("t1", "2026-12-18"))}>
          reschedule
        </button>
        <button type="button" onClick={run(() => logTime("t1", 0.5))}>
          log time
        </button>
        <button type="button" onClick={run(() => remove("t2"))}>
          delete
        </button>
      </>
    );
  }

  const renderProbe = async () => {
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
    await screen.findByRole("button", { name: "create" });
    return user;
  };

  it.each([
    ["create", { type: "upsert", task: expect.objectContaining({ _id: "new-1", title: "Poster" }) }],
    ["edit", { type: "upsert", task: expect.objectContaining({ _id: "t1", title: "Final essay" }) }],
    ["status", { type: "upsert", task: expect.objectContaining({ _id: "t1", status: "underway" }) }],
    ["reschedule", { type: "upsert", task: expect.objectContaining({ _id: "t1", deadline: "2026-12-18" }) }],
    ["log time", { type: "upsert", task: expect.objectContaining({ _id: "t1", actualHours: 0.5 }) }],
    ["delete", { type: "remove", id: "t2" }],
  ])("tells the other tabs once the server has confirmed: %s", async (action, message) => {
    serveTasks();
    const user = await renderProbe();

    await user.click(screen.getByRole("button", { name: action }));

    await waitFor(() => expect(sentTaskMessages()).toEqual([{ v: 1, user: "user-1", ...message }]));
  });

  it("tells the other tabs nothing about a change the server refused", async () => {
    serveTasks({ override: ({ method }) => (method === "PATCH" ? jsonResponse(500, { error: "Server error" }) : undefined) });
    const user = await renderProbe();

    await user.click(screen.getByRole("button", { name: "status" }));

    expect(await screen.findByText(/so it was changed back/)).toBeInTheDocument();
    expect(sentTaskMessages()).toEqual([]);
  });
});

describe("changes made in another tab", () => {
  it.each([
    ["a new task", { type: "upsert", task: task({ _id: "t9", title: "Poster", deadline: "2026-12-04" }) }, "Poster"],
    ["an edit", { type: "upsert", task: { ...TASKS[0], title: "Final essay" } }, "Final essay"],
    ["a status change", { type: "upsert", task: { ...TASKS[1], status: "completed" } }, "Lab report (completed)"],
  ])("shows %s straight away, without a request", async (_, message, expected) => {
    serveTasks();
    await renderTasksPage();
    const requestsBefore = getCount();

    await otherTab().send(message);

    expect(cardNames()).toContain(expected);
    expect(getCount()).toBe(requestsBefore);
  });

  it("moves a rescheduled task to its new place", async () => {
    serveTasks();
    await renderTasksPage();
    expect(cardNames()).toEqual(["Lab report", "Essay", "Revision (completed)"]);

    await otherTab().send({ type: "upsert", task: { ...TASKS[1], deadline: "2026-12-10" } });

    expect(cardNames()).toEqual(["Essay", "Lab report", "Revision (completed)"]);
    expect(within(card("Lab report")).getByText("Due in 12 days")).toBeInTheDocument();
  });

  it("removes a task deleted in another tab", async () => {
    serveTasks();
    await renderTasksPage();

    await otherTab().send({ type: "remove", id: "t1" });

    expect(cardNames()).toEqual(["Lab report", "Revision (completed)"]);
  });

  it("ignores a message about another user's tasks", async () => {
    serveTasks();
    await renderTasksPage();

    await otherTab().send({ type: "upsert", user: "user-2", task: task({ _id: "x", title: "Not yours", deadline: "2026-12-04" }) });

    expect(cardNames()).not.toContain("Not yours");
  });

  it("keeps an open edit form's draft, says the task changed, and saves only the edited fields", async () => {
    const requests = serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "Edit Essay" }));
    const dialog = screen.getByRole("dialog", { name: "Edit task" });
    await user.type(within(dialog).getByLabelText("Notes"), " and the word limit");

    await otherTab().send({ type: "upsert", task: { ...TASKS[0], title: "Essay (revised)", priority: "low" } });

    expect(within(dialog).getByLabelText("Title")).toHaveValue("Essay");
    expect(within(dialog).getByLabelText("Notes")).toHaveValue("Check the marking rubric and the word limit");
    expect(within(dialog).getByText(/changed in another tab or on another device/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toEqual({
      method: "PUT",
      path: "/api/tasks/t1",
      body: { notes: "Check the marking rubric and the word limit" },
    });
  });

  it("closes an edit form whose task was deleted in another tab, and says why", async () => {
    serveTasks();
    const { user } = await renderTasksPage();
    await user.click(screen.getByRole("button", { name: "Edit Essay" }));

    await otherTab().send({ type: "remove", id: "t1" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByText('"Essay" was deleted in another tab or on another device, so the edit form was closed.')
    ).toBeInTheDocument();
  });
});

describe("the session across tabs", () => {
  it("logs this tab out when another tab logs out", async () => {
    serveTasks();
    await renderTasksPage();

    changeSessionInOtherTab(null);

    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByText("You were logged out in another tab")).toBeInTheDocument();
  });

  it("switches to the user who logged in in another tab, never showing the previous user's tasks", async () => {
    const bobToken = makeToken({ payload: { userId: "user-2" } });
    const bobsList = deferred();
    stubFetch(({ method, path, headers }) => {
      if (method !== "GET" || path !== "/api/tasks") return undefined;
      if (headers.Authorization === `Bearer ${bobToken}`) return bobsList.promise;
      return jsonResponse(200, TASKS);
    });
    await renderTasksPage();
    expect(cardNames()).toContain("Essay");

    changeSessionInOtherTab({ token: bobToken, username: "bob" });

    // Bob's list is still on its way: the old list is already gone.
    expect(await screen.findByText("Loading your tasks…")).toBeInTheDocument();
    for (const { title } of TASKS) expect(screen.queryByText(title)).not.toBeInTheDocument();

    await act(async () => {
      bobsList.resolve(jsonResponse(200, [task({ _id: "b1", title: "Bob's thesis", deadline: "2026-12-12" })]));
    });
    expect(await screen.findByRole("article", { name: "Bob's thesis" })).toBeInTheDocument();
    expect(cardNames()).toEqual(["Bob's thesis"]);
    expect(screen.getByRole("button", { name: /Account/ })).toHaveTextContent("bob");
  });

  it("ignores storage changes that are not about the session", async () => {
    serveTasks();
    await renderTasksPage();

    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "studyPlanner.wipLimit.testuser", newValue: "4" }));
    });

    expect(cardNames()).toContain("Essay");
  });
});
