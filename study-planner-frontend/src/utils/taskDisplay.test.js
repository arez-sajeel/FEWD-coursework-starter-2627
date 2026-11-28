import { describe, expect, it } from "vitest";
import { deadlineStatus, moduleSuggestions } from "./taskDisplay";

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
