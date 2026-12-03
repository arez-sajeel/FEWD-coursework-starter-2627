import { describe, expect, it } from "vitest";
import {
  changedFields,
  parseHours,
  parseTags,
  serverFieldMessage,
  taskToFormValues,
  toTaskPayload,
  validateTaskForm,
} from "./taskValidation";

const TODAY = "2026-11-28";

const validValues = (overrides = {}) => ({
  ...taskToFormValues(),
  title: "Essay",
  deadline: "2026-12-05",
  ...overrides,
});

const storedTask = {
  _id: "t1",
  title: "Lab report",
  module: "Chemistry",
  description: "",
  deadline: "2026-11-20",
  startDate: null,
  priority: "high",
  status: "underway",
  estimatedHours: 4,
  actualHours: 1.5,
  tags: ["lab", "week 9"],
  notes: "",
};

const errorsFor = (overrides, options = {}) => validateTaskForm(validValues(overrides), { today: TODAY, ...options });

describe("validateTaskForm: required fields and text", () => {
  it("accepts a minimal valid task", () => {
    expect(errorsFor({})).toEqual({});
  });

  it("requires a title and a deadline", () => {
    expect(errorsFor({ title: "   ", deadline: "" })).toEqual({
      title: "Enter a title",
      deadline: "Choose a deadline",
    });
  });

  it("measures text after trimming, as the server does", () => {
    expect(errorsFor({ title: ` ${"a".repeat(100)} ` })).toEqual({});
    expect(errorsFor({ title: "a".repeat(101) })).toEqual({ title: "Title must be at most 100 characters" });
  });

  it("limits module, description and notes", () => {
    expect(
      errorsFor({ module: "m".repeat(101), description: "d".repeat(1001), notes: "n".repeat(2001) })
    ).toEqual({
      module: "Module must be at most 100 characters",
      description: "Description must be at most 1000 characters",
      notes: "Notes must be at most 2000 characters",
    });
    expect(errorsFor({ module: "m".repeat(100), description: "d".repeat(1000), notes: "n".repeat(2000) })).toEqual(
      {}
    );
  });

  it("rejects an unknown priority or status", () => {
    expect(errorsFor({ priority: "urgent", status: "done" })).toEqual({
      priority: "Choose a priority",
      status: "Choose a status",
    });
  });
});

describe("validateTaskForm: dates", () => {
  it("rejects dates that do not exist", () => {
    expect(errorsFor({ deadline: "2026-02-31" })).toEqual({ deadline: "Enter a real date" });
    expect(errorsFor({ startDate: "2026-13-01" })).toEqual({ startDate: "Enter a real date" });
  });

  it("allows a deadline of today but not yesterday when creating", () => {
    expect(errorsFor({ deadline: TODAY })).toEqual({});
    expect(errorsFor({ deadline: "2026-11-27" })).toEqual({ deadline: "Deadline cannot be in the past" });
  });

  it("lets an overdue task be edited while its deadline is unchanged", () => {
    const values = { ...taskToFormValues(storedTask), title: "Lab report v2" };
    expect(validateTaskForm(values, { existing: storedTask, today: TODAY })).toEqual({});
  });

  it("does not let an edit move the deadline to another past date", () => {
    const values = { ...taskToFormValues(storedTask), deadline: "2026-11-21" };
    expect(validateTaskForm(values, { existing: storedTask, today: TODAY })).toEqual({
      deadline: "Deadline cannot be in the past",
    });
  });

  it("allows a start date on or before the deadline, including in the past", () => {
    expect(errorsFor({ startDate: "2026-12-05" })).toEqual({});
    expect(errorsFor({ startDate: "2026-11-01" })).toEqual({});
  });

  it("rejects a start date after the deadline", () => {
    expect(errorsFor({ startDate: "2026-12-06" })).toEqual({
      startDate: "Start date cannot be after the deadline",
    });
  });

  it("only compares start and deadline when the deadline is valid", () => {
    expect(errorsFor({ deadline: "2026-11-01", startDate: "2026-11-10" })).toEqual({
      deadline: "Deadline cannot be in the past",
    });
  });
});

describe("validateTaskForm: hours and tags", () => {
  it.each(["", "0", "2.5", " 1000 "])("accepts %j hours", (hours) => {
    expect(errorsFor({ estimatedHours: hours })).toEqual({});
  });

  it.each(["-1", "1000.5", "abc", "1,5", "Infinity"])("rejects %j hours", (hours) => {
    expect(errorsFor({ estimatedHours: hours })).toEqual({
      estimatedHours: "Enter a number of hours from 0 to 1000",
    });
  });

  it("checks actual hours only when the field is present (edit form)", () => {
    expect(errorsFor({ actualHours: "-2" })).toEqual({ actualHours: "Enter a number of hours from 0 to 1000" });
    expect(errorsFor({})).not.toHaveProperty("actualHours");
  });

  it("allows up to 10 tags of up to 30 characters", () => {
    const ten = Array.from({ length: 10 }, (_, i) => `tag${i}`).join(", ");
    expect(errorsFor({ tags: ten })).toEqual({});
    expect(errorsFor({ tags: `${ten}, one-more` })).toEqual({ tags: "Use at most 10 tags" });
    expect(errorsFor({ tags: "t".repeat(30) })).toEqual({});
    expect(errorsFor({ tags: "t".repeat(31) })).toEqual({ tags: "Each tag must be at most 30 characters" });
  });

  it("ignores empty entries left by stray commas", () => {
    expect(errorsFor({ tags: "react, , hooks," })).toEqual({});
  });
});

describe("parseHours and parseTags", () => {
  it("treats blank hours as 0 and converts the rest with Number()", () => {
    expect(parseHours("")).toBe(0);
    expect(parseHours(" 3.5 ")).toBe(3.5);
    expect(parseHours("abc")).toBeNaN();
  });

  it("splits tags on commas, trimming and dropping blanks", () => {
    expect(parseTags(" react ,hooks,, ")).toEqual(["react", "hooks"]);
    expect(parseTags("")).toEqual([]);
  });
});

describe("taskToFormValues", () => {
  it("gives blank create values without status or actual hours", () => {
    expect(taskToFormValues()).toEqual({
      title: "",
      module: "",
      description: "",
      deadline: "",
      startDate: "",
      priority: "medium",
      estimatedHours: "",
      tags: "",
      notes: "",
    });
  });

  it("turns a stored task into strings, including status and actual hours", () => {
    expect(taskToFormValues(storedTask)).toEqual({
      title: "Lab report",
      module: "Chemistry",
      description: "",
      deadline: "2026-11-20",
      startDate: "",
      priority: "high",
      estimatedHours: "4",
      tags: "lab, week 9",
      notes: "",
      status: "underway",
      actualHours: "1.5",
    });
  });
});

describe("toTaskPayload", () => {
  it("builds a create body with trimmed text and server defaults for blanks", () => {
    const values = validValues({ title: "  Essay ", tags: "a, b,", notes: " n " });
    expect(toTaskPayload(values)).toEqual({
      title: "Essay",
      module: "General",
      description: "",
      deadline: "2026-12-05",
      startDate: null,
      priority: "medium",
      estimatedHours: 0,
      tags: ["a", "b"],
      notes: "n",
    });
  });

  it("includes status and actual hours from the edit form", () => {
    const payload = toTaskPayload({ ...taskToFormValues(storedTask), startDate: "2026-11-01" });
    expect(payload).toMatchObject({
      module: "Chemistry",
      startDate: "2026-11-01",
      status: "underway",
      estimatedHours: 4,
      actualHours: 1.5,
      tags: ["lab", "week 9"],
    });
  });
});

describe("serverFieldMessage", () => {
  it("replaces the field's code name with its label", () => {
    expect(serverFieldMessage("startDate", "startDate cannot be after the deadline")).toBe(
      "Start date cannot be after the deadline"
    );
    expect(serverFieldMessage("deadline", "deadline cannot be in the past")).toBe("Deadline cannot be in the past");
  });

  it("capitalises messages that do not start with the field name", () => {
    expect(serverFieldMessage("tags", "each tag must be 1 to 30 characters")).toBe(
      "Each tag must be 1 to 30 characters"
    );
  });
});

describe("changedFields", () => {
  const before = { title: "Essay", deadline: "2026-12-05", tags: ["a", "b"], startDate: null, estimatedHours: 2 };

  it("returns only the fields whose values changed", () => {
    const after = { ...before, title: "Final essay", estimatedHours: 3 };
    expect(changedFields(before, after)).toEqual({ title: "Final essay", estimatedHours: 3 });
  });

  it("compares arrays by value", () => {
    expect(changedFields(before, { ...before, tags: ["a", "b"] })).toEqual({});
    expect(changedFields(before, { ...before, tags: ["b", "a"] })).toEqual({ tags: ["b", "a"] });
  });

  it("notices a value being cleared", () => {
    expect(changedFields({ ...before, startDate: "2026-12-01" }, before)).toEqual({ startDate: null });
  });

  it("includes fields that only the new values have", () => {
    expect(changedFields(before, { ...before, status: "completed" })).toEqual({ status: "completed" });
  });
});
