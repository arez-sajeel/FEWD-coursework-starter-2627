import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildCalendar } from "../utils/ics";
import { day, renderCalendar } from "../test/calendar";
import { TASKS, renderTasksPage, serveTasks } from "../test/tasks";
import { expectNoAxeViolations } from "../test/axe";

// Downloading tasks as an .ics file: all of them, the current view, or one task.
// Today is pinned to Saturday 28 November 2026.

const NOW = new Date(2026, 10, 28, 10, 0);
let downloads;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);

  // jsdom cannot create object URLs or follow a download link, so both are recorded instead.
  downloads = [];
  const blobs = new Map();
  URL.createObjectURL = vi.fn((blob) => {
    const url = `blob:test/${blobs.size}`;
    blobs.set(url, blob);
    return url;
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click() {
    downloads.push({ filename: this.download, blob: blobs.get(this.href) });
  });
});

afterEach(() => {
  delete URL.createObjectURL;
  delete URL.revokeObjectURL;
});

const openExport = async (user) => {
  await user.click(screen.getByRole("button", { name: "Export" }));
  return screen.getByRole("button", { name: "Export" }).parentElement;
};

const uids = (text) => [...text.matchAll(/^UID:(.+)$/gm)].map((match) => match[1].trim());

describe("calendar export", () => {
  it("downloads every task as a standard .ics file", async () => {
    serveTasks();
    const { user } = await renderTasksPage();
    const menu = await openExport(user);

    await user.click(within(menu).getByRole("button", { name: "All tasks (3 tasks)" }));

    expect(downloads).toHaveLength(1);
    const [{ filename, blob }] = downloads;
    expect(filename).toBe("study-planner-tasks.ics");
    expect(blob.type).toBe("text/calendar;charset=utf-8");
    expect(await blob.text()).toBe(buildCalendar(TASKS, { now: NOW }));
    expect(screen.getByText(/Downloaded 3 tasks as study-planner-tasks\.ics/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export" })).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test/0"));
  });

  it("downloads only the tasks the current filters show", async () => {
    serveTasks();
    const { user } = await renderTasksPage("/tasks?status=underway");
    const menu = await openExport(user);

    await user.click(within(menu).getByRole("button", { name: "Tasks in this view (1 task)" }));

    const [{ filename, blob }] = downloads;
    expect(filename).toBe("study-planner-view.ics");
    expect(uids(await blob.text())).toEqual(["t2@study-planner"]);
  });

  it("cannot export an empty view", async () => {
    serveTasks();
    const { user } = await renderTasksPage("/tasks?q=nothing-matches");
    const menu = await openExport(user);

    expect(within(menu).getByRole("button", { name: "Tasks in this view (0 tasks)" })).toBeDisabled();
  });

  it("closes with Escape, returning focus to the Export button", async () => {
    serveTasks();
    const { user } = await renderTasksPage();
    await openExport(user);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("button", { name: /^All tasks/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export" })).toHaveFocus();
  });

  it("adds a single task to a calendar from its card", async () => {
    serveTasks();
    const { user } = await renderTasksPage();

    await user.click(screen.getByRole("button", { name: "Add to calendar Essay" }));

    const [{ filename, blob }] = downloads;
    expect(filename).toBe("study-planner-essay.ics");
    const text = await blob.text();
    expect(uids(text)).toEqual(["t1@study-planner"]);
    expect(text).toContain("DTSTART;VALUE=DATE:20261201\r\nDTEND;VALUE=DATE:20261202\r\n");
    expect(screen.getByText(/Downloaded 1 task as study-planner-essay\.ics/)).toBeInTheDocument();
  });

  it("exports from the calendar view too", async () => {
    serveTasks();
    const { user } = await renderCalendar();
    expect(day("Saturday 28 November")).toBeInTheDocument();
    const menu = await openExport(user);

    await user.click(within(menu).getByRole("button", { name: /^All tasks/ }));

    expect(downloads[0].filename).toBe("study-planner-tasks.ics");
  });
});

describe("calendar export accessibility", () => {
  it("has no axe violations while the menu is open", async () => {
    serveTasks();
    const { user } = await renderTasksPage();
    await openExport(user);
    await expectNoAxeViolations();
  });
});
