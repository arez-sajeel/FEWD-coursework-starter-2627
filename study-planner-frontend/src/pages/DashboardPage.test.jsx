import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { capacityStorageKey } from "../hooks/useDailyCapacity";
import { jsonResponse } from "../test/helpers";
import { renderApp, validSession } from "../test/renderApp";
import { cardNames, serveTasks, task } from "../test/tasks";
import { expectNoAxeViolations } from "../test/axe";

// Today is pinned to Wednesday 2 December 2026. Only Date is faked; user-event's own timers
// stay real.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 2, 10, 0));
});

const TASKS = [
  task({
    _id: "t1",
    title: "Lab report",
    module: "Chemistry",
    deadline: "2026-11-30",
    status: "underway",
    estimatedHours: 4,
    actualHours: 1,
  }),
  task({ _id: "t2", title: "Essay", module: "English", deadline: "2026-12-02", priority: "high", estimatedHours: 6 }),
  task({ _id: "t3", title: "Problem sheet", module: "Maths", deadline: "2026-12-05", priority: "low", estimatedHours: 3 }),
  task({ _id: "t4", title: "Poster", module: "Art", deadline: "2026-12-20" }),
  task({
    _id: "t5",
    title: "Revision",
    module: "Maths",
    deadline: "2026-11-28",
    status: "completed",
    estimatedHours: 3,
    actualHours: 4,
  }),
  task({
    _id: "t6",
    title: "Quiz prep",
    module: "English",
    deadline: "2026-12-01",
    status: "completed",
    estimatedHours: 2,
    actualHours: 2.5,
  }),
  task({
    _id: "t7",
    title: "Reading",
    module: "English",
    deadline: "2026-11-25",
    status: "completed",
    estimatedHours: 2,
    actualHours: 3,
  }),
];

const renderDashboard = async () => {
  const result = renderApp({ route: "/dashboard", session: validSession() });
  await screen.findByRole("heading", { name: "Dashboard", level: 1 });
  await waitFor(() => expect(screen.queryByText("Loading your tasks…")).not.toBeInTheDocument());
  return result;
};

const section = (name) => screen.getByRole("region", { name });
const suggestion = (title) => screen.getByRole("heading", { name: title, level: 3 }).closest("li");
const suggestionTitles = () =>
  within(section("Work on next"))
    .getAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);

describe("DashboardPage empty and small states", () => {
  it("welcomes a new user with no tasks and lets them add the first one", async () => {
    serveTasks({ tasks: [] });
    const { user } = await renderDashboard();

    expect(screen.getByRole("heading", { name: "Plan your first task" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Work on next" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create your first task" }));
    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
  });

  it("shows sensible messages when there is only a little data", async () => {
    serveTasks({ tasks: [task({ _id: "a", title: "Only task", module: "Maths", deadline: "2026-12-09" })] });
    await renderDashboard();

    expect(suggestionTitles()).toEqual(["Only task"]);
    expect(within(suggestion("Only task")).getByText("Medium priority, due in 7 days, no time estimate")).toBeInTheDocument();
    expect(within(section("Workload, next 14 days")).getByText("No estimated work in the next 14 days.")).toBeInTheDocument();
    expect(
      within(section("Workload, next 14 days")).getByText(
        "1 unfinished task has no time estimate, so it is not included."
      )
    ).toBeInTheDocument();
    expect(
      within(section("Estimate accuracy")).getByText(
        "Complete 3 tasks with both estimated and actual hours to see how accurate your estimates are."
      )
    ).toBeInTheDocument();
  });

  it("says so when every task is completed", async () => {
    serveTasks({ tasks: [task({ _id: "a", title: "Done", deadline: "2026-12-01", status: "completed" })] });
    await renderDashboard();

    expect(within(section("Work on next")).getByText("Nothing left to do. Nice work.")).toBeInTheDocument();
  });

  it("explains a load error and offers to try again", async () => {
    serveTasks({ override: ({ method }) => (method === "GET" ? jsonResponse(500, { error: "Internal server error" }) : undefined) });
    await renderDashboard();

    expect(screen.getByText("Your tasks could not be loaded. Internal server error")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("DashboardPage summary", () => {
  it("counts overdue, due today, next 7 days and completion", async () => {
    serveTasks({ tasks: TASKS });
    await renderDashboard();

    expect(screen.getByRole("link", { name: "1 Overdue, view these tasks" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "1 Due today, view these tasks" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "2 Due in the next 7 days, view these tasks" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "43% Complete · 3 of 7 done, view completed tasks" })
    ).toBeInTheDocument();
  });

  it("opens the Tasks page filtered to exactly the overdue tasks", async () => {
    serveTasks({ tasks: TASKS });
    const { user, location } = await renderDashboard();

    await user.click(screen.getByRole("link", { name: "1 Overdue, view these tasks" }));

    expect(location()).toBe("/tasks?due=overdue");
    expect(await screen.findByRole("heading", { name: "Tasks", level: 1 })).toBeInTheDocument();
    expect(cardNames()).toEqual(["Lab report"]);
  });

  it("opens the Tasks page filtered to the unfinished tasks due in the next 7 days", async () => {
    serveTasks({ tasks: TASKS });
    const { user, location } = await renderDashboard();

    await user.click(screen.getByRole("link", { name: "2 Due in the next 7 days, view these tasks" }));

    expect(location()).toBe("/tasks?due=week&completed=hide");
    expect(await screen.findByRole("heading", { name: "Tasks", level: 1 })).toBeInTheDocument();
    expect(cardNames()).toEqual(["Essay", "Problem sheet"]);
  });

  it("opens the completed tasks from the completion tile", async () => {
    serveTasks({ tasks: TASKS });
    const { user, location } = await renderDashboard();

    await user.click(screen.getByRole("link", { name: /^43% Complete/ }));

    expect(location()).toBe("/tasks?status=completed");
    expect(await screen.findByRole("heading", { name: "Tasks", level: 1 })).toBeInTheDocument();
    expect(cardNames()).toEqual(["Reading (completed)", "Revision (completed)", "Quiz prep (completed)"]);
  });
});

describe("DashboardPage work on next", () => {
  it("ranks unfinished tasks and says why in plain words", async () => {
    serveTasks({ tasks: TASKS });
    await renderDashboard();

    expect(suggestionTitles()).toEqual(["Lab report", "Essay", "Problem sheet", "Poster"]);
    expect(
      within(suggestion("Lab report")).getByText("Overdue by 2 days, medium priority, about 3 hours left, already started")
    ).toBeInTheDocument();
    expect(within(suggestion("Essay")).getByText("High priority, due today, about 6 hours left")).toBeInTheDocument();
    expect(within(suggestion("Lab report")).getByText("1 h of 4 h logged")).toBeInTheDocument();
  });

  it("shows the points behind the order, including the already-started boost", async () => {
    serveTasks({ tasks: TASKS });
    const { user } = await renderDashboard();

    await user.click(screen.getByText("How is this ordered?"));

    const breakdown = screen.getByRole("table", { name: "Lab report: 125 points" });
    expect(within(breakdown).getByRole("row", { name: "Overdue by 2 days +104" })).toBeInTheDocument();
    expect(within(breakdown).getByRole("row", { name: "Already started +8" })).toBeInTheDocument();
    expect(within(breakdown).getByRole("row", { name: "Total 125" })).toBeInTheDocument();
  });

  it("changes a status straight from a suggestion; a completed task leaves the list", async () => {
    const requests = serveTasks({ tasks: TASKS });
    const { user } = await renderDashboard();

    await user.selectOptions(screen.getByLabelText("Status of Essay"), "completed");

    expect(requests).toContainEqual({ method: "PATCH", path: "/api/tasks/t2/status", body: { status: "completed" } });
    expect(suggestionTitles()).toEqual(["Lab report", "Problem sheet", "Poster"]);
    expect(await screen.findByText('"Essay" is now completed.')).toBeInTheDocument();

    // Essay had a 6 h estimate and no time logged, so the completion prompt asks for its hours.
    // Its select has left the list, so Skip hands focus back to the section heading.
    expect(await screen.findByLabelText("Actual hours")).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.getByRole("heading", { name: "Work on next" })).toHaveFocus();
  });

  it("logs time at once, sending the new total", async () => {
    const requests = serveTasks({ tasks: TASKS });
    const { user } = await renderDashboard();

    await user.click(screen.getByRole("button", { name: "Log 30 minutes on Essay" }));

    expect(within(suggestion("Essay")).getByText("30 min of 6 h logged")).toBeInTheDocument();
    expect(requests).toContainEqual({ method: "PUT", path: "/api/tasks/t2", body: { actualHours: 0.5 } });
    expect(await screen.findByText('Logged 30 minutes on "Essay" (30 min in total).')).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Log 1 hour on Essay" }));
    expect(within(suggestion("Essay")).getByText("1.5 h of 6 h logged")).toBeInTheDocument();
    expect(requests).toContainEqual({ method: "PUT", path: "/api/tasks/t2", body: { actualHours: 1.5 } });
  });

  it("keeps focus on the button used when logging time reorders the list", async () => {
    serveTasks({
      tasks: [
        // Both due in 7 days, medium: 21 + 10, plus 10 and 9.5 hours left.
        task({ _id: "a", title: "Alpha", deadline: "2026-12-09", estimatedHours: 10 }),
        task({ _id: "b", title: "Beta", deadline: "2026-12-09", estimatedHours: 9.5 }),
      ],
    });
    const { user } = await renderDashboard();
    expect(suggestionTitles()).toEqual(["Alpha", "Beta"]);

    await user.click(screen.getByRole("button", { name: "Log 1 hour on Alpha" }));

    expect(suggestionTitles()).toEqual(["Beta", "Alpha"]);
    expect(screen.getByRole("button", { name: "Log 1 hour on Alpha" })).toHaveFocus();
  });

  it("takes logged time back off with an error toast when saving fails", async () => {
    serveTasks({
      tasks: TASKS,
      override: ({ method }) => (method === "PUT" ? jsonResponse(500, { error: "Internal server error" }) : undefined),
    });
    const { user } = await renderDashboard();

    await user.click(screen.getByRole("button", { name: "Log 1 hour on Essay" }));

    await waitFor(() => expect(within(suggestion("Essay")).getByText("0 h of 6 h logged")).toBeInTheDocument());
    expect(screen.getByRole("alert")).toHaveTextContent('Could not log time on "Essay", so it was undone.');
  });
});

describe("DashboardPage workload", () => {
  it("sums up the next 14 days and marks the overloaded day in the table", async () => {
    serveTasks({ tasks: TASKS });
    const { user } = await renderDashboard();
    const workload = section("Workload, next 14 days");

    expect(
      within(workload).getByText(
        "About 12 hours of work in the next 7 days. Busiest day: Wed 2 Dec, about 10 hours. " +
          "1 day is over your 4 h daily capacity."
      )
    ).toBeInTheDocument();
    expect(
      within(workload).getByText("1 unfinished task has no time estimate, so it is not included.")
    ).toBeInTheDocument();

    await user.click(within(workload).getByText("Show as a table"));
    const today = within(workload).getByRole("row", { name: /^Today, Wed 2 Dec/ });
    expect(within(today).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
      "9.8 h",
      "Yes",
      "Lab report (3 h), Essay (6 h), Problem sheet (45 min)",
    ]);
    const tomorrow = within(workload).getByRole("row", { name: /^Thu 3 Dec/ });
    expect(within(tomorrow).getAllByRole("cell")[1]).toHaveTextContent("No");
  });

  it("uses the daily capacity the user sets, and remembers it", async () => {
    serveTasks({ tasks: TASKS });
    const { user } = await renderDashboard();
    const input = screen.getByLabelText("Daily capacity (hours)");

    await user.clear(input);
    await user.type(input, "10");

    expect(screen.getByText(/No day is over your 10 h daily capacity\./)).toBeInTheDocument();
    expect(localStorage.getItem(capacityStorageKey("testuser"))).toBe("10");
  });

  it("starts from a capacity saved earlier", async () => {
    localStorage.setItem(capacityStorageKey("testuser"), "12");
    serveTasks({ tasks: TASKS });
    await renderDashboard();

    expect(screen.getByLabelText("Daily capacity (hours)")).toHaveValue(12);
    expect(screen.getByText(/No day is over your 12 h daily capacity\./)).toBeInTheDocument();
  });
});

describe("DashboardPage progress and estimates", () => {
  it("shows each module's completion and hours, linking to its tasks", async () => {
    serveTasks({ tasks: TASKS });
    const { user, location } = await renderDashboard();
    const modules = section("Progress by module");

    expect(within(modules).getByText("2 of 3 tasks done · 5.5 h spent of 10 h estimated")).toBeInTheDocument();
    expect(within(modules).getByText("1 of 2 tasks done · 4 h spent of 6 h estimated")).toBeInTheDocument();

    await user.click(within(modules).getByRole("link", { name: "English" }));

    expect(location()).toBe("/tasks?module=English");
    expect(await screen.findByRole("heading", { name: "Tasks", level: 1 })).toBeInTheDocument();
    expect(cardNames()).toEqual(["Essay", "Reading (completed)", "Quiz prep (completed)"]);
  });

  it("says whether the user under- or over-estimates once there is enough data", async () => {
    serveTasks({ tasks: TASKS });
    await renderDashboard();
    const accuracy = section("Estimate accuracy");

    // 9.5 actual hours against 7 estimated: about 35% longer.
    expect(within(accuracy).getByText("Your tasks take about 35% longer than you estimate.")).toBeInTheDocument();
    expect(within(accuracy).getByText("Estimated 7 h, actually took 9.5 h, across 3 completed tasks.")).toBeInTheDocument();
  });
});

describe("DashboardPage accessibility", () => {
  it("has no axe violations, with tasks and when empty", async () => {
    serveTasks({ tasks: TASKS });
    const { unmount } = renderApp({ route: "/dashboard", session: validSession() });
    await screen.findByRole("heading", { name: "Work on next" });
    await expectNoAxeViolations();
    unmount();

    serveTasks({ tasks: [] });
    renderApp({ route: "/dashboard", session: validSession() });
    await screen.findByRole("button", { name: "Create your first task" });
    await expectNoAxeViolations();
  });
});
