import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { wipLimitStorageKey } from "../hooks/useWipLimit";
import { BOARD_TASKS, cardButton, cardOf, column, columnCards, renderBoard } from "../test/board";
import { fakeDataTransfer } from "../test/calendar";
import { deferred, jsonResponse } from "../test/helpers";
import { serveTasks } from "../test/tasks";
import { expectNoAxeViolations } from "../test/axe";

// Today is pinned to Wednesday 2 December 2026. Only Date is faked; user-event's own timers
// stay real.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 2, 10, 0));
});

const WIP_WARNING = "4 underway, your limit is 3: consider finishing one first.";

// Drags a card onto a column. Returns whether the browser would allow the drop.
const dragTo = (title, columnName) => {
  const dataTransfer = fakeDataTransfer();
  const card = cardOf(title);
  fireEvent.dragStart(card, { dataTransfer });
  const allowed = !fireEvent.dragOver(column(columnName), { dataTransfer });
  fireEvent.drop(column(columnName), { dataTransfer });
  fireEvent.dragEnd(card, { dataTransfer });
  return allowed;
};

describe("BoardPage columns", () => {
  it("shows one labelled column per status, with its count and the hours left", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    await renderBoard();

    const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(headings).toEqual(expect.arrayContaining(["Not started", "Underway", "Completed"]));

    expect(within(column("Not started")).getByText(/^2 tasks · 6 h left/)).toHaveTextContent(
      "2 tasks · 6 h left 1 task has no estimate"
    );
    expect(within(column("Underway")).getByText("3 tasks · 5.5 h left")).toBeInTheDocument();
    expect(within(column("Completed")).getByText("1 task")).toBeInTheDocument();

    // Each column's cards are a list named by its heading, ordered by the view's sort.
    expect(columnCards("Not started")).toEqual(["Essay", "Poster"]);
    expect(columnCards("Underway")).toEqual(["Lab report", "Reading", "Problem sheet"]);
    expect(columnCards("Completed")).toEqual(["Revision"]);
    expect(screen.getByText("6 tasks, ordered by deadline in each column")).toBeInTheDocument();
  });

  it("shows the details on each card, with overdue in words", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    await renderBoard();

    const lab = within(cardOf("Lab report"));
    expect(lab.getByText("Chemistry")).toBeInTheDocument();
    expect(lab.getByText("Medium priority")).toBeInTheDocument();
    expect(lab.getByText("Overdue by 2 days")).toBeInTheDocument();
    expect(lab.getByText("1 h of 4 h logged")).toBeInTheDocument();

    expect(within(cardOf("Essay")).getByText("Due in 2 days")).toBeInTheDocument();
    expect(within(cardOf("Poster")).getByText("0 h logged")).toBeInTheDocument();
    // The card's details describe its button, so a screen reader hears them with the title.
    expect(cardButton("Essay")).toHaveAccessibleDescription(/English.*High priority.*Due in 2 days.*0 h of 6 h logged/);
  });

  it("follows the sort from the URL inside every column", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    await renderBoard("/board?sort=title");

    expect(columnCards("Underway")).toEqual(["Lab report", "Problem sheet", "Reading"]);
    expect(screen.getByText("6 tasks, ordered by title a–z in each column")).toBeInTheDocument();
  });

  it("opens a card for editing when it is clicked", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    await user.click(cardButton("Reading"));

    const dialog = screen.getByRole("dialog", { name: "Edit task" });
    expect(within(dialog).getByLabelText("Title")).toHaveValue("Reading");
  });

  it("adds a task straight into the column's status", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    await user.click(within(column("Underway")).getByRole("button", { name: "Add task to Underway" }));
    const dialog = screen.getByRole("dialog", { name: "New task" });
    expect(within(dialog).getByLabelText("Status")).toHaveValue("underway");

    await user.type(within(dialog).getByLabelText("Title"), "Slides");
    fireEvent.change(within(dialog).getByLabelText("Deadline"), { target: { value: "2026-12-09" } });
    await user.click(within(dialog).getByRole("button", { name: "Create task" }));

    expect(requests[0]).toMatchObject({ method: "POST", body: { title: "Slides", status: "underway", actualHours: 0 } });
    await waitFor(() => expect(columnCards("Underway")).toContain("Slides"));
  });
});

describe("BoardPage drag and drop", () => {
  it("changes the status at once when a card is dropped on another column", async () => {
    const patch = deferred();
    const requests = serveTasks({
      tasks: BOARD_TASKS,
      override: ({ method }) => (method === "PATCH" ? patch.promise : undefined),
    });
    await renderBoard();

    expect(dragTo("Poster", "Underway")).toBe(true);

    // Optimistic: already in the new column while the request is in flight.
    expect(columnCards("Underway")).toContain("Poster");
    expect(columnCards("Not started")).toEqual(["Essay"]);
    expect(requests).toEqual([{ method: "PATCH", path: "/api/tasks/b2/status", body: { status: "underway" } }]);

    patch.resolve(jsonResponse(200, { ...BOARD_TASKS[1], status: "underway" }));
    expect(await screen.findByText(`Moved "Poster" to Underway. ${WIP_WARNING}`)).toBeInTheDocument();
  });

  it("puts the card back with an error message when the server refuses", async () => {
    const patch = deferred();
    serveTasks({
      tasks: BOARD_TASKS,
      override: ({ method }) => (method === "PATCH" ? patch.promise : undefined),
    });
    await renderBoard();

    dragTo("Revision", "Underway");
    expect(columnCards("Underway")).toContain("Revision");

    patch.resolve(jsonResponse(500, { error: "Internal server error" }));

    await waitFor(() => expect(columnCards("Completed")).toEqual(["Revision"]));
    expect(columnCards("Underway")).not.toContain("Revision");
    expect(screen.getByRole("alert")).toHaveTextContent(
      'Could not update the status of "Revision", so it was changed back.'
    );
  });

  it("does nothing when a card is dropped back on its own column", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    await renderBoard();

    dragTo("Reading", "Underway");

    expect(requests).toEqual([]);
  });

  it("ignores things dragged in from outside the app", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    await renderBoard();

    const dataTransfer = fakeDataTransfer();
    dataTransfer.setData("text/plain", "hello");
    expect(fireEvent.dragOver(column("Completed"), { dataTransfer })).toBe(true);
    fireEvent.drop(column("Completed"), { dataTransfer });

    expect(requests).toEqual([]);
  });
});

describe("BoardPage move mode", () => {
  const announcement = () => screen.getAllByRole("status").find((el) => el.classList.contains("visually-hidden"));

  it("moves a card across columns with M, the arrow keys and Enter", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    act(() => cardButton("Poster").focus());
    await user.keyboard("m");

    expect(announcement()).toHaveTextContent(/^Moving "Poster" from Not started\. Choose a column with the left/);
    expect(column("Not started")).toHaveFocus();
    expect(within(column("Not started")).getByText("Where it is now")).toBeInTheDocument();

    await user.keyboard("{ArrowRight}");
    expect(column("Underway")).toHaveFocus();
    expect(within(column("Underway")).getByText("Move here (over your limit)")).toBeInTheDocument();
    expect(announcement()).toHaveTextContent("Underway. Moving it here makes 4 underway, over your limit of 3.");

    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(column("Completed")).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(requests).toEqual([{ method: "PATCH", path: "/api/tasks/b2/status", body: { status: "completed" } }]);
    expect(columnCards("Completed")).toContain("Poster");
    expect(cardButton("Poster")).toHaveFocus();
    expect(screen.queryByText(/Use the arrow keys and Enter/)).not.toBeInTheDocument();
    expect(await screen.findByText('Moved "Poster" to Completed.')).toBeInTheDocument();
  });

  it("cancels with Escape, returning focus to the card", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    act(() => cardButton("Reading").focus());
    await user.keyboard("m{ArrowLeft}");
    expect(column("Not started")).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(screen.queryByText(/Use the arrow keys and Enter/)).not.toBeInTheDocument();
    expect(announcement()).toHaveTextContent("Move cancelled.");
    expect(cardButton("Reading")).toHaveFocus();
    expect(requests).toEqual([]);
  });

  it("moves with the visible Move button and a column choice, for touch", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    await user.click(screen.getByRole("button", { name: "Move Lab report" }));
    // The banner offers the other two columns.
    expect(screen.queryByRole("button", { name: "To Underway" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "To Not started" }));

    expect(requests).toEqual([{ method: "PATCH", path: "/api/tasks/b3/status", body: { status: "not-started" } }]);
    expect(columnCards("Not started")).toEqual(["Lab report", "Essay", "Poster"]);
  });

  it("drops on a column clicked during move mode, even on a card in it", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    await user.click(screen.getByRole("button", { name: "Move Poster" }));
    await user.click(cardButton("Reading"));

    expect(requests).toEqual([{ method: "PATCH", path: "/api/tasks/b2/status", body: { status: "underway" } }]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("BoardPage search and filters", () => {
  it("applies the search and filters from the URL to every column", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    await renderBoard("/board?module=English");

    expect(columnCards("Not started")).toEqual(["Essay"]);
    expect(columnCards("Underway")).toEqual(["Reading"]);
    expect(columnCards("Completed")).toEqual([]);
    expect(within(column("Completed")).getByText("No matching tasks.")).toBeInTheDocument();
    expect(within(column("Underway")).getByText("1 of 3 tasks · 2 h left")).toBeInTheDocument();
    expect(screen.getByText("Showing 2 of 6 tasks, ordered by deadline in each column")).toBeInTheDocument();
  });

  it("filters as the user types a search", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    await user.type(screen.getByRole("searchbox", { name: "Search tasks" }), "lab");

    await waitFor(() => expect(columnCards("Underway")).toEqual(["Lab report"]));
    expect(columnCards("Not started")).toEqual([]);
  });

  it("folds away the columns the status filter leaves out, keeping them as targets", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user, location } = await renderBoard("/board?status=underway");

    expect(columnCards("Underway")).toEqual(["Lab report", "Reading", "Problem sheet"]);
    const notStarted = within(column("Not started"));
    expect(notStarted.getByText(/Hidden by your status filter\. 2 tasks match here\./)).toBeInTheDocument();
    expect(notStarted.queryByRole("list")).not.toBeInTheDocument();

    await user.click(notStarted.getByRole("button", { name: "Show not started tasks" }));

    expect(location()).toBe("/board?status=underway&status=not-started");
    expect(columnCards("Not started")).toEqual(["Essay", "Poster"]);
    expect(within(column("Completed")).getByText(/Hidden by your status filter/)).toBeInTheDocument();
  });

  it("folds away the completed column when completed tasks are hidden", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user, location } = await renderBoard("/board?completed=hide");

    const completed = within(column("Completed"));
    expect(completed.getByText(/Completed tasks are hidden\. 1 task matches here\./)).toBeInTheDocument();
    expect(columnCards("Underway")).toHaveLength(3);

    // A task moved into the folded column is saved, and the message says where it went.
    dragTo("Reading", "Completed");
    expect(await screen.findByText('Moved "Reading" to Completed. It is hidden by your current filters.')).toBeInTheDocument();

    await user.click(completed.getByRole("button", { name: "Show completed tasks" }));
    expect(location()).toBe("/board");
    expect(columnCards("Completed")).toEqual(["Revision", "Reading"]);
  });
});

describe("BoardPage work-in-progress limit", () => {
  it("warns in words when Underway goes over the limit, without blocking the move", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    expect(screen.queryByText(/consider finishing one first/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Move Essay" }));
    await user.click(screen.getByRole("button", { name: "To Underway" }));

    expect(columnCards("Underway")).toContain("Essay");
    expect(within(column("Underway")).getByText(WIP_WARNING)).toBeInTheDocument();
  });

  it("uses the limit the user sets, and remembers it", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    // The setting is in a popover opened from the Underway column's figures.
    const limitButton = within(column("Underway")).getByRole("button", { name: "Work-in-progress Limit: 3" });
    expect(limitButton).toHaveAttribute("aria-expanded", "false");
    await user.click(limitButton);
    expect(limitButton).toHaveAttribute("aria-expanded", "true");

    const input = within(column("Underway")).getByRole("spinbutton", { name: "Work-in-progress limit" });
    expect(input).toHaveValue(3);
    await user.clear(input);
    await user.type(input, "2");

    expect(within(column("Underway")).getByText("3 underway, your limit is 2: consider finishing one first.")).toBeInTheDocument();
    expect(limitButton).toHaveAccessibleName("Work-in-progress Limit: 2");
    expect(localStorage.getItem(wipLimitStorageKey("testuser"))).toBe("2");

    await user.clear(input);
    await user.type(input, "5");
    expect(screen.queryByText(/consider finishing one first/)).not.toBeInTheDocument();

    // Escape closes the popover and puts focus back on its button.
    await user.keyboard("{Escape}");
    expect(limitButton).toHaveAttribute("aria-expanded", "false");
    expect(limitButton).toHaveFocus();
  });

  it("starts from a limit saved earlier and ignores an invalid one", async () => {
    localStorage.setItem(wipLimitStorageKey("testuser"), "2");
    serveTasks({ tasks: BOARD_TASKS });
    const { unmount } = await renderBoard();
    expect(within(column("Underway")).getByRole("button", { name: "Work-in-progress Limit: 2" })).toBeInTheDocument();
    expect(screen.getByText("3 underway, your limit is 2: consider finishing one first.")).toBeInTheDocument();
    unmount();

    localStorage.setItem(wipLimitStorageKey("testuser"), "0");
    await renderBoard();
    expect(within(column("Underway")).getByRole("button", { name: "Work-in-progress Limit: 3" })).toBeInTheDocument();
  });
});

describe("BoardPage on a phone", () => {
  beforeEach(() => {
    vi.stubGlobal("matchMedia", (query) => ({
      matches: true,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }));
  });

  it("shows one column at a time, switched with a segmented control that gives every count", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    const switcher = within(screen.getByRole("group", { name: "Column to show" }));
    expect(switcher.getByRole("button", { name: "Not started 2 tasks" })).toHaveAttribute("aria-pressed", "true");
    expect(switcher.getByRole("button", { name: "Underway 3 tasks" })).toHaveAttribute("aria-pressed", "false");
    expect(switcher.getByRole("button", { name: "Completed 1 task" })).toBeInTheDocument();
    expect(screen.getAllByRole("region", { name: /^(Not started|Underway|Completed)$/ })).toHaveLength(1);
    expect(columnCards("Not started")).toEqual(["Essay", "Poster"]);

    await user.click(switcher.getByRole("button", { name: "Underway 3 tasks" }));

    expect(switcher.getByRole("button", { name: "Underway 3 tasks" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("region", { name: "Not started" })).not.toBeInTheDocument();
    expect(columnCards("Underway")).toEqual(["Lab report", "Reading", "Problem sheet"]);
  });

  it("moves a card with the Move button and shows the column it went to", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    await user.click(screen.getByRole("button", { name: "Move Poster" }));
    expect(screen.getByText(/Choose where to:/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "To Completed" }));

    expect(requests).toEqual([{ method: "PATCH", path: "/api/tasks/b2/status", body: { status: "completed" } }]);
    expect(screen.getByRole("button", { name: "Completed 2 tasks" })).toHaveAttribute("aria-pressed", "true");
    expect(columnCards("Completed")).toEqual(["Revision", "Poster"]);
    expect(cardButton("Poster")).toHaveFocus();
  });
});

describe("BoardPage accessibility", () => {
  it("has no axe violations, including the open work-in-progress setting and move mode", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();
    await expectNoAxeViolations();

    await user.click(screen.getByRole("button", { name: /^Work-in-progress Limit/ }));
    await expectNoAxeViolations();
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Move Essay" }));
    await expectNoAxeViolations();
  });
});
