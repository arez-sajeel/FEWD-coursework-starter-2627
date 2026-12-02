import { describe, expect, it } from "vitest";
import {
  describeHoursSoFar,
  hoursPromptStart,
  shouldOfferHoursPrompt,
  validateActualHours,
} from "./completionHours";

const task = (overrides) => ({ status: "underway", estimatedHours: 4, actualHours: 0, ...overrides });
const completed = (overrides) => task({ ...overrides, status: "completed" });

describe("shouldOfferHoursPrompt", () => {
  it("asks when a task with an estimate becomes completed with little or no time logged", () => {
    expect(shouldOfferHoursPrompt(task(), completed())).toBe(true);
    expect(shouldOfferHoursPrompt(task({ actualHours: 1 }), completed({ actualHours: 1 }))).toBe(true);
    expect(shouldOfferHoursPrompt(task({ status: "not-started" }), completed())).toBe(true);
  });

  it("does not ask when the logged time already looks like the real total", () => {
    expect(shouldOfferHoursPrompt(task({ actualHours: 3 }), completed({ actualHours: 3 }))).toBe(false);
    expect(shouldOfferHoursPrompt(task({ actualHours: 6 }), completed({ actualHours: 6 }))).toBe(false);
    expect(shouldOfferHoursPrompt(task({ actualHours: 2.99 }), completed({ actualHours: 2.99 }))).toBe(true);
  });

  it("does not ask about a task with no estimate", () => {
    expect(shouldOfferHoursPrompt(task({ estimatedHours: 0 }), completed({ estimatedHours: 0 }))).toBe(false);
    expect(shouldOfferHoursPrompt({ status: "underway" }, { status: "completed" })).toBe(false);
  });

  it("only asks on the change to completed", () => {
    expect(shouldOfferHoursPrompt(completed(), completed())).toBe(false);
    expect(shouldOfferHoursPrompt(completed(), task())).toBe(false);
    expect(shouldOfferHoursPrompt(task({ status: "not-started" }), task())).toBe(false);
  });
});

describe("hoursPromptStart", () => {
  it("starts from the time already logged, or blank", () => {
    expect(hoursPromptStart({ actualHours: 1.5 })).toBe("1.5");
    expect(hoursPromptStart({ actualHours: 0 })).toBe("");
    expect(hoursPromptStart({})).toBe("");
  });
});

describe("describeHoursSoFar", () => {
  it("gives the estimate and what is logged", () => {
    expect(describeHoursSoFar({ estimatedHours: 4, actualHours: 1 })).toBe("You estimated 4 h and logged 1 h so far.");
    expect(describeHoursSoFar({ estimatedHours: 2.5, actualHours: 0 })).toBe(
      "You estimated 2.5 h and have not logged any time."
    );
  });
});

describe("validateActualHours", () => {
  it("accepts a positive number of hours up to the limit", () => {
    expect(validateActualHours("3")).toBeNull();
    expect(validateActualHours(" 0.5 ")).toBeNull();
    expect(validateActualHours("1000")).toBeNull();
  });

  it("asks for a value when blank", () => {
    expect(validateActualHours("  ")).toBe("Enter how many hours it took, or choose Skip");
  });

  it("refuses zero, negatives, text and too many hours", () => {
    for (const text of ["0", "-1", "abc", "1,5", "1001"]) {
      expect(validateActualHours(text)).toBe("Enter a number of hours above 0 and up to 1000");
    }
  });
});
