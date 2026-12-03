import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bell, openReminders, REMINDER_TASKS, renderWithReminders } from "../test/reminders";
import { otherTab } from "../test/sync";
import { task } from "../test/tasks";
import { expectNoAxeViolations } from "../test/axe";

// Today is pinned to Saturday 28 November 2026.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 28, 10, 0));
});

const groupItems = (panel, heading) => {
  const title = within(panel).getByRole("heading", { level: 3, name: heading });
  return within(title.nextElementSibling)
    .getAllByRole("link")
    .map((link) => link.textContent);
};

describe("ReminderCentre", () => {
  it("counts overdue tasks and tasks due today or tomorrow, leaving out completed ones", async () => {
    await renderWithReminders();
    expect(bell()).toHaveAccessibleName("Reminders, 3 tasks need attention");
    expect(bell()).toHaveAttribute("aria-expanded", "false");
  });

  it("lists them in groups, each with its module and deadline", async () => {
    const { user } = await renderWithReminders();
    const panel = await openReminders(user);

    expect(bell()).toHaveAttribute("aria-expanded", "true");
    expect(groupItems(panel, "Overdue (1)")).toEqual(["Lab reportChemistry · Thu 26 Nov"]);
    expect(groupItems(panel, "Due today (1)")).toEqual(["QuizMaths · Sat 28 Nov"]);
    expect(groupItems(panel, "Due tomorrow (1)")).toEqual(["EssayEnglish · Sun 29 Nov"]);
    expect(within(panel).queryByText("Revision")).not.toBeInTheDocument();
    expect(within(panel).queryByText("Poster")).not.toBeInTheDocument();
  });

  it("opens the task's edit dialog from its link, even from another page", async () => {
    const { user, location } = await renderWithReminders();
    const panel = await openReminders(user);

    await user.click(within(panel).getByRole("link", { name: /^Essay/ }));

    const dialog = await screen.findByRole("dialog", { name: "Edit task" });
    expect(within(dialog).getByLabelText("Title")).toHaveValue("Essay");
    expect(screen.queryByRole("region", { name: "Reminders" })).not.toBeInTheDocument();
    // The link's parameter is removed, so Back or a reload does not open it again.
    await waitFor(() => expect(location()).toBe("/tasks"));
  });

  it("says so when a linked task no longer exists", async () => {
    await renderWithReminders({ route: "/tasks?task=gone" });
    expect(await screen.findByText("That task could not be found. It may have been deleted.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("works from the keyboard and closes with Escape, returning focus to the bell", async () => {
    const { user } = await renderWithReminders();

    bell().focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("region", { name: "Reminders" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Reminders" })).not.toBeInTheDocument();
    expect(bell()).toHaveFocus();
  });

  it("closes when the user clicks elsewhere", async () => {
    const { user } = await renderWithReminders();
    await openReminders(user);

    await user.click(screen.getByRole("heading", { level: 1 }));

    expect(screen.queryByRole("region", { name: "Reminders" })).not.toBeInTheDocument();
  });

  it("updates when a task is completed in another tab", async () => {
    await renderWithReminders();

    await otherTab().send({ type: "upsert", task: { ...REMINDER_TASKS[1], status: "completed" } });

    expect(bell()).toHaveAccessibleName("Reminders, 2 tasks need attention");
  });

  it("says when nothing needs attention", async () => {
    const { user } = await renderWithReminders({ tasks: [task({ _id: "x", title: "Later", deadline: "2026-12-20" })] });
    expect(bell()).toHaveAccessibleName("Reminders");

    const panel = await openReminders(user);
    expect(within(panel).getByText("Nothing is overdue or due today or tomorrow.")).toBeInTheDocument();
  });
});

describe("ReminderCentre accessibility", () => {
  it("has no axe violations while open", async () => {
    const { user } = await renderWithReminders();
    await openReminders(user);
    await expectNoAxeViolations();
  });
});
