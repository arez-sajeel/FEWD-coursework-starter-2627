import { describe, expect, it } from "vitest";
import { moduleProgress } from "./moduleProgress";

const task = (module, status = "not-started", estimatedHours = 0, actualHours = 0) => ({
  module,
  status,
  estimatedHours,
  actualHours,
});

describe("moduleProgress", () => {
  it("is empty when there are no tasks", () => {
    expect(moduleProgress([])).toEqual([]);
  });

  it("gives each module its completion percentage and hours, alphabetically", () => {
    const rows = moduleProgress([
      task("Maths", "completed", 3, 4),
      task("English", "underway", 5, 1.5),
      task("Maths", "not-started", 2, 0),
      task("Maths", "completed", 1, 0.5),
    ]);
    expect(rows).toEqual([
      {
        module: "English",
        total: 1,
        completed: 0,
        percent: 0,
        actualHours: 1.5,
        estimatedHours: 5,
        href: "/tasks?module=English",
      },
      {
        module: "Maths",
        total: 3,
        completed: 2,
        percent: 67,
        actualHours: 4.5,
        estimatedHours: 6,
        href: "/tasks?module=Maths",
      },
    ]);
  });

  it("groups module names that differ only in case or spaces, keeping the first spelling", () => {
    const rows = moduleProgress([task("Web Dev", "completed"), task(" web dev "), task("WEB DEV")]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ module: "Web Dev", total: 3, completed: 1, percent: 33 });
  });

  it("copes with tasks that have no hours at all", () => {
    const rows = moduleProgress([{ module: "Art", status: "completed" }]);
    expect(rows[0]).toMatchObject({ percent: 100, actualHours: 0, estimatedHours: 0 });
  });

  it("groups tasks with a blank module as 'No module', without a link", () => {
    const rows = moduleProgress([task(""), task("   ")]);
    expect(rows).toEqual([expect.objectContaining({ module: "No module", total: 2, href: null })]);
  });
});
