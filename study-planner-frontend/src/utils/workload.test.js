import { describe, expect, it } from "vitest";
import { DEFAULT_CAPACITY, describeWorkload, parseCapacity, workloadForecast } from "./workload";

// Wednesday 2 December 2026.
const TODAY = "2026-12-02";

const task = (overrides) => ({
  _id: overrides.title,
  module: "M",
  status: "not-started",
  startDate: null,
  estimatedHours: 0,
  actualHours: 0,
  ...overrides,
});

// { date: hours } for the days that have any work.
const busyDays = (forecast) =>
  Object.fromEntries(forecast.days.filter((day) => day.hours > 0).map((day) => [day.date, day.hours]));

describe("workloadForecast", () => {
  it("has 14 empty days and nothing to report when there are no tasks", () => {
    const forecast = workloadForecast([], TODAY);
    expect(forecast.days).toHaveLength(14);
    expect(forecast.days[0].date).toBe(TODAY);
    expect(forecast.days[13].date).toBe("2026-12-15");
    expect(forecast.total).toBe(0);
    expect(forecast.busiest).toBeNull();
    expect(forecast.overloadedCount).toBe(0);
  });

  it("spreads a task with no start date evenly from today to its deadline", () => {
    const forecast = workloadForecast([task({ title: "A", deadline: "2026-12-04", estimatedHours: 6 })], TODAY);
    expect(busyDays(forecast)).toEqual({ "2026-12-02": 2, "2026-12-03": 2, "2026-12-04": 2 });
    expect(forecast.days[0].items).toEqual([{ id: "A", title: "A", hours: 2 }]);
  });

  it("only spreads the hours not yet spent", () => {
    const forecast = workloadForecast(
      [task({ title: "A", deadline: "2026-12-03", estimatedHours: 5, actualHours: 3 })],
      TODAY
    );
    expect(busyDays(forecast)).toEqual({ "2026-12-02": 1, "2026-12-03": 1 });
  });

  it("starts from today when the start date has passed", () => {
    const forecast = workloadForecast(
      [task({ title: "A", startDate: "2026-11-20", deadline: "2026-12-03", estimatedHours: 4 })],
      TODAY
    );
    expect(busyDays(forecast)).toEqual({ "2026-12-02": 2, "2026-12-03": 2 });
  });

  it("waits for a start date in the future", () => {
    const forecast = workloadForecast(
      [task({ title: "A", startDate: "2026-12-05", deadline: "2026-12-06", estimatedHours: 4 })],
      TODAY
    );
    expect(busyDays(forecast)).toEqual({ "2026-12-05": 2, "2026-12-06": 2 });
  });

  it("counts weekends as working days", () => {
    // Fri 4 to Mon 7 December: four days.
    const forecast = workloadForecast(
      [task({ title: "A", startDate: "2026-12-04", deadline: "2026-12-07", estimatedHours: 8 })],
      TODAY
    );
    expect(busyDays(forecast)).toEqual({ "2026-12-04": 2, "2026-12-05": 2, "2026-12-06": 2, "2026-12-07": 2 });
  });

  it("puts all of an overdue task's remaining hours on today", () => {
    const forecast = workloadForecast(
      [task({ title: "Late", deadline: "2026-11-28", estimatedHours: 5, actualHours: 2, status: "underway" })],
      TODAY
    );
    expect(busyDays(forecast)).toEqual({ "2026-12-02": 3 });
  });

  it("leaves out completed tasks", () => {
    const forecast = workloadForecast(
      [task({ title: "Done", deadline: "2026-12-03", estimatedHours: 6, status: "completed" })],
      TODAY
    );
    expect(forecast.total).toBe(0);
  });

  it("lists tasks with no estimate, or already over their estimate, instead of charting them", () => {
    const none = task({ title: "No estimate", deadline: "2026-12-03" });
    const over = task({ title: "Over", deadline: "2026-12-03", estimatedHours: 2, actualHours: 3.5 });
    const forecast = workloadForecast([none, over], TODAY);
    expect(forecast.total).toBe(0);
    expect(forecast.unestimated).toEqual([none]);
    expect(forecast.overEstimate).toEqual([over]);
  });

  it("adds up the hours that fall after the 14 days", () => {
    // 20 days from today to 21 December: 1 hour a day, 14 shown and 6 later.
    const forecast = workloadForecast([task({ title: "Long", deadline: "2026-12-21", estimatedHours: 20 })], TODAY);
    expect(forecast.days.every((day) => day.hours === 1)).toBe(true);
    expect(forecast.total).toBe(14);
    expect(forecast.laterHours).toBe(6);
  });

  it("puts everything later when the task starts after the 14 days", () => {
    const forecast = workloadForecast(
      [task({ title: "Next term", startDate: "2026-12-20", deadline: "2026-12-24", estimatedHours: 10 })],
      TODAY
    );
    expect(forecast.total).toBe(0);
    expect(forecast.laterHours).toBe(10);
  });

  it("marks days over the capacity, after rounding away floating-point noise", () => {
    // Three tasks of 4 hours over three days: 3 x 1.333... = 4 hours a day.
    const tasks = ["A", "B", "C"].map((title) => task({ title, deadline: "2026-12-04", estimatedHours: 4 }));
    const atCapacity = workloadForecast(tasks, TODAY, { capacity: 4 });
    expect(atCapacity.days[0].hours).toBe(4);
    expect(atCapacity.overloadedCount).toBe(0);

    const over = workloadForecast(tasks, TODAY, { capacity: 3.5 });
    expect(over.days.slice(0, 3).every((day) => day.overloaded)).toBe(true);
    expect(over.overloadedCount).toBe(3);
  });

  it("totals the next 7 days and finds the busiest day (the first, on a tie)", () => {
    const forecast = workloadForecast(
      [
        task({ title: "Soon", deadline: "2026-12-03", estimatedHours: 2 }),
        task({ title: "Big", startDate: "2026-12-10", deadline: "2026-12-10", estimatedHours: 6 }),
      ],
      TODAY
    );
    expect(forecast.next7).toBe(2);
    expect(forecast.total).toBe(8);
    expect(forecast.busiest.date).toBe("2026-12-10");
  });

  it("uses the default capacity when none is given", () => {
    expect(workloadForecast([], TODAY).capacity).toBe(DEFAULT_CAPACITY);
  });
});

describe("describeWorkload", () => {
  it("says there is nothing to do when no estimated work falls in the 14 days", () => {
    const { summary, notes } = describeWorkload(workloadForecast([], TODAY), TODAY);
    expect(summary).toBe("No estimated work in the next 14 days.");
    expect(notes).toEqual([]);
  });

  it("sums up the week, the busiest day and the days over capacity", () => {
    const forecast = workloadForecast(
      [
        task({ title: "A", deadline: "2026-12-04", estimatedHours: 12 }),
        task({ title: "B", startDate: "2026-12-10", deadline: "2026-12-10", estimatedHours: 6.5 }),
      ],
      TODAY
    );
    expect(describeWorkload(forecast, TODAY).summary).toBe(
      "About 12 hours of work in the next 7 days. Busiest day: Thu 10 Dec, about 6.5 hours. " +
        "1 day is over your 4 h daily capacity."
    );
  });

  it("says when no day is over capacity, and when the week itself is clear", () => {
    const forecast = workloadForecast(
      [task({ title: "A", startDate: "2026-12-12", deadline: "2026-12-12", estimatedHours: 2 })],
      TODAY
    );
    expect(describeWorkload(forecast, TODAY).summary).toBe(
      "No estimated work in the next 7 days. Busiest day: Sat 12 Dec, about 2 hours. " +
        "No day is over your 4 h daily capacity."
    );
  });

  it("explains what the chart leaves out", () => {
    const forecast = workloadForecast(
      [
        task({ title: "Long", deadline: "2026-12-21", estimatedHours: 20 }),
        task({ title: "No estimate 1", deadline: "2026-12-03" }),
        task({ title: "No estimate 2", deadline: "2026-12-03" }),
        task({ title: "Over", deadline: "2026-12-03", estimatedHours: 1, actualHours: 2 }),
      ],
      TODAY
    );
    expect(describeWorkload(forecast, TODAY).notes).toEqual([
      "Another 6 hours of work falls after these 14 days.",
      "2 unfinished tasks have no time estimate, so they are not included.",
      "1 unfinished task has already used up the time estimated, so it is not included.",
    ]);
  });
});

describe("parseCapacity", () => {
  it("accepts hours from 1 to 12, rounded to the nearest half hour", () => {
    expect(parseCapacity(4)).toBe(4);
    expect(parseCapacity("6.5")).toBe(6.5);
    expect(parseCapacity("2.2")).toBe(2);
    expect(parseCapacity(1)).toBe(1);
    expect(parseCapacity(12)).toBe(12);
  });

  it("rejects anything that is not a number in range", () => {
    for (const value of [null, undefined, "", "  ", "abc", "0", 0.5, 13, -2, NaN, Infinity, "4h"]) {
      expect(parseCapacity(value)).toBeNull();
    }
  });
});
