import { describe, expect, it } from "vitest";
import { completionRate, summarise, tasksLink, viewCriteria } from "./dashboardSummary";

const TODAY = "2026-12-02";

const task = (id, deadline, status = "not-started") => ({ _id: id, title: id, module: "M", deadline, status });

const TASKS = [
  task("late", "2026-11-30"),
  task("late-but-done", "2026-11-29", "completed"),
  task("today", "2026-12-02", "underway"),
  task("today-done", "2026-12-02", "completed"),
  task("in-6-days", "2026-12-08"),
  task("in-7-days", "2026-12-09"),
];

const byId = (views) => Object.fromEntries(views.map((view) => [view.id, view]));

describe("summarise", () => {
  it("counts unfinished tasks that are overdue, due today and due in the next 7 days", () => {
    const { views } = summarise(TASKS, TODAY);
    expect(byId(views).overdue.count).toBe(1);
    expect(byId(views).today.count).toBe(1);
    // Today up to 6 days ahead, the same range as the Tasks page's "Next 7 days" filter.
    expect(byId(views).week.count).toBe(2);
  });

  it("links each count to the Tasks page filtered the same way", () => {
    const { views, completedHref } = summarise(TASKS, TODAY);
    expect(byId(views).overdue.href).toBe("/tasks?due=overdue");
    expect(byId(views).today.href).toBe("/tasks?due=today&completed=hide");
    expect(byId(views).week.href).toBe("/tasks?due=week&completed=hide");
    expect(completedHref).toBe("/tasks?status=completed");
  });

  it("gives zero counts and no completion rate when there are no tasks", () => {
    const { views, completion } = summarise([], TODAY);
    expect(views.map((view) => view.count)).toEqual([0, 0, 0]);
    expect(completion).toBeNull();
  });
});

describe("completionRate", () => {
  it("is the share of all tasks that are completed, as a whole percentage", () => {
    expect(completionRate(TASKS)).toEqual({ completed: 2, total: 6, percent: 33 });
  });

  it("is null for no tasks rather than dividing by zero", () => {
    expect(completionRate([])).toBeNull();
  });
});

describe("tasksLink", () => {
  it("is plain /tasks for the default view and encodes module names", () => {
    expect(tasksLink(viewCriteria({}))).toBe("/tasks");
    expect(tasksLink(viewCriteria({ modules: ["Web & Design"] }))).toBe("/tasks?module=Web+%26+Design");
  });
});
