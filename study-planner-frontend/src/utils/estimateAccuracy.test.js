import { describe, expect, it } from "vitest";
import { estimateAccuracy } from "./estimateAccuracy";

const done = (estimatedHours, actualHours) => ({ status: "completed", estimatedHours, actualHours });

describe("estimateAccuracy", () => {
  it("asks for three tasks when there is no data at all", () => {
    expect(estimateAccuracy([])).toMatchObject({
      enough: false,
      count: 0,
      estimated: 0,
      actual: 0,
      message: "Complete 3 tasks with both estimated and actual hours to see how accurate your estimates are.",
    });
  });

  it("says how many more tasks it needs with only a little data", () => {
    expect(estimateAccuracy([done(2, 3), done(4, 4)]).message).toBe(
      "Complete 1 more task with both estimated and actual hours to see how accurate your estimates are."
    );
  });

  it("only counts completed tasks that have both an estimate and logged time", () => {
    const result = estimateAccuracy([
      done(2, 3),
      done(0, 5),
      done(4, 0),
      { status: "underway", estimatedHours: 3, actualHours: 9 },
      { status: "completed" },
    ]);
    expect(result).toMatchObject({ enough: false, count: 1, estimated: 2, actual: 3 });
  });

  it("reports under-estimating, rounded to the nearest 5%", () => {
    // 18 / 14 = 1.29: about 30% longer.
    const result = estimateAccuracy([done(3, 3), done(4, 6), done(5, 6.5), done(2, 2.5)]);
    expect(result).toMatchObject({
      enough: true,
      tone: "under",
      count: 4,
      estimated: 14,
      actual: 18,
      message: "Your tasks take about 30% longer than you estimate.",
      tip: "Try adding about 30% to your next estimates.",
    });
  });

  it("reports over-estimating", () => {
    // 6 / 10 = 0.6: about 40% less time.
    expect(estimateAccuracy([done(4, 2), done(4, 2.5), done(2, 1.5)])).toMatchObject({
      tone: "over",
      message: "Your tasks take about 40% less time than you estimate.",
    });
  });

  it("calls estimates within 10% either way about right", () => {
    expect(estimateAccuracy([done(10, 11), done(5, 5), done(5, 5)]).tone).toBe("accurate");
    expect(estimateAccuracy([done(10, 9), done(5, 5), done(5, 5)]).message).toBe("Your estimates are about right.");
  });

  it("handles actual hours far above the estimate", () => {
    expect(estimateAccuracy([done(1, 3), done(1, 3), done(1, 3)]).message).toBe(
      "Your tasks take about 200% longer than you estimate."
    );
  });
});
