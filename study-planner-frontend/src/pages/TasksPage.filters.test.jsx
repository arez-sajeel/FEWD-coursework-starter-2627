import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cardNames, renderTasksPage, serveTasks } from "../test/tasks";

// Today is pinned to Saturday 28 November 2026. The fixtures are:
//   Essay       English    due 1 Dec   high    not started  (notes mention the "rubric")
//   Lab report  Chemistry  due 26 Nov  medium  underway     (overdue)
//   Revision    Maths      due 28 Nov  medium  completed
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 28, 10, 0));
});

const searchBox = () => screen.getByRole("searchbox", { name: "Search tasks" });
const summary = () => screen.getByText(/^(Showing \d+ of \d+ tasks?|\d+ tasks?)$/);
const openFilters = (user) => user.click(screen.getByRole("button", { name: /^Filters/ }));
const marks = (title) =>
  [...screen.getByRole("article", { name: title }).querySelectorAll("mark")].map((mark) => mark.textContent);

describe("TasksPage search", () => {
  it("narrows the list as you type, needing every word, and highlights the matches", async () => {
    serveTasks();
    const { user } = await renderTasksPage();
    expect(summary()).toHaveTextContent("3 tasks");
    expect(summary()).toHaveAttribute("role", "status");

    await user.type(searchBox(), "lab CHEM");

    await waitFor(() => expect(cardNames()).toEqual(["Lab report"]));
    expect(summary()).toHaveTextContent("Showing 1 of 3 tasks");
    expect(marks("Lab report")).toEqual(["Lab", "Chem"]);

    await user.type(searchBox(), " maths");
    await waitFor(() => expect(screen.queryByRole("list", { name: "Tasks" })).not.toBeInTheDocument());
  });

  it("explains a match in a field the card does not show", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await user.type(searchBox(), "rubric");

    await waitFor(() => expect(cardNames()).toEqual(["Essay"]));
    const essay = screen.getByRole("article", { name: "Essay" });
    expect(within(essay).getByText("Notes:")).toBeInTheDocument();
    expect(marks("Essay")).toEqual(["rubric"]);
  });

  it("focuses the search box when / is pressed, but not while typing in a field", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await user.keyboard("/");
    expect(searchBox()).toHaveFocus();
    expect(searchBox()).toHaveValue("");

    await user.click(screen.getByRole("button", { name: "New task" }));
    await user.type(screen.getByLabelText("Title"), "Part A/B");
    expect(screen.getByLabelText("Title")).toHaveValue("Part A/B");
  });
});

describe("TasksPage filters and chips", () => {
  it("applies a filter, shows it as a chip and removes it again", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await openFilters(user);
    await user.click(screen.getByRole("checkbox", { name: "Underway" }));

    await waitFor(() => expect(cardNames()).toEqual(["Lab report"]));
    expect(summary()).toHaveTextContent("Showing 1 of 3 tasks");
    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveAccessibleName("Filters 1 active");
    const chips = screen.getByRole("list", { name: "Active filters" });
    const chip = within(chips).getByRole("button", { name: "Remove filter: Status: Underway" });

    await user.click(chip);

    await waitFor(() => expect(cardNames()).toHaveLength(3));
    expect(screen.queryByRole("list", { name: "Active filters" })).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Underway" })).not.toBeChecked();
    // The chip that had focus is gone, and there is no other chip, so focus goes to search.
    expect(searchBox()).toHaveFocus();
  });

  it("moves focus to the next chip after a removal, and Clear all removes everything", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await openFilters(user);
    await user.click(screen.getByRole("checkbox", { name: "Underway" }));
    await user.click(screen.getByRole("checkbox", { name: "High" }));
    await user.type(searchBox(), "e");
    expect(await screen.findByRole("heading", { name: "No tasks match" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove filter: Status: Underway" }));
    expect(screen.getByRole("button", { name: "Remove filter: Priority: High" })).toHaveFocus();
    await waitFor(() => expect(cardNames()).toEqual(["Essay"]));

    await user.click(screen.getByRole("button", { name: "Clear all" }));
    await waitFor(() => expect(cardNames()).toHaveLength(3));
    expect(searchBox()).toHaveValue("");
    expect(searchBox()).toHaveFocus();
  });

  it("filters by a deadline preset and sorts", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await openFilters(user);
    await user.click(screen.getByRole("radio", { name: "Overdue" }));
    await waitFor(() => expect(cardNames()).toEqual(["Lab report"]));
    expect(screen.getByRole("button", { name: "Remove filter: Overdue" })).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Any time" }));
    await user.selectOptions(screen.getByLabelText("Sort by"), "newest");
    await waitFor(() => expect(cardNames()).toEqual(["Essay", "Lab report", "Revision (completed)"]));
  });

  it("rejects a custom range whose From date is after its To date", async () => {
    serveTasks();
    const { user, location } = await renderTasksPage();

    await openFilters(user);
    await user.click(screen.getByRole("radio", { name: "Custom range" }));
    await user.type(screen.getByLabelText("To"), "2026-11-27");
    await waitFor(() => expect(cardNames()).toEqual(["Lab report"]));
    expect(location()).toBe("/tasks?due=custom&to=2026-11-27");

    await user.type(screen.getByLabelText("From"), "2026-12-10");

    const to = screen.getByLabelText("To");
    expect(to).toBeInvalid();
    expect(to).toHaveAccessibleDescription("To date cannot be before the From date");
    // The illogical range is not applied: the list and the URL keep the last valid range.
    expect(cardNames()).toEqual(["Lab report"]);
    expect(location()).toBe("/tasks?due=custom&to=2026-11-27");
  });

  it("hides completed tasks on request", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("checkbox", { name: "Hide completed" }));

    await waitFor(() => expect(cardNames()).toEqual(["Lab report", "Essay"]));
    expect(summary()).toHaveTextContent("Showing 2 of 3 tasks");
  });
});

describe("TasksPage no results", () => {
  it("explains why nothing matches and offers to clear, unlike the no-tasks state", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await user.type(searchBox(), "zzz");

    expect(await screen.findByRole("heading", { name: "No tasks match" })).toBeInTheDocument();
    expect(screen.getByText("No tasks match “zzz”.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "No tasks yet" })).not.toBeInTheDocument();
    expect(summary()).toHaveTextContent("Showing 0 of 3 tasks");

    await user.click(screen.getByRole("button", { name: "Clear search and filters" }));

    await waitFor(() => expect(cardNames()).toHaveLength(3));
    expect(searchBox()).toHaveValue("");
    expect(searchBox()).toHaveFocus();
  });

  it("says when hidden completed tasks would match", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("checkbox", { name: "Hide completed" }));
    await user.type(searchBox(), "revision");

    expect(await screen.findByText(/completed tasks are hidden/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show completed tasks" }));
    await waitFor(() => expect(cardNames()).toEqual(["Revision (completed)"]));
  });
});

describe("TasksPage URL", () => {
  it("keeps a filtered view through a reload", async () => {
    serveTasks();
    const first = await renderTasksPage();

    await first.user.type(searchBox(), "report");
    await openFilters(first.user);
    await first.user.click(screen.getByRole("checkbox", { name: "Underway" }));
    await first.user.click(screen.getByRole("radio", { name: "Overdue" }));
    await first.user.selectOptions(screen.getByLabelText("Sort by"), "title");

    const url = first.location();
    expect(url).toBe("/tasks?q=report&status=underway&due=overdue&sort=title");

    // "Reload": throw the whole app away and start it again at the same URL.
    first.unmount();
    await renderTasksPage(url);

    await waitFor(() => expect(cardNames()).toEqual(["Lab report"]));
    expect(searchBox()).toHaveValue("report");
    expect(screen.getByRole("checkbox", { name: "Underway" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Overdue" })).toBeChecked();
    expect(screen.getByLabelText("Sort by")).toHaveValue("title");
    expect(marks("Lab report")).toEqual(["report"]);
  });

  it("ignores invalid or tampered values safely", async () => {
    serveTasks();
    await renderTasksPage(
      "/tasks?status=deleted&sort=__proto__&due=custom&from=2026-12-10&to=2026-12-01" +
        "&module=%3Cscript%3Ealert(1)%3C%2Fscript%3E&priority=urgent&completed=maybe"
    );

    expect(cardNames()).toEqual(["Lab report", "Essay", "Revision (completed)"]);
    expect(summary()).toHaveTextContent("3 tasks");
    expect(screen.queryByRole("list", { name: "Active filters" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Sort by")).toHaveValue("deadline");
  });

  it("makes one history entry per search, so Back undoes it in one step", async () => {
    serveTasks();
    const { user, location, back } = await renderTasksPage();

    await openFilters(user);
    await user.click(screen.getByRole("checkbox", { name: "Not started" }));
    await user.type(searchBox(), "essay");
    expect(location()).toBe("/tasks?q=essay&status=not-started");

    back();
    expect(location()).toBe("/tasks?status=not-started");
    expect(searchBox()).toHaveValue("");
    expect(screen.getByRole("checkbox", { name: "Not started" })).toBeChecked();

    back();
    expect(location()).toBe("/tasks");
    await waitFor(() => expect(cardNames()).toHaveLength(3));
  });
});

describe("TasksPage status change in a filtered view", () => {
  it("says when a task leaves the view and keeps keyboard focus on the page", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await openFilters(user);
    await user.click(screen.getByRole("checkbox", { name: "Not started" }));
    await waitFor(() => expect(cardNames()).toEqual(["Essay"]));

    await user.selectOptions(screen.getByLabelText("Status of Essay"), "underway");

    expect(await screen.findByText('"Essay" is now underway. It is hidden by your current filters.')).toBeInTheDocument();
    expect(summary()).toHaveTextContent("Showing 0 of 3 tasks");
    expect(summary()).toHaveFocus();
  });
});
