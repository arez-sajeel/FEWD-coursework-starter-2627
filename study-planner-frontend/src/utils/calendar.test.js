import { describe, expect, it } from "vitest";
import {
  addMonths,
  dateForKey,
  daysInMonth,
  describeDay,
  describeTaskChip,
  formatLongDate,
  formatMonthTitle,
  monthGrid,
  parseMonth,
  splitDayTasks,
  tasksActiveOn,
  tasksByDeadline,
  validateReschedule,
  weekSpans,
} from "./calendar";
import { daysBetween } from "./dates";

const task = (overrides) => ({
  _id: overrides.title,
  module: "General",
  priority: "medium",
  status: "not-started",
  startDate: null,
  ...overrides,
});

const dates = (grid) => grid.flat().map((day) => day.date);

describe("test time zone", () => {
  it("runs in UK time, so the clock-change cases below are real", () => {
    expect(new Date(2026, 0, 15).getTimezoneOffset()).toBe(0);
    expect(new Date(2026, 6, 15).getTimezoneOffset()).toBe(-60);
  });
});

describe("parseMonth", () => {
  it("accepts a YYYY-MM month", () => {
    expect(parseMonth("2026-12")).toBe("2026-12");
    expect(parseMonth("2027-01")).toBe("2027-01");
  });

  it.each(["2026-13", "2026-00", "2026-1", "26-12", "0026-12", "2026-12-01", "december", "", null, undefined])(
    "rejects %s",
    (value) => {
      expect(parseMonth(value)).toBeNull();
    }
  );
});

describe("addMonths and daysInMonth", () => {
  it("crosses year boundaries in both directions", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2026-06", -18)).toBe("2024-12");
  });

  it("knows month lengths and leap years", () => {
    expect(daysInMonth("2026-02")).toBe(28);
    expect(daysInMonth("2028-02")).toBe(29);
    expect(daysInMonth("2100-02")).toBe(28);
    expect(daysInMonth("2000-02")).toBe(29);
    expect(daysInMonth("2026-12")).toBe(31);
  });
});

describe("monthGrid", () => {
  it("starts each week on Monday and fills in the days around the month", () => {
    // 1 December 2026 is a Tuesday.
    const grid = monthGrid("2026-12");
    expect(grid).toHaveLength(5);
    expect(grid[0][0]).toEqual({ date: "2026-11-30", inMonth: false });
    expect(grid[0][1]).toEqual({ date: "2026-12-01", inMonth: true });
    expect(grid[4][6]).toEqual({ date: "2027-01-03", inMonth: false });
  });

  it("uses six rows when the month needs them", () => {
    // 1 November 2026 is a Sunday.
    const grid = monthGrid("2026-11");
    expect(grid).toHaveLength(6);
    expect(grid[0][0].date).toBe("2026-10-26");
    expect(grid[0][6].date).toBe("2026-11-01");
  });

  it("uses exactly four rows for a February that starts on a Monday", () => {
    const grid = monthGrid("2027-02");
    expect(grid).toHaveLength(4);
    expect(grid[0][0].date).toBe("2027-02-01");
    expect(grid[3][6].date).toBe("2027-02-28");
    expect(grid.flat().every((day) => day.inMonth)).toBe(true);
  });

  it("includes 29 February only in a leap year", () => {
    expect(dates(monthGrid("2028-02"))).toContain("2028-02-29");
    expect(dates(monthGrid("2100-02"))).not.toContain("2100-02-29");
  });

  it("crosses into the previous year for January", () => {
    expect(monthGrid("2027-01")[0][0].date).toBe("2026-12-28");
  });

  it.each([
    ["March (clocks go forward on the 29th)", "2026-03"],
    ["October (clocks go back on the 25th)", "2026-10"],
  ])("lists every day once and in order in %s", (_, month) => {
    const all = dates(monthGrid(month));
    expect(new Set(all).size).toBe(all.length);
    for (let i = 1; i < all.length; i += 1) expect(daysBetween(all[i - 1], all[i])).toBe(1);
    expect(all.filter((date) => date.startsWith(month))).toHaveLength(31);
  });
});

describe("formatting", () => {
  it("names months and days in UK English", () => {
    expect(formatMonthTitle("2026-12")).toBe("December 2026");
    expect(formatLongDate("2026-12-05", "2026-12-08")).toBe("Saturday 5 December");
    expect(formatLongDate("2027-01-04", "2026-12-08")).toBe("Monday 4 January 2027");
  });
});

describe("dateForKey", () => {
  it("moves by a day or a week", () => {
    expect(dateForKey("2026-12-31", "ArrowRight")).toBe("2027-01-01");
    expect(dateForKey("2026-12-01", "ArrowLeft")).toBe("2026-11-30");
    expect(dateForKey("2026-12-29", "ArrowDown")).toBe("2027-01-05");
    expect(dateForKey("2026-12-03", "ArrowUp")).toBe("2026-11-26");
  });

  it("goes to the start or end of the week (Monday to Sunday)", () => {
    expect(dateForKey("2026-12-10", "Home")).toBe("2026-12-07");
    expect(dateForKey("2026-12-10", "End")).toBe("2026-12-13");
    expect(dateForKey("2026-12-13", "Home")).toBe("2026-12-07");
  });

  it("keeps the day number when changing month, clamped to the month's length", () => {
    expect(dateForKey("2026-12-15", "PageDown")).toBe("2027-01-15");
    expect(dateForKey("2027-01-31", "PageDown")).toBe("2027-02-28");
    expect(dateForKey("2028-01-31", "PageDown")).toBe("2028-02-29");
    expect(dateForKey("2026-03-31", "PageUp")).toBe("2026-02-28");
  });

  it("ignores other keys", () => {
    expect(dateForKey("2026-12-10", "Enter")).toBeNull();
  });
});

describe("tasksByDeadline and splitDayTasks", () => {
  it("groups tasks by deadline, keeping their order", () => {
    const a = task({ title: "A", deadline: "2026-12-10" });
    const b = task({ title: "B", deadline: "2026-12-11" });
    const c = task({ title: "C", deadline: "2026-12-10" });
    const byDate = tasksByDeadline([a, b, c]);
    expect(byDate.get("2026-12-10")).toEqual([a, c]);
    expect(byDate.get("2026-12-11")).toEqual([b]);
  });

  it("shows up to three, otherwise two and the number left", () => {
    expect(splitDayTasks([1, 2, 3])).toEqual({ shown: [1, 2, 3], hiddenCount: 0 });
    expect(splitDayTasks([1, 2, 3, 4, 5])).toEqual({ shown: [1, 2], hiddenCount: 3 });
  });
});

describe("describeDay", () => {
  const today = "2026-12-08";

  it("names the day with its task count and how many are overdue", () => {
    const tasks = [
      task({ title: "A", deadline: "2026-12-05" }),
      task({ title: "B", deadline: "2026-12-05", status: "underway" }),
    ];
    expect(describeDay({ date: "2026-12-05", today, tasks })).toBe("Saturday 5 December, 2 tasks, 2 overdue");
  });

  it("marks today and counts completed tasks, which are never overdue", () => {
    const tasks = [task({ title: "A", deadline: today, status: "completed" })];
    expect(describeDay({ date: today, today, tasks })).toBe("Tuesday 8 December, today, 1 task, 1 completed");
  });

  it("says when a day has no tasks", () => {
    expect(describeDay({ date: "2026-12-20", today, tasks: [] })).toBe("Sunday 20 December, no tasks");
  });
});

describe("describeTaskChip", () => {
  it("includes priority, status, overdue and the start date", () => {
    const essay = task({ title: "Essay", priority: "high", deadline: "2026-12-05", startDate: "2026-12-01" });
    expect(describeTaskChip(essay, "2026-12-08")).toBe("Essay, high priority, not started, overdue, from Tue 1 Dec");
  });
});

describe("weekSpans", () => {
  const week = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"];

  it("cuts a span to the week and notes where it continues", () => {
    const long = task({ title: "Long", startDate: "2026-12-01", deadline: "2026-12-16" });
    const inside = task({ title: "Inside", startDate: "2026-12-08", deadline: "2026-12-10" });
    const { segments } = weekSpans(week, [long, inside]);
    expect(segments).toEqual([
      { task: long, startCol: 0, endCol: 6, continuesBefore: true, continuesAfter: true, lane: 0 },
      { task: inside, startCol: 1, endCol: 3, continuesBefore: false, continuesAfter: false, lane: 1 },
    ]);
  });

  it("reuses a lane once it is free and leaves out what does not fit", () => {
    const first = task({ title: "First", startDate: "2026-12-07", deadline: "2026-12-08" });
    const second = task({ title: "Second", startDate: "2026-12-07", deadline: "2026-12-12" });
    const third = task({ title: "Third", startDate: "2026-12-10", deadline: "2026-12-11" });
    const fourth = task({ title: "Fourth", startDate: "2026-12-10", deadline: "2026-12-13" });
    const { segments, laneCount } = weekSpans(week, [first, second, third, fourth]);
    expect(segments.map((s) => [s.task.title, s.lane])).toEqual([
      ["Second", 0],
      ["First", 1],
      ["Fourth", 1],
    ]);
    expect(laneCount).toBe(2);
  });

  it("ignores tasks without a span or outside the week", () => {
    const tasks = [
      task({ title: "No start", deadline: "2026-12-09" }),
      task({ title: "Same day", startDate: "2026-12-09", deadline: "2026-12-09" }),
      task({ title: "Earlier", startDate: "2026-11-20", deadline: "2026-12-06" }),
    ];
    expect(weekSpans(week, tasks)).toEqual({ segments: [], laneCount: 0 });
  });
});

describe("tasksActiveOn", () => {
  it("finds tasks started on or before the day and due after it", () => {
    const essay = task({ title: "Essay", startDate: "2026-12-01", deadline: "2026-12-10" });
    expect(tasksActiveOn([essay], "2026-12-01")).toEqual([essay]);
    expect(tasksActiveOn([essay], "2026-12-09")).toEqual([essay]);
    expect(tasksActiveOn([essay], "2026-12-10")).toEqual([]);
    expect(tasksActiveOn([essay], "2026-11-30")).toEqual([]);
  });
});

describe("validateReschedule", () => {
  const today = "2026-12-08";
  const essay = task({ title: "Essay", deadline: "2026-12-12", startDate: "2026-12-09" });

  it("allows today or a later day on or after the start date", () => {
    expect(validateReschedule(essay, "2026-12-20", today)).toBeNull();
    expect(validateReschedule(essay, "2026-12-09", today)).toBeNull();
  });

  it("refuses a day in the past", () => {
    expect(validateReschedule(essay, "2026-12-07", today)).toBe("Deadline cannot be in the past");
  });

  it("refuses a day before the start date", () => {
    expect(validateReschedule(essay, "2026-12-08", today)).toBe("Start date cannot be after the deadline");
  });

  it("lets an overdue task move to today but not to another past day", () => {
    const late = task({ title: "Late", deadline: "2026-12-03" });
    expect(validateReschedule(late, today, today)).toBeNull();
    expect(validateReschedule(late, "2026-12-04", today)).toBe("Deadline cannot be in the past");
  });

  it("treats dropping on the same day as no change", () => {
    const late = task({ title: "Late", deadline: "2026-12-03" });
    expect(validateReschedule(late, "2026-12-03", today)).toBeNull();
  });
});
