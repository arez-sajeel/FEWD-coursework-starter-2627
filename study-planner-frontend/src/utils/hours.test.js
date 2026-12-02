import { describe, expect, it } from "vitest";
import { addHours, describeHours, describeLogged, formatHours, remainingHours, roundHours } from "./hours";

describe("roundHours and addHours", () => {
  it("rounds away floating-point noise", () => {
    expect(addHours(1.3, 0.5)).toBe(1.8);
    expect(addHours(0.1, 0.2)).toBe(0.3);
    expect(roundHours(4.000000001)).toBe(4);
  });
});

describe("remainingHours", () => {
  it("is the estimate minus the time already spent", () => {
    expect(remainingHours({ estimatedHours: 6, actualHours: 2.5 })).toBe(3.5);
  });

  it("is never negative when more time was spent than estimated", () => {
    expect(remainingHours({ estimatedHours: 3, actualHours: 5 })).toBe(0);
  });

  it("is 0 for a task with no estimate or no hours at all", () => {
    expect(remainingHours({ estimatedHours: 0, actualHours: 0 })).toBe(0);
    expect(remainingHours({})).toBe(0);
  });
});

describe("formatHours", () => {
  it("shows under an hour in minutes and the rest in hours", () => {
    expect(formatHours(0.5)).toBe("30 min");
    expect(formatHours(0.25)).toBe("15 min");
    expect(formatHours(0)).toBe("0 h");
    expect(formatHours(1)).toBe("1 h");
    expect(formatHours(2.5)).toBe("2.5 h");
    expect(formatHours(4 / 3)).toBe("1.3 h");
  });
});

describe("describeHours", () => {
  it("rounds to the nearest half hour, or 5 minutes under an hour", () => {
    expect(describeHours(6.2)).toBe("6 hours");
    expect(describeHours(6.3)).toBe("6.5 hours");
    expect(describeHours(1)).toBe("1 hour");
    expect(describeHours(0.5)).toBe("30 minutes");
    expect(describeHours(0.01)).toBe("5 minutes");
    expect(describeHours(0.99)).toBe("1 hour");
    expect(describeHours(0)).toBe("0 hours");
  });
});

describe("describeLogged", () => {
  it("compares logged time with the estimate", () => {
    expect(describeLogged({ estimatedHours: 4, actualHours: 1.5 })).toBe("1.5 h of 4 h logged");
    expect(describeLogged({ estimatedHours: 2, actualHours: 0 })).toBe("0 h of 2 h logged");
  });

  it("shows only the logged time when there is no estimate", () => {
    expect(describeLogged({ estimatedHours: 0, actualHours: 0.5 })).toBe("30 min logged");
    expect(describeLogged({})).toBe("0 h logged");
  });
});
