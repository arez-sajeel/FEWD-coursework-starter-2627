import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse } from "../test/helpers";
import { card, cardNames, renderTasksPage, serveTasks } from "../test/tasks";
import { expectNoAxeViolations } from "../test/axe";

// Today is pinned to Saturday 28 November 2026 so the deadline labels are predictable.
// Only Date is faked; user-event's own timers stay real.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 28, 10, 0));
});

describe("TasksPage list", () => {
  it("lists tasks nearest deadline first, completed ones last, with friendly relative deadlines", async () => {
    serveTasks();
    await renderTasksPage();

    expect(cardNames()).toEqual(["Lab report", "Essay", "Revision (completed)"]);
    expect(within(card("Lab report")).getByText("Overdue by 2 days")).toBeInTheDocument();
    expect(within(card("Essay")).getByText("Due in 3 days")).toBeInTheDocument();
    expect(within(card("Essay")).getByText("Tue 1 Dec")).toHaveAttribute("datetime", "2026-12-01");
    // A completed task is shown as done, not as due or overdue.
    expect(card("Revision (completed)")).toHaveAttribute("data-status", "completed");
    expect(within(card("Revision (completed)")).queryByText(/Due|Overdue/)).not.toBeInTheDocument();
  });

  it("shows an empty state whose button opens the form", async () => {
    serveTasks({ tasks: [] });
    const { user } = await renderTasksPage();

    expect(screen.getByRole("heading", { name: "No tasks yet" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create your first task" }));

    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveFocus();
  });

  it("changes a task's status straight from its card", async () => {
    const requests = serveTasks();
    const { user } = await renderTasksPage();

    await user.selectOptions(screen.getByLabelText("Status of Essay"), "completed");

    expect(requests).toContainEqual({ method: "PATCH", path: "/api/tasks/t1/status", body: { status: "completed" } });
    expect(await screen.findByRole("article", { name: "Essay (completed)" })).toHaveAttribute(
      "data-status",
      "completed"
    );
  });
});

describe("TasksPage create and edit", () => {
  it("creates a task, which then appears in the list in deadline order", async () => {
    const requests = serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "New task" }));
    const dialog = screen.getByRole("dialog", { name: "New task" });
    await user.type(within(dialog).getByLabelText("Title"), "Group project");
    await user.type(within(dialog).getByLabelText("Module"), "Web Development");
    await user.type(within(dialog).getByLabelText("Deadline"), "2026-11-30");
    await user.type(within(dialog).getByLabelText("Tags"), "team, react,");
    await user.click(within(dialog).getByRole("button", { name: "Create task" }));

    expect(await screen.findByText('Task "Group project" created.')).toBeInTheDocument();
    expect(requests).toEqual([
      {
        method: "POST",
        path: "/api/tasks",
        body: {
          title: "Group project",
          module: "Web Development",
          description: "",
          deadline: "2026-11-30",
          startDate: null,
          priority: "medium",
          estimatedHours: 0,
          tags: ["team", "react"],
          notes: "",
        },
      },
    ]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cardNames()).toEqual(["Lab report", "Group project", "Essay", "Revision (completed)"]);
    expect(within(card("Group project")).getByText("Due in 2 days")).toBeInTheDocument();
  });

  it("stops a create with invalid dates before sending anything", async () => {
    const requests = serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "New task" }));
    await user.type(screen.getByLabelText("Title"), "Old news");
    await user.type(screen.getByLabelText("Deadline"), "2026-11-27");
    await user.click(screen.getByRole("button", { name: "Create task" }));

    expect(screen.getByLabelText("Deadline")).toHaveAccessibleDescription("Deadline cannot be in the past");
    expect(screen.getByLabelText("Deadline")).toHaveFocus();
    expect(requests).toEqual([]);
  });

  it("edits a task from its card", async () => {
    const requests = serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "Edit Essay" }));
    const dialog = screen.getByRole("dialog", { name: "Edit task" });
    const title = within(dialog).getByLabelText("Title");
    expect(title).toHaveValue("Essay");
    expect(within(dialog).getByLabelText("Deadline")).toHaveValue("2026-12-01");
    expect(within(dialog).getByLabelText("Status")).toHaveValue("not-started");

    await user.clear(title);
    await user.type(title, "Final essay");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText('Changes to "Final essay" saved.')).toBeInTheDocument();
    expect(requests).toHaveLength(1);
    // Only the changed field is sent, so fields changed on another device meanwhile are kept.
    expect(requests[0]).toEqual({ method: "PUT", path: "/api/tasks/t1", body: { title: "Final essay" } });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cardNames()).toContain("Final essay");
    expect(cardNames()).not.toContain("Essay");
  });

  it("lets an overdue task be edited without sending its past deadline", async () => {
    const requests = serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "Edit Lab report" }));
    await user.type(screen.getByLabelText("Notes"), "Ask about the method");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText('Changes to "Lab report" saved.')).toBeInTheDocument();
    expect(requests[0].body).toEqual({ notes: "Ask about the method" });
  });

  it("shows a server field error on the matching field and keeps the form open", async () => {
    serveTasks({
      override: ({ method }) =>
        method === "POST"
          ? jsonResponse(400, {
              error: "deadline cannot be in the past",
              details: { deadline: "deadline cannot be in the past" },
            })
          : undefined,
    });
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "New task" }));
    await user.type(screen.getByLabelText("Title"), "Essay plan");
    await user.type(screen.getByLabelText("Deadline"), "2026-11-28");
    await user.click(screen.getByRole("button", { name: "Create task" }));

    const deadline = screen.getByLabelText("Deadline");
    await waitFor(() => expect(deadline).toHaveAccessibleDescription("Deadline cannot be in the past"));
    expect(deadline).toBeInvalid();
    expect(deadline).toHaveFocus();
    expect(screen.getByLabelText("Title")).not.toBeInvalid();
    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create task" })).toBeEnabled();
  });
});

describe("TasksPage closing the form", () => {
  it("closes an untouched form on Escape without asking", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "New task" }));
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New task" })).toHaveFocus();
  });

  it("asks before discarding unsaved changes", async () => {
    const requests = serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "New task" }));
    await user.type(screen.getByLabelText("Title"), "Draft");

    // Escape asks first; "Keep editing" goes back with the text intact.
    await user.keyboard("{Escape}");
    const prompt = screen.getByRole("alertdialog", { name: "Discard changes?" });
    expect(within(prompt).getByRole("button", { name: "Keep editing" })).toHaveFocus();
    await user.click(within(prompt).getByRole("button", { name: "Keep editing" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveValue("Draft");

    // Escape inside the prompt closes only the prompt.
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "New task" })).toBeInTheDocument();

    // Cancel asks too; "Discard" closes the form without saving.
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(requests).toEqual([]);
  });
});

describe("TasksPage delete", () => {
  it("asks for confirmation, deletes on confirm and shows a success toast", async () => {
    const requests = serveTasks();
    const { user } = await renderTasksPage();

    // Cancelling keeps the task and sends nothing.
    await user.click(screen.getByRole("button", { name: "Delete Lab report" }));
    let prompt = screen.getByRole("alertdialog", { name: "Delete this task?" });
    expect(prompt).toHaveAccessibleDescription(/Lab report.*cannot be undone/);
    await user.click(within(prompt).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(cardNames()).toContain("Lab report");
    expect(requests).toEqual([]);

    // Confirming deletes it.
    await user.click(screen.getByRole("button", { name: "Delete Lab report" }));
    prompt = screen.getByRole("alertdialog", { name: "Delete this task?" });
    await user.click(within(prompt).getByRole("button", { name: "Delete" }));

    expect(await screen.findByText('Task "Lab report" deleted.')).toBeInTheDocument();
    expect(requests).toEqual([{ method: "DELETE", path: "/api/tasks/t2", body: undefined }]);
    expect(cardNames()).toEqual(["Essay", "Revision (completed)"]);
    // The card's button is gone, so focus moves somewhere sensible.
    await waitFor(() => expect(screen.getByRole("button", { name: "New task" })).toHaveFocus());
  });
});

describe("TasksPage accessibility", () => {
  it("has no axe violations in the list, the task form and the delete confirmation", async () => {
    serveTasks();
    const { user } = await renderTasksPage();
    await expectNoAxeViolations();

    await user.click(screen.getByRole("button", { name: "New task" }));
    screen.getByRole("dialog", { name: "New task" });
    await expectNoAxeViolations();
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: "Delete Lab report" }));
    screen.getByRole("alertdialog", { name: "Delete this task?" });
    await expectNoAxeViolations();
  });

  it("has no axe violations in its empty states", async () => {
    serveTasks({ tasks: [] });
    await renderTasksPage();
    await expectNoAxeViolations();
  });
});
