import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BOARD_TASKS, cardButton, column, columnCards, renderBoard } from "../test/board";
import { renderTasksPage, serveTasks, task } from "../test/tasks";
import { expectNoAxeViolations } from "../test/axe";

// The completion prompt is app-wide; these tests reach it from the board and the task list.
// (The dashboard's route is covered in DashboardPage.test.jsx.) Today is Wednesday 2 December 2026.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 2, 10, 0));
});

const prompt = () => screen.queryByRole("region", { name: /is done\. How long did it take\?$/ });

const complete = async (user, title) => {
  await user.click(screen.getByRole("button", { name: `Move ${title}` }));
  await user.click(screen.getByRole("button", { name: "To Completed" }));
  await screen.findByText(`Moved "${title}" to Completed.`);
};

describe("CompletionHoursPrompt", () => {
  it("asks for the hours when a task is completed, and records the answer", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS, stateful: true });
    const { user } = await renderBoard();

    await complete(user, "Essay");

    const region = await screen.findByRole("region", { name: "“Essay” is done. How long did it take?" });
    expect(within(region).getByText(/You estimated 6 h and have not logged any time\./)).toBeInTheDocument();
    const input = within(region).getByLabelText("Actual hours");
    expect(input).toHaveFocus();
    expect(input).toHaveValue("");

    await user.type(input, "7.5{Enter}");

    expect(prompt()).not.toBeInTheDocument();
    expect(requests).toContainEqual({ method: "PUT", path: "/api/tasks/b1", body: { actualHours: 7.5 } });
    expect(await screen.findByText('Recorded 7.5 h on "Essay".')).toBeInTheDocument();
    expect(within(column("Completed")).getByText("7.5 h of 6 h logged")).toBeInTheDocument();
    // Focus goes back to where it was before the prompt took it: the moved card.
    expect(cardButton("Essay")).toHaveFocus();
  });

  it("starts from the hours already logged, selected so typing replaces them", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    await complete(user, "Lab report");

    const input = await screen.findByLabelText("Actual hours");
    expect(input).toHaveValue("1");
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 1]);
  });

  it("is skipped with Escape and does not ask again about the same task", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS, stateful: true });
    const { user } = await renderBoard();

    await complete(user, "Essay");
    await screen.findByLabelText("Actual hours");
    await user.keyboard("{Escape}");

    expect(prompt()).not.toBeInTheDocument();
    expect(cardButton("Essay")).toHaveFocus();

    // Undo the completion and redo it: no second question.
    await user.click(screen.getByRole("button", { name: "Move Essay" }));
    await user.click(screen.getByRole("button", { name: "To Underway" }));
    await screen.findByText(/^Moved "Essay" to Underway\./);
    await user.click(screen.getByRole("button", { name: "Move Essay" }));
    await user.click(screen.getByRole("button", { name: "To Completed" }));
    await waitFor(() => expect(screen.getAllByText('Moved "Essay" to Completed.')).toHaveLength(2));

    expect(prompt()).not.toBeInTheDocument();
    expect(requests.filter((request) => request.method === "PUT")).toEqual([]);
  });

  it("is skipped with one click on Skip", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    await complete(user, "Reading");
    await user.click(await screen.findByRole("button", { name: "Skip" }));

    expect(prompt()).not.toBeInTheDocument();
    expect(requests.filter((request) => request.method === "PUT")).toEqual([]);
  });

  it("does not appear when the hours already look final or there is no estimate", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    // 2.5 of 3 hours logged: close enough to be the real total.
    await complete(user, "Problem sheet");
    expect(prompt()).not.toBeInTheDocument();

    // No estimate, so the hours could not feed the accuracy figures.
    await complete(user, "Poster");
    expect(prompt()).not.toBeInTheDocument();
    expect(columnCards("Completed")).toEqual(["Revision", "Problem sheet", "Poster"]);
  });

  it("explains an invalid answer and keeps the question open", async () => {
    const requests = serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();

    await complete(user, "Essay");
    const input = await screen.findByLabelText("Actual hours");
    await user.type(input, "0");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Enter a number of hours above 0 and up to 1000")).toBeInTheDocument();
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(/Enter a number of hours above 0 and up to 1000$/);
    expect(input).toHaveFocus();
    expect(requests.filter((request) => request.method === "PUT")).toEqual([]);
  });

  it("also appears when a task is completed from the task list", async () => {
    const requests = serveTasks({
      tasks: [task({ _id: "t1", title: "Essay", deadline: "2026-12-04", estimatedHours: 4, actualHours: 1 })],
    });
    const { user } = await renderTasksPage();

    await user.selectOptions(screen.getByLabelText("Status of Essay"), "completed");

    const input = await screen.findByLabelText("Actual hours");
    expect(input).toHaveValue("1");
    await user.clear(input);
    await user.type(input, "3.5");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(requests).toContainEqual({ method: "PUT", path: "/api/tasks/t1", body: { actualHours: 3.5 } });
    expect(await screen.findByText('Recorded 3.5 h on "Essay".')).toBeInTheDocument();
  });

  it("does not appear when the edit form marks a task completed, since the form has its own hours field", async () => {
    serveTasks({
      tasks: [task({ _id: "t1", title: "Essay", deadline: "2026-12-04", estimatedHours: 4 })],
    });
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "Edit Essay" }));
    const dialog = screen.getByRole("dialog", { name: "Edit task" });
    await user.selectOptions(within(dialog).getByLabelText("Status"), "completed");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText('Changes to "Essay" saved.')).toBeInTheDocument();
    expect(prompt()).not.toBeInTheDocument();
  });
});

describe("CompletionHoursPrompt accessibility", () => {
  it("has no axe violations while asking", async () => {
    serveTasks({ tasks: BOARD_TASKS });
    const { user } = await renderBoard();
    await complete(user, "Essay");
    await screen.findByRole("region", { name: "“Essay” is done. How long did it take?" });
    await expectNoAxeViolations();
  });
});
