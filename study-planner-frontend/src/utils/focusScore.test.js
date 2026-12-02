import { describe, expect, it } from "vitest";
import { FOCUS_LIMIT, explainFocus, focusScore, rankFocusTasks } from "./focusScore";

const TODAY = "2026-12-02";

const task = (overrides) => ({
  _id: overrides.title,
  module: "M",
  priority: "medium",
  status: "not-started",
  estimatedHours: 0,
  actualHours: 0,
  ...overrides,
});

const points = (result) => Object.fromEntries(result.factors.map((factor) => [factor.key, factor.points]));

describe("focusScore", () => {
  it("adds up deadline, priority and hours left", () => {
    const result = focusScore(
      task({ title: "A", deadline: "2026-12-04", priority: "high", estimatedHours: 8, actualHours: 2 }),
      TODAY
    );
    // Due in 2 days: 3 x (14 - 2) = 36. High priority 20. 6 hours left 6.
    expect(points(result)).toEqual({ deadline: 36, priority: 20, hours: 6 });
    expect(result.total).toBe(62);
  });

  it("scores a deadline 14 or more days away as 0 for urgency", () => {
    expect(points(focusScore(task({ title: "A", deadline: "2026-12-16" }), TODAY)).deadline).toBe(0);
    expect(points(focusScore(task({ title: "A", deadline: "2027-03-01" }), TODAY)).deadline).toBe(0);
  });

  it("gives overdue tasks 100 plus 2 per day late, counting at most 14 days", () => {
    expect(points(focusScore(task({ title: "A", deadline: "2026-11-30" }), TODAY)).overdue).toBe(104);
    expect(points(focusScore(task({ title: "A", deadline: "2026-09-01" }), TODAY)).overdue).toBe(128);
  });

  it("caps the hours factor at 10, however big the task", () => {
    expect(points(focusScore(task({ title: "A", deadline: "2026-12-10", estimatedHours: 40 }), TODAY)).hours).toBe(10);
  });

  it("scores no estimate, and actual hours over the estimate, as 0 hours left", () => {
    const none = focusScore(task({ title: "A", deadline: "2026-12-10" }), TODAY);
    const over = focusScore(task({ title: "A", deadline: "2026-12-10", estimatedHours: 2, actualHours: 5 }), TODAY);
    expect(points(none).hours).toBe(0);
    expect(points(over).hours).toBe(0);
    expect(none.factors.find((f) => f.key === "hours").label).toBe("No time estimate");
    expect(over.factors.find((f) => f.key === "hours").label).toBe("Already over its time estimate");
  });

  it("treats an unknown priority as medium", () => {
    expect(points(focusScore(task({ title: "A", deadline: "2026-12-10", priority: "urgent" }), TODAY)).priority).toBe(10);
  });

  it("gives an underway task an 'already started' boost of 8", () => {
    const started = focusScore(task({ title: "A", deadline: "2026-12-10", status: "underway" }), TODAY);
    const notStarted = focusScore(task({ title: "A", deadline: "2026-12-10" }), TODAY);
    expect(points(started).started).toBe(8);
    expect(points(notStarted).started).toBeUndefined();
    expect(started.total - notStarted.total).toBe(8);
  });
});

describe("explainFocus", () => {
  const reason = (overrides) => explainFocus(focusScore(task(overrides), TODAY).factors);

  it("reads as plain words: priority, deadline, hours left", () => {
    expect(reason({ title: "A", deadline: "2026-12-04", priority: "high", estimatedHours: 6 })).toBe(
      "High priority, due in 2 days, about 6 hours left"
    );
  });

  it("leads with lateness for an overdue task", () => {
    expect(reason({ title: "A", deadline: "2026-11-30", priority: "low", estimatedHours: 1, actualHours: 0.5 })).toBe(
      "Overdue by 2 days, low priority, about 30 minutes left"
    );
  });

  it("mentions a missing estimate and a task that is already started", () => {
    expect(reason({ title: "A", deadline: "2026-12-02", status: "underway" })).toBe(
      "Medium priority, due today, no time estimate, already started"
    );
  });
});

describe("rankFocusTasks", () => {
  it("returns nothing for no tasks, or when every task is completed", () => {
    expect(rankFocusTasks([], TODAY)).toEqual([]);
    expect(rankFocusTasks([task({ title: "Done", deadline: "2026-12-03", status: "completed" })], TODAY)).toEqual([]);
  });

  it("puts every overdue task first, even against the highest-scoring task that is not overdue", () => {
    const ranked = rankFocusTasks(
      [
        task({ title: "Due today", deadline: "2026-12-02", priority: "high", estimatedHours: 20, status: "underway" }),
        task({ title: "Late", deadline: "2026-12-01", priority: "low" }),
      ],
      TODAY
    );
    expect(ranked.map((item) => item.task.title)).toEqual(["Late", "Due today"]);
    expect(ranked[1].score).toBe(80);
  });

  it("ranks an underway task above an otherwise identical not-started one", () => {
    const ranked = rankFocusTasks(
      [
        task({ title: "A not started", deadline: "2026-12-06" }),
        task({ title: "B underway", deadline: "2026-12-06", status: "underway" }),
      ],
      TODAY
    );
    expect(ranked.map((item) => item.task.title)).toEqual(["B underway", "A not started"]);
  });

  it("breaks an equal score by the earlier deadline", () => {
    const ranked = rankFocusTasks(
      [
        // Due in 5 days, high, 3 hours left: 27 + 20 + 3 = 50.
        task({ title: "Later deadline", deadline: "2026-12-07", priority: "high", estimatedHours: 3 }),
        // Due in 4 days, high, no estimate: 30 + 20 + 0 = 50.
        task({ title: "Earlier deadline", deadline: "2026-12-06", priority: "high" }),
      ],
      TODAY
    );
    expect(ranked.map((item) => item.score)).toEqual([50, 50]);
    expect(ranked[0].task.title).toBe("Earlier deadline");
  });

  it("breaks an equal score and deadline by title, ignoring case", () => {
    const ranked = rankFocusTasks(
      [
        task({ title: "Zebra", deadline: "2026-12-05", priority: "low", estimatedHours: 1 }),
        task({ title: "apple", deadline: "2026-12-05", priority: "low", estimatedHours: 1 }),
      ],
      TODAY
    );
    expect(ranked.map((item) => item.task.title)).toEqual(["apple", "Zebra"]);
  });

  it("returns at most five suggestions, each with its reason", () => {
    const many = Array.from({ length: 8 }, (_, i) => task({ title: `T${i}`, deadline: `2026-12-1${i}` }));
    const ranked = rankFocusTasks(many, TODAY);
    expect(ranked).toHaveLength(FOCUS_LIMIT);
    expect(ranked[0].reason).toBe("Medium priority, due in 8 days, no time estimate");
  });
});
