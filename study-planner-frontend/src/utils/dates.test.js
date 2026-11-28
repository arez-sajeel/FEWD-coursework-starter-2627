import { describe, expect, it, vi } from "vitest";
import { addDays, daysBetween, formatDate, isRealDate, toDateString, todayString } from "./dates";

describe("isRealDate", () => {
  it.each(["2026-01-01", "2026-12-31", "2028-02-29", "2000-02-29"])("accepts %s", (value) => {
    expect(isRealDate(value)).toBe(true);
  });

  it.each([
    ["a day that does not exist", "2026-02-31"],
    ["29 February in a non-leap year", "2026-02-29"],
    ["29 February in a century non-leap year", "1900-02-29"],
    ["month 13", "2026-13-01"],
    ["day 0", "2026-01-00"],
    ["a missing leading zero", "2026-1-05"],
    ["another format", "05/01/2026"],
    ["a timestamp", "2026-01-05T00:00:00Z"],
    ["an empty string", ""],
  ])("rejects %s", (_, value) => {
    expect(isRealDate(value)).toBe(false);
  });

  it("rejects values that are not strings", () => {
    expect(isRealDate(null)).toBe(false);
    expect(isRealDate(undefined)).toBe(false);
    expect(isRealDate(20260105)).toBe(false);
  });
});

describe("todayString", () => {
  it("uses the local date, not UTC, just after midnight", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 5, 1, 0, 30));
    expect(todayString()).toBe("2026-06-01");
  });

  it("uses the local date just before midnight", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
    expect(todayString()).toBe("2026-12-31");
  });

  it("pads months and days", () => {
    expect(toDateString(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("addDays", () => {
  it("moves across month and year ends", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("daysBetween", () => {
  it("counts whole days in either direction", () => {
    expect(daysBetween("2026-11-28", "2026-11-28")).toBe(0);
    expect(daysBetween("2026-11-28", "2026-12-01")).toBe(3);
    expect(daysBetween("2026-11-28", "2026-11-26")).toBe(-2);
  });

  it("is not thrown off by the clocks changing", () => {
    // UK clocks go forward on 29 March 2026 and back on 25 October 2026.
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
  });

  it("counts across a leap day", () => {
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  });
});

describe("formatDate", () => {
  it("shows weekday, day and month in the current year", () => {
    expect(formatDate("2026-12-01", { locale: "en-GB", today: "2026-11-28" })).toBe("Tue 1 Dec");
  });

  it("adds the year for another year", () => {
    expect(formatDate("2027-01-04", { locale: "en-GB", today: "2026-11-28" })).toBe("Mon, 4 Jan 2027");
  });
});
