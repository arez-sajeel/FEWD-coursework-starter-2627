import { act, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CALENDAR_TASKS, day, monthHeading, renderCalendar } from "../test/calendar";
import { cardNames, serveTasks, task } from "../test/tasks";
import { expectNoAxeViolations } from "../test/axe";
import { jsonResponse } from "../test/helpers";
import { renderApp, validSession } from "../test/renderApp";

// Today is pinned to Tuesday 8 December 2026 (see test/calendar.js for the fixtures).
// Only Date is faked; user-event's own timers stay real.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 8, 10, 0));
});

const chip = (dayName, title) =>
  within(day(dayName)).getByRole("button", { name: new RegExp(`^${title},`) });

const focusDay = (name) => act(() => day(name).focus());

describe("CalendarPage month", () => {
  it("shows the current month in weeks starting on Monday, with today marked", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    await renderCalendar();

    expect(monthHeading()).toHaveTextContent("December 2026");
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "MonMonday",
      "TueTuesday",
      "WedWednesday",
      "ThuThursday",
      "FriFriday",
      "SatSaturday",
      "SunSunday",
    ]);
    const firstRow = screen.getAllByRole("row")[1];
    expect(within(firstRow).getAllByRole("gridcell")[0]).toHaveAccessibleName(/^Monday 30 November/);
    expect(day("Tuesday 8 December")).toHaveAccessibleName("Tuesday 8 December, today, 1 task, 1 completed");
    expect(day("Tuesday 8 December")).toHaveAttribute("aria-current", "date");
    expect(day("Wednesday 9 December")).not.toHaveAttribute("aria-current");
  });

  it("moves between months with the buttons and keeps the month in the URL", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    const { user, location, back } = await renderCalendar();

    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(monthHeading()).toHaveTextContent("January 2027");
    expect(location()).toBe("/calendar?month=2027-01");
    expect(chip("Thursday 14 January 2027", "Exam")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Previous month" }));
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(monthHeading()).toHaveTextContent("November 2026");
    expect(location()).toBe("/calendar?month=2026-11");

    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(monthHeading()).toHaveTextContent("December 2026");
    expect(location()).toBe("/calendar?month=2026-12");

    back();
    expect(monthHeading()).toHaveTextContent("November 2026");
  });

  it.each([
    ["the month in the URL", "/calendar?month=2027-01", "January 2027"],
    ["the current month for an invalid one", "/calendar?month=2026-13", "December 2026"],
  ])("opens at %s", async (_, route, title) => {
    serveTasks({ tasks: CALENDAR_TASKS });
    const { location } = await renderCalendar(route);

    expect(monthHeading()).toHaveTextContent(title);
    expect(location()).toBe(route);
  });

  it("moves between days with the keyboard, changing month past the edge", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    const { user, location } = await renderCalendar();

    // Only today is in the Tab order.
    expect(day("Tuesday 8 December")).toHaveAttribute("tabindex", "0");
    expect(day("Wednesday 9 December")).toHaveAttribute("tabindex", "-1");

    focusDay("Tuesday 8 December");
    await user.keyboard("{ArrowDown}");
    expect(day("Tuesday 15 December")).toHaveFocus();
    expect(day("Tuesday 15 December")).toHaveAttribute("tabindex", "0");

    await user.keyboard("{End}");
    expect(day("Sunday 20 December")).toHaveFocus();

    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(monthHeading()).toHaveTextContent("January 2027");
    expect(location()).toBe("/calendar?month=2027-01");
    expect(day("Sunday 3 January 2027")).toHaveFocus();

    await user.keyboard("{PageUp}");
    expect(monthHeading()).toHaveTextContent("December 2026");
    expect(day("Thursday 3 December")).toHaveFocus();
  });
});

describe("CalendarPage tasks", () => {
  it("puts each task on its deadline day and describes the day", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    await renderCalendar();

    expect(day("Thursday 3 December")).toHaveAccessibleName("Thursday 3 December, 1 task, 1 overdue");
    expect(chip("Thursday 3 December", "Lab report")).toHaveAccessibleName(
      "Lab report, medium priority, underway, overdue"
    );
    expect(chip("Saturday 12 December", "Essay")).toHaveAccessibleName(
      "Essay, high priority, not started, from Wed 9 Dec"
    );
    expect(chip("Tuesday 8 December", "Revision")).toHaveAccessibleName("Revision, medium priority, completed");
    expect(within(day("Friday 11 December")).queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows two tasks and '+N more' on a crowded day, and reveals the rest", async () => {
    const quizzes = ["Quiz A", "Quiz B", "Quiz C", "Quiz D"].map((title, i) =>
      task({ _id: `q${i}`, title, deadline: "2026-12-15" })
    );
    serveTasks({ tasks: quizzes });
    const { user } = await renderCalendar();

    const crowded = () => within(day("Tuesday 15 December"));
    expect(crowded().getAllByRole("button", { name: /^Quiz/ })).toHaveLength(2);
    const more = crowded().getByRole("button", { name: "+2 more tasks" });
    expect(more).toHaveAttribute("aria-expanded", "false");

    await user.click(more);
    expect(crowded().getAllByRole("button", { name: /^Quiz/ })).toHaveLength(4);
    expect(crowded().getByRole("button", { name: "Show fewer" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(crowded().getByRole("button", { name: "Show fewer" }));
    expect(crowded().getAllByRole("button", { name: /^Quiz/ })).toHaveLength(2);
  });

  it("opens a task in the edit form when it is clicked", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    const { user } = await renderCalendar();

    await user.click(chip("Saturday 12 December", "Essay"));

    expect(screen.getByRole("dialog", { name: "Edit task" })).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Essay");
  });

  it("opens the create form with the deadline filled in when an empty day is clicked", async () => {
    const requests = serveTasks({ tasks: CALENDAR_TASKS });
    const { user } = await renderCalendar();

    await user.click(day("Sunday 20 December"));

    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
    expect(screen.getByLabelText("Deadline")).toHaveValue("2026-12-20");

    await user.type(screen.getByLabelText("Title"), "Poster");
    await user.click(screen.getByRole("button", { name: "Create task" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(requests).toContainEqual(
      expect.objectContaining({ method: "POST", body: expect.objectContaining({ title: "Poster", deadline: "2026-12-20" }) })
    );
    expect(chip("Sunday 20 December", "Poster")).toBeInTheDocument();
  });

  it("opens the create form from the keyboard with Enter on a day", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    const { user } = await renderCalendar();

    focusDay("Tuesday 8 December");
    await user.keyboard("{ArrowRight}{Enter}");

    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
    expect(screen.getByLabelText("Deadline")).toHaveValue("2026-12-09");
  });

  it("does not create tasks on past days, by click or by keyboard", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    const { user } = await renderCalendar();

    await user.click(day("Saturday 5 December"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    focusDay("Tuesday 8 December");
    await user.keyboard("{ArrowLeft}{Enter}");
    expect(day("Monday 7 December")).toHaveFocus();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("CalendarPage search and filters", () => {
  it("applies the filters from the URL to the calendar", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    await renderCalendar("/calendar?status=completed");

    expect(chip("Tuesday 8 December", "Revision")).toBeInTheDocument();
    expect(within(day("Saturday 12 December")).queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1 of 3 tasks due in December 2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove filter: Status: Completed" })).toBeInTheDocument();
  });

  it("keeps the month when the search changes", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    const { user, location } = await renderCalendar("/calendar?month=2027-01");

    await user.type(screen.getByRole("searchbox", { name: "Search tasks" }), "exam");

    await waitFor(() => expect(location()).toBe("/calendar?q=exam&month=2027-01"));
    expect(monthHeading()).toHaveTextContent("January 2027");
    expect(chip("Thursday 14 January 2027", "Exam")).toBeInTheDocument();
  });

  it("keeps the filters when switching between Calendar and Tasks", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    const { user, location } = await renderCalendar("/calendar?status=underway&month=2027-01");

    await user.click(screen.getByRole("link", { name: "Tasks" }));
    expect(location()).toBe("/tasks?status=underway");
    await waitFor(() => expect(cardNames()).toEqual(["Lab report"]));

    await user.click(screen.getByRole("link", { name: "Calendar" }));
    expect(location()).toBe("/calendar?status=underway");
    expect(chip("Thursday 3 December", "Lab report")).toBeInTheDocument();
    expect(within(day("Saturday 12 December")).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("CalendarPage on a phone", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query) => ({
      matches: true,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }));
  });

  it("shows a compact month and the chosen day's tasks below it", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    const { user } = await renderCalendar();

    // No task buttons inside the grid: they are listed for the chosen day instead.
    expect(within(screen.getByRole("grid")).queryAllByRole("button")).toHaveLength(0);
    expect(day("Tuesday 8 December")).toHaveAttribute("aria-selected", "true");
    const agenda = () => screen.getByRole("region", { name: /December$/ });
    expect(within(agenda()).getByRole("heading", { name: "Tuesday 8 December" })).toBeInTheDocument();
    expect(within(agenda()).getByRole("button", { name: /^Revision Maths · Completed/ })).toBeInTheDocument();

    await user.click(day("Thursday 10 December"));
    expect(within(agenda()).getByRole("heading", { name: "Thursday 10 December" })).toBeInTheDocument();
    expect(within(agenda()).getByText("Nothing due on this day.")).toBeInTheDocument();
    const inProgress = within(agenda()).getByRole("list", { name: "In progress on Thu 10 Dec" });
    expect(within(inProgress).getByRole("button", { name: /^Essay English · Not started · High priority, from Wed 9 Dec$/ })).toBeInTheDocument();

    await user.click(within(agenda()).getByRole("button", { name: "Add task on Thu 10 Dec" }));
    expect(screen.getByLabelText("Deadline")).toHaveValue("2026-12-10");
  });

  it("moves a task with the Move button and a tap on the new day", async () => {
    const requests = serveTasks({ tasks: CALENDAR_TASKS });
    const { user } = await renderCalendar();

    await user.click(day("Saturday 12 December"));
    await user.click(screen.getByRole("button", { name: "Move Essay" }));
    expect(screen.getByText(/Tap the new day/)).toBeInTheDocument();

    await user.click(day("Friday 18 December"));

    expect(requests).toContainEqual({ method: "PUT", path: "/api/tasks/c1", body: { deadline: "2026-12-18" } });
    const agenda = screen.getByRole("region", { name: "Friday 18 December" });
    expect(within(agenda).getByRole("button", { name: /^Essay English · Not started · High priority, from Wed 9 Dec$/ })).toBeInTheDocument();
    expect(screen.queryByText(/Tap the new day/)).not.toBeInTheDocument();
  });
});

// For states without the month grid (renderCalendar waits for the grid).
const renderCalendarWithoutGrid = async () => {
  const result = renderApp({ route: "/calendar", session: validSession() });
  await screen.findByRole("heading", { name: "Calendar", level: 1 });
  return result;
};

describe("CalendarPage states and accessibility", () => {
  it("has no axe violations", async () => {
    serveTasks({ tasks: CALENDAR_TASKS });
    await renderCalendar();
    await expectNoAxeViolations();
  });

  it("shows the same empty state as the other task views when there are no tasks", async () => {
    serveTasks({ tasks: [] });
    const { user } = await renderCalendarWithoutGrid();

    expect(screen.getByRole("heading", { name: "No tasks yet" })).toBeInTheDocument();
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
    await expectNoAxeViolations();

    await user.click(screen.getByRole("button", { name: "Create your first task" }));
    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
  });

  it("explains a failed load and tries again on request", async () => {
    let fail = true;
    serveTasks({
      tasks: CALENDAR_TASKS,
      override: ({ method }) => (method === "GET" && fail ? jsonResponse(500, { error: "Internal server error" }) : undefined),
    });
    const { user } = await renderCalendarWithoutGrid();

    expect(await screen.findByText("Your tasks could not be loaded. Internal server error")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("grid")).toBeInTheDocument();
  });
});
