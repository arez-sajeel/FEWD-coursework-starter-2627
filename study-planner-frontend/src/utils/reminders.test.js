import { describe, expect, it } from "vitest";
import { markNotified, parseNotifiedLog, selectReminders, tasksToNotify } from "./reminders";

const TODAY = "2026-12-31";

const task = (id, deadline, overrides = {}) => ({
  _id: id,
  title: id,
  deadline,
  status: "not-started",
  priority: "medium",
  ...overrides,
});

const ids = (tasks) => tasks.map((t) => t._id);

describe("selectReminders", () => {
  const tasks = [
    task("old", "2026-12-01"),
    task("yesterday", "2026-12-30", { priority: "high" }),
    task("today-low", TODAY, { priority: "low" }),
    task("today-high", TODAY, { priority: "high" }),
    task("tomorrow", "2027-01-01"),
    task("later", "2027-01-02"),
    task("done-overdue", "2026-12-20", { status: "completed" }),
    task("done-today", TODAY, { status: "completed" }),
    task("bad-date", "2026-02-31"),
  ];

  it("groups overdue, today and tomorrow, across a year end", () => {
    const reminders = selectReminders(tasks, TODAY);
    expect(ids(reminders.overdue)).toEqual(["old", "yesterday"]);
    expect(ids(reminders.dueToday)).toEqual(["today-high", "today-low"]);
    expect(ids(reminders.dueTomorrow)).toEqual(["tomorrow"]);
    expect(reminders.count).toBe(5);
  });

  it("leaves out completed tasks and tasks without a real deadline", () => {
    const all = Object.values(selectReminders(tasks, TODAY)).filter(Array.isArray).flat();
    expect(ids(all)).not.toContain("done-overdue");
    expect(ids(all)).not.toContain("done-today");
    expect(ids(all)).not.toContain("bad-date");
  });

  it("is empty with nothing due", () => {
    expect(selectReminders([task("later", "2027-03-01")], TODAY)).toEqual({
      overdue: [],
      dueToday: [],
      dueTomorrow: [],
      count: 0,
    });
  });
});

describe("tasksToNotify", () => {
  const tasks = [
    task("overdue", "2026-12-30"),
    task("today", TODAY),
    task("tomorrow", "2027-01-01"),
    task("later", "2027-01-02"),
    task("done", TODAY, { status: "completed" }),
  ];

  it("picks open tasks due today or tomorrow", () => {
    expect(ids(tasksToNotify(tasks, TODAY, {}))).toEqual(["today", "tomorrow"]);
  });

  it("skips tasks already notified today", () => {
    expect(ids(tasksToNotify(tasks, TODAY, { today: TODAY }))).toEqual(["tomorrow"]);
  });

  it("notifies again on a new day", () => {
    expect(ids(tasksToNotify(tasks, "2027-01-01", { tomorrow: TODAY }))).toEqual(["tomorrow", "later"]);
  });
});

describe("markNotified", () => {
  it("adds today's ids and drops other days", () => {
    const log = { a: "2026-12-30", b: TODAY };
    expect(markNotified(log, ["c"], TODAY)).toEqual({ b: TODAY, c: TODAY });
    expect(log).toEqual({ a: "2026-12-30", b: TODAY });
  });

  it("de-duplicates: marking twice in a day keeps one entry", () => {
    const once = markNotified({}, ["a"], TODAY);
    expect(markNotified(once, ["a"], TODAY)).toEqual({ a: TODAY });
  });
});

describe("parseNotifiedLog", () => {
  it.each([[null], ["not json"], ["[]"], ["5"], ['"x"']])("treats %s as an empty log", (raw) => {
    expect(parseNotifiedLog(raw)).toEqual({});
  });

  it("keeps only entries with a real date", () => {
    expect(parseNotifiedLog(JSON.stringify({ a: TODAY, b: "yesterday", c: 3 }))).toEqual({ a: TODAY });
  });
});
