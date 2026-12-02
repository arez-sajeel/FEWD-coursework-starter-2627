import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CALENDAR_TASKS, day, fakeDataTransfer, renderCalendar } from "../test/calendar";
import { deferred, jsonResponse } from "../test/helpers";
import { serveTasks } from "../test/tasks";

// Today is pinned to Tuesday 8 December 2026. Essay is due Saturday 12 December and was
// started on Wednesday 9 December, so it cannot move before the 9th.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 8, 10, 0));
});

const essayIn = (dayName) => within(day(dayName)).queryByRole("button", { name: /^Essay,/ });

// Drags Essay from its day onto `dayName`. Returns whether the browser would allow the drop
// (fireEvent returns false when dragover's default was prevented, which is how a target
// says "you can drop here").
const dragEssayTo = (dayName) => {
  const dataTransfer = fakeDataTransfer();
  fireEvent.dragStart(essayIn("Saturday 12 December"), { dataTransfer });
  const allowed = !fireEvent.dragOver(day(dayName), { dataTransfer });
  fireEvent.drop(day(dayName), { dataTransfer });
  return allowed;
};

describe("CalendarPage drag and drop", () => {
  it("moves a dragged task at once, then keeps it there when the server agrees", async () => {
    const put = deferred();
    const requests = serveTasks({
      tasks: CALENDAR_TASKS,
      override: ({ method }) => (method === "PUT" ? put.promise : undefined),
    });
    await renderCalendar();

    expect(dragEssayTo("Friday 18 December")).toBe(true);

    // Optimistic: already on the new day while the request is in flight.
    expect(essayIn("Friday 18 December")).toBeInTheDocument();
    expect(essayIn("Saturday 12 December")).not.toBeInTheDocument();
    expect(requests).toEqual([{ method: "PUT", path: "/api/tasks/c1", body: { deadline: "2026-12-18" } }]);

    put.resolve(jsonResponse(200, { ...CALENDAR_TASKS[0], deadline: "2026-12-18" }));
    expect(await screen.findByText('Moved "Essay" to Fri 18 Dec.')).toBeInTheDocument();
    expect(essayIn("Friday 18 December")).toBeInTheDocument();
  });

  it("puts the task back with an error message when the server refuses", async () => {
    const put = deferred();
    serveTasks({
      tasks: CALENDAR_TASKS,
      override: ({ method }) => (method === "PUT" ? put.promise : undefined),
    });
    await renderCalendar();

    dragEssayTo("Friday 18 December");
    expect(essayIn("Friday 18 December")).toBeInTheDocument();

    put.resolve(jsonResponse(500, { error: "Internal server error" }));

    await waitFor(() => expect(essayIn("Saturday 12 December")).toBeInTheDocument());
    expect(essayIn("Friday 18 December")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent('Could not move "Essay", so it was put back.');
  });

  it("refuses a past day, saying why, and sends nothing", async () => {
    const requests = serveTasks({ tasks: CALENDAR_TASKS });
    await renderCalendar();

    const dataTransfer = fakeDataTransfer();
    fireEvent.dragStart(essayIn("Saturday 12 December"), { dataTransfer });
    expect(fireEvent.dragOver(day("Saturday 5 December"), { dataTransfer })).toBe(true);
    expect(within(day("Saturday 5 December")).getByText("Deadline cannot be in the past")).toBeInTheDocument();
    expect(day("Saturday 5 December")).toHaveAccessibleName(/cannot move here: Deadline cannot be in the past$/);

    fireEvent.drop(day("Saturday 5 December"), { dataTransfer });
    fireEvent.dragEnd(essayIn("Saturday 12 December"), { dataTransfer });

    expect(requests).toEqual([]);
    expect(essayIn("Saturday 12 December")).toBeInTheDocument();
  });

  it("refuses a day before the task's start date", async () => {
    const requests = serveTasks({ tasks: CALENDAR_TASKS });
    await renderCalendar();

    expect(dragEssayTo("Tuesday 8 December")).toBe(false);

    expect(requests).toEqual([]);
    expect(essayIn("Saturday 12 December")).toBeInTheDocument();
  });

  it("ignores things dragged in from outside the app", async () => {
    const requests = serveTasks({ tasks: CALENDAR_TASKS });
    await renderCalendar();

    const dataTransfer = fakeDataTransfer();
    dataTransfer.setData("text/plain", "hello");
    expect(fireEvent.dragOver(day("Friday 18 December"), { dataTransfer })).toBe(true);
    fireEvent.drop(day("Friday 18 December"), { dataTransfer });

    expect(requests).toEqual([]);
  });
});

describe("CalendarPage move mode (keyboard)", () => {
  const focusEssay = () => act(() => essayIn("Saturday 12 December").focus());

  it("moves a task with M, the arrow keys and Enter", async () => {
    const requests = serveTasks({ tasks: CALENDAR_TASKS });
    const { user } = await renderCalendar();

    focusEssay();
    await user.keyboard("m");

    expect(screen.getByText(/Choose the new day/)).toBeInTheDocument();
    expect(screen.getByText(/^Moving "Essay"\. Choose a day with the arrow keys/)).toBeInTheDocument();
    expect(day("Saturday 12 December")).toHaveFocus();

    await user.keyboard("{ArrowRight}{ArrowRight}{Enter}");

    expect(requests).toEqual([{ method: "PUT", path: "/api/tasks/c1", body: { deadline: "2026-12-14" } }]);
    expect(essayIn("Monday 14 December")).toBeInTheDocument();
    expect(day("Monday 14 December")).toHaveFocus();
    expect(screen.queryByText(/Choose the new day/)).not.toBeInTheDocument();
    expect(await screen.findByText('Moved "Essay" to Mon 14 Dec.')).toBeInTheDocument();
  });

  it("stays in move mode on a refused day, and Escape cancels", async () => {
    const requests = serveTasks({ tasks: CALENDAR_TASKS });
    const { user } = await renderCalendar();

    focusEssay();
    await user.keyboard("m");
    // Thursday 3 December: in the past.
    await user.keyboard("{ArrowUp}{ArrowLeft}{ArrowLeft}{Enter}");

    expect(day("Thursday 3 December")).toHaveFocus();
    expect(
      screen.getByText('Cannot move "Essay" to Thursday 3 December. Deadline cannot be in the past.')
    ).toBeInTheDocument();
    expect(screen.getByText(/Choose the new day/)).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.queryByText(/Choose the new day/)).not.toBeInTheDocument();
    expect(screen.getByText("Move cancelled.")).toBeInTheDocument();
    expect(essayIn("Saturday 12 December")).toHaveFocus();
    expect(requests).toEqual([]);
  });

  it("drops on a day when it is clicked during move mode, even on a task in it", async () => {
    const requests = serveTasks({ tasks: CALENDAR_TASKS });
    const { user } = await renderCalendar();

    focusEssay();
    await user.keyboard("m");
    await user.click(day("Saturday 19 December"));

    expect(requests).toEqual([{ method: "PUT", path: "/api/tasks/c1", body: { deadline: "2026-12-19" } }]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
