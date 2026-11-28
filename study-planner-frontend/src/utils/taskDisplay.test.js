import { describe, expect, it } from "vitest";
import { deadlineStatus, moduleSuggestions, sortByDeadline } from "./taskDisplay";

const TODAY = "2026-11-28";
const due = (deadline, status = "not-started") => ({ deadline, status });

describe("deadlineStatus", () => {
  it.each([
    ["2026-11-26", "Overdue by 2 days", "overdue"],
    ["2026-11-27", "Overdue by 1 day", "overdue"],
    ["2026-11-28", "Due today", "soon"],
    ["2026-11-29", "Due tomorrow", "soon"],
    ["2026-12-01", "Due in 3 days", "normal"],
    ["2027-11-28", "Due in 365 days", "normal"],
  ])("describes a deadline of %s as %j", (deadline, label, tone) => {
    expect(deadlineStatus(due(deadline), TODAY)).toEqual({ label, tone });
  });

  it("treats an underway task like any other open task", () => {
    expect(deadlineStatus(due("2026-11-20", "underway"), TODAY).label).toBe("Overdue by 8 days");
  });

  it("never calls a completed task overdue", () => {
    expect(deadlineStatus(due("2026-11-20", "completed"), TODAY)).toEqual({ label: null, tone: "done" });
  });
});

describe("sortByDeadline", () => {
  const task = (title, deadline, priority = "medium") => ({ title, deadline, priority });

  it("puts the nearest deadline first", () => {
    const tasks = [task("C", "2026-12-10"), task("A", "2026-11-01"), task("B", "2026-12-01")];
    expect(sortByDeadline(tasks).map((t) => t.title)).toEqual(["A", "B", "C"]);
  });

  it("breaks ties by priority, then title", () => {
    const tasks = [
      task("Zed", "2026-12-01", "low"),
      task("Beta", "2026-12-01", "high"),
      task("Alpha", "2026-12-01", "high"),
      task("Mid", "2026-12-01", "medium"),
    ];
    expect(sortByDeadline(tasks).map((t) => t.title)).toEqual(["Alpha", "Beta", "Mid", "Zed"]);
  });

  it("does not change the original array", () => {
    const tasks = [task("B", "2026-12-02"), task("A", "2026-12-01")];
    sortByDeadline(tasks);
    expect(tasks.map((t) => t.title)).toEqual(["B", "A"]);
  });
});

describe("moduleSuggestions", () => {
  it("lists each module once, trimmed and sorted, without blanks", () => {
    const tasks = [
      { module: "Web Development" },
      { module: "  Databases " },
      { module: "web development" },
      { module: "" },
      { module: "Algorithms" },
      {},
    ];
    expect(moduleSuggestions(tasks)).toEqual(["Algorithms", "Databases", "Web Development"]);
  });
});
