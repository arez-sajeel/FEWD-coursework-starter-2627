import { describe, expect, it } from "vitest";
import {
  DEFAULT_CRITERIA,
  clearFilters,
  countPanelFilters,
  deadlineRange,
  describeNoResults,
  filterChips,
  filterTasks,
  hasActiveFilters,
  matchesCriteria,
  normalizeCriteria,
  restrictToModules,
  setHideCompleted,
  sortTasks,
  validateDateRange,
} from "./taskFilters";

const TODAY = "2026-11-28";

const criteria = (overrides) => ({ ...DEFAULT_CRITERIA, ...overrides });

const task = (title, overrides = {}) => ({
  _id: title,
  title,
  module: "General",
  deadline: "2026-12-01",
  priority: "medium",
  status: "not-started",
  ...overrides,
});

const titles = (tasks) => tasks.map((t) => t.title);

describe("deadlineRange", () => {
  it("is null without a deadline filter", () => {
    expect(deadlineRange(criteria(), TODAY)).toBeNull();
    expect(deadlineRange(criteria({ due: "custom" }), TODAY)).toBeNull();
  });

  it.each([
    ["overdue", { from: "", to: "2026-11-27" }],
    ["today", { from: "2026-11-28", to: "2026-11-28" }],
    // Today plus the next 6 days, across the end of November.
    ["week", { from: "2026-11-28", to: "2026-12-04" }],
    ["month", { from: "2026-11-01", to: "2026-11-30" }],
  ])("turns %s into a range around 28 Nov", (due, range) => {
    expect(deadlineRange(criteria({ due }), TODAY)).toEqual(range);
  });

  it("crosses the end of the year", () => {
    expect(deadlineRange(criteria({ due: "week" }), "2026-12-29")).toEqual({ from: "2026-12-29", to: "2027-01-04" });
    expect(deadlineRange(criteria({ due: "overdue" }), "2027-01-01").to).toBe("2026-12-31");
    expect(deadlineRange(criteria({ due: "month" }), "2026-12-31")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("knows February's length in leap and normal years", () => {
    expect(deadlineRange(criteria({ due: "month" }), "2028-02-10").to).toBe("2028-02-29");
    expect(deadlineRange(criteria({ due: "month" }), "2027-02-10").to).toBe("2027-02-28");
    expect(deadlineRange(criteria({ due: "week" }), "2028-02-27").to).toBe("2028-03-04");
  });

  it("passes a custom range through, open at either end", () => {
    expect(deadlineRange(criteria({ due: "custom", from: "2026-12-01" }), TODAY)).toEqual({ from: "2026-12-01", to: "" });
    expect(deadlineRange(criteria({ due: "custom", to: "2026-12-01" }), TODAY)).toEqual({ from: "", to: "2026-12-01" });
  });
});

describe("validateDateRange", () => {
  it("accepts an empty, open-ended or one-day range", () => {
    expect(validateDateRange({})).toEqual({});
    expect(validateDateRange({ from: "2026-12-01" })).toEqual({});
    expect(validateDateRange({ to: "2026-12-01" })).toEqual({});
    expect(validateDateRange({ from: "2026-12-01", to: "2026-12-01" })).toEqual({});
  });

  it("rejects a From date after the To date, on the To field", () => {
    expect(validateDateRange({ from: "2026-12-10", to: "2026-12-01" })).toEqual({
      to: "To date cannot be before the From date",
    });
  });

  it("rejects dates that do not exist", () => {
    expect(validateDateRange({ from: "2026-02-31", to: "2026-03-01" })).toEqual({ from: "Enter a real date" });
    expect(validateDateRange({ to: "2026-13-01" })).toEqual({ to: "Enter a real date" });
  });
});

describe("filterTasks", () => {
  const tasks = [
    task("Essay", { module: "English", priority: "high", deadline: "2026-12-01" }),
    task("Lab report", { module: "Chemistry", status: "underway", deadline: "2026-11-26" }),
    task("Revision", { module: "Maths", status: "completed", deadline: "2026-11-28", priority: "low" }),
    task("Old quiz", { module: "maths", status: "completed", deadline: "2026-11-20" }),
    task("Project", { module: "English", deadline: "2026-12-20", priority: "low" }),
  ];
  const filter = (overrides, today = TODAY) => titles(filterTasks(tasks, criteria(overrides), today));

  it("keeps everything with default criteria", () => {
    expect(filter({})).toHaveLength(tasks.length);
  });

  it("matches any selected value within a group", () => {
    expect(filter({ statuses: ["underway", "completed"] })).toEqual(["Lab report", "Revision", "Old quiz"]);
    expect(filter({ priorities: ["high", "low"] })).toEqual(["Essay", "Revision", "Project"]);
  });

  it("requires every group to match", () => {
    expect(filter({ modules: ["English"], priorities: ["low"] })).toEqual(["Project"]);
    expect(filter({ modules: ["English"], priorities: ["low"], q: "essay" })).toEqual([]);
  });

  it("matches modules regardless of case or spaces", () => {
    expect(filter({ modules: [" MATHS "] })).toEqual(["Revision", "Old quiz"]);
  });

  it("does not count completed tasks as overdue", () => {
    expect(filter({ due: "overdue" })).toEqual(["Lab report"]);
  });

  it("applies the date presets", () => {
    expect(filter({ due: "today" })).toEqual(["Revision"]);
    expect(filter({ due: "week" })).toEqual(["Essay", "Revision"]);
    expect(filter({ due: "month" })).toEqual(["Lab report", "Revision", "Old quiz"]);
  });

  it("applies an inclusive custom range, open at either end", () => {
    expect(filter({ due: "custom", from: "2026-11-26", to: "2026-12-01" })).toEqual(["Essay", "Lab report", "Revision"]);
    expect(filter({ due: "custom", from: "2026-12-01" })).toEqual(["Essay", "Project"]);
    expect(filter({ due: "custom", to: "2026-11-26" })).toEqual(["Lab report", "Old quiz"]);
  });

  it("hides completed tasks when asked", () => {
    expect(filter({ hideCompleted: true })).toEqual(["Essay", "Lab report", "Project"]);
  });

  it("searches with every word required", () => {
    expect(filter({ q: "lab chem" })).toEqual(["Lab report"]);
    expect(filter({ q: "english essay" })).toEqual(["Essay"]);
  });

  it("checks a single task the same way", () => {
    expect(matchesCriteria(tasks[0], criteria({ statuses: ["completed"] }), TODAY)).toBe(false);
    expect(matchesCriteria({ ...tasks[0], status: "completed" }, criteria({ statuses: ["completed"] }), TODAY)).toBe(true);
  });
});

describe("sortTasks", () => {
  const a = task("Alpha", { deadline: "2026-12-05", priority: "low", createdAt: "2026-11-01T09:00:00.000Z" });
  const b = task("beta", { deadline: "2026-12-01", priority: "high", createdAt: "2026-11-20T09:00:00.000Z" });
  const c = task("Gamma", { deadline: "2026-12-03", priority: "medium" });
  const done = task("Done", { deadline: "2026-11-01", priority: "high", status: "completed", createdAt: "2026-11-27T09:00:00.000Z" });
  const tasks = [a, done, c, b];

  it.each([
    ["deadline", ["beta", "Gamma", "Alpha", "Done"]],
    ["priority", ["beta", "Gamma", "Alpha", "Done"]],
    ["newest", ["beta", "Alpha", "Gamma", "Done"]],
    ["title", ["Alpha", "beta", "Gamma", "Done"]],
  ])("sorts by %s with completed tasks last", (sort, expected) => {
    expect(titles(sortTasks(tasks, sort))).toEqual(expected);
  });

  it("uses deadline order for an unknown sort", () => {
    expect(titles(sortTasks(tasks, "__proto__"))).toEqual(["beta", "Gamma", "Alpha", "Done"]);
  });

  it("breaks deadline ties by priority, then title", () => {
    const sameDay = [
      task("Zed", { priority: "low" }),
      task("Beta", { priority: "high" }),
      task("Alpha", { priority: "high" }),
      task("Mid"),
    ];
    expect(titles(sortTasks(sameDay))).toEqual(["Alpha", "Beta", "Mid", "Zed"]);
  });

  it("orders titles naturally", () => {
    expect(titles(sortTasks([task("Lab 10"), task("Lab 2")], "title"))).toEqual(["Lab 2", "Lab 10"]);
  });

  it("does not change the original array", () => {
    sortTasks(tasks, "title");
    expect(titles(tasks)).toEqual(["Alpha", "Done", "Gamma", "beta"]);
  });
});

describe("completed tasks and the status filter", () => {
  it("hiding completed tasks removes Completed from the status filter", () => {
    expect(setHideCompleted(criteria({ statuses: ["underway", "completed"] }), true)).toMatchObject({
      hideCompleted: true,
      statuses: ["underway"],
    });
  });

  it("filtering for Completed shows completed tasks again", () => {
    expect(normalizeCriteria(criteria({ hideCompleted: true, statuses: ["completed"] })).hideCompleted).toBe(false);
    const unchanged = criteria({ hideCompleted: true, statuses: ["underway"] });
    expect(normalizeCriteria(unchanged)).toBe(unchanged);
  });
});

describe("restrictToModules", () => {
  it("keeps known modules in their stored spelling and drops the rest", () => {
    const result = restrictToModules(criteria({ modules: ["maths", "Nope", "MATHS", "English"] }), ["English", "Maths"]);
    expect(result.modules).toEqual(["Maths", "English"]);
  });

  it("returns the same object when nothing changes", () => {
    const original = criteria({ modules: ["Maths"] });
    expect(restrictToModules(original, ["Maths"])).toBe(original);
  });
});

describe("filterChips", () => {
  const active = criteria({
    q: "  essay ",
    modules: ["English"],
    statuses: ["underway"],
    priorities: ["high"],
    due: "week",
  });

  it("labels every active search and filter value", () => {
    expect(filterChips(active, TODAY).map((chip) => chip.label)).toEqual([
      "Search: “essay”",
      "Module: English",
      "Status: Underway",
      "Priority: High",
      "Due in the next 7 days",
    ]);
  });

  it("removes only its own value", () => {
    const chips = filterChips(criteria({ statuses: ["underway", "completed"], due: "today" }), TODAY);
    expect(chips[0].remove(criteria({ statuses: ["underway", "completed"] })).statuses).toEqual(["completed"]);
    expect(chips.at(-1).remove(criteria({ due: "custom", from: "2026-12-01" }))).toMatchObject({ due: "", from: "", to: "" });
  });

  it("describes custom ranges", () => {
    const label = (from, to) => filterChips(criteria({ due: "custom", from, to }), TODAY)[0].label;
    expect(label("2026-12-01", "2026-12-15")).toBe("Due Tue 1 Dec – Tue 15 Dec");
    expect(label("2026-12-01", "")).toBe("Due from Tue 1 Dec");
    expect(label("", "2026-12-15")).toBe("Due by Tue 15 Dec");
    expect(filterChips(criteria({ due: "custom" }), TODAY)).toEqual([]);
  });

  it("has no chips for the sort or the completed setting", () => {
    expect(filterChips(criteria({ sort: "title", hideCompleted: true }), TODAY)).toEqual([]);
  });
});

describe("counting and clearing", () => {
  it("counts the filter panel's values, not the search", () => {
    expect(countPanelFilters(criteria({ q: "x", modules: ["A", "B"], statuses: ["underway"], due: "today" }))).toBe(4);
    expect(countPanelFilters(criteria({ due: "custom" }))).toBe(0);
  });

  it("knows when anything is filtered", () => {
    expect(hasActiveFilters(criteria())).toBe(false);
    expect(hasActiveFilters(criteria({ q: "   " }))).toBe(false);
    expect(hasActiveFilters(criteria({ q: "a" }))).toBe(true);
    expect(hasActiveFilters(criteria({ priorities: ["low"] }))).toBe(true);
  });

  it("clears search and filters but keeps the sort and completed setting", () => {
    const cleared = clearFilters(criteria({ q: "a", modules: ["A"], due: "today", sort: "title", hideCompleted: true }));
    expect(cleared).toEqual(criteria({ sort: "title", hideCompleted: true }));
  });
});

describe("describeNoResults", () => {
  it.each([
    [{ q: "zzz" }, "No tasks match “zzz”."],
    [{ statuses: ["completed"], modules: ["Maths"] }, "No tasks match these filters: Module: Maths and Status: Completed."],
    [{ q: "zzz", due: "overdue" }, "No tasks match “zzz” with these filters: Overdue."],
  ])("explains %j", (overrides, message) => {
    expect(describeNoResults(criteria(overrides), TODAY)).toBe(message);
  });
});
