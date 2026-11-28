// Contract test: the client's task rules must agree with the server's. Each case is run
// through the client validator (on the form's strings) and through the real server validator
// (on the body the form would send). Both must flag exactly the same fields. Messages are
// allowed to differ: the client's are written for the user.
//
// The server files are imported here only. Nothing from server/ is part of the frontend build.
import { describe, expect, it } from "vitest";
import { validateTask as serverValidateTask } from "../../../server/validation/taskValidation.js";
import { isRealDate as serverIsRealDate } from "../../../server/validation/dates.js";
import { isRealDate } from "./dates";
import { taskToFormValues, toTaskPayload, validateTaskForm } from "./taskValidation";

const TODAY = "2026-11-28";

const overdueTask = {
  _id: "t1",
  title: "Lab report",
  module: "Chemistry",
  description: "",
  deadline: "2026-11-20",
  startDate: null,
  priority: "high",
  status: "underway",
  estimatedHours: 4,
  actualHours: 1,
  tags: ["lab"],
  notes: "",
};

const createValues = (overrides) => ({
  ...taskToFormValues(),
  title: "Essay",
  deadline: "2026-12-05",
  ...overrides,
});

const editValues = (overrides) => ({ ...taskToFormValues(overdueTask), ...overrides });

const elevenTags = Array.from({ length: 11 }, (_, i) => `t${i}`).join(",");

const CASES = [
  ["a valid create", createValues({})],
  ["a full valid create", createValues({ module: "Web", startDate: "2026-12-01", estimatedHours: "3.5", tags: "a,b" })],
  ["a blank title", createValues({ title: "  " })],
  ["a 100-character title", createValues({ title: "a".repeat(100) })],
  ["a 101-character title", createValues({ title: "a".repeat(101) })],
  ["a missing deadline", createValues({ deadline: "" })],
  ["31 February", createValues({ deadline: "2026-02-31" })],
  ["month 13", createValues({ deadline: "2026-13-01" })],
  ["a deadline of today", createValues({ deadline: TODAY })],
  ["a past deadline on create", createValues({ deadline: "2026-11-27" })],
  ["an unreal start date", createValues({ startDate: "2026-02-30" })],
  ["a start date after the deadline", createValues({ startDate: "2026-12-06" })],
  ["a start date equal to the deadline", createValues({ startDate: "2026-12-05" })],
  ["a past start date", createValues({ startDate: "2026-01-01" })],
  ["a past deadline and a later start", createValues({ deadline: "2026-11-01", startDate: "2026-11-10" })],
  ["negative hours", createValues({ estimatedHours: "-1" })],
  ["1000 hours", createValues({ estimatedHours: "1000" })],
  ["1001 hours", createValues({ estimatedHours: "1001" })],
  ["non-numeric hours", createValues({ estimatedHours: "abc" })],
  ["10 tags", createValues({ tags: elevenTags.split(",").slice(1).join(",") })],
  ["11 tags", createValues({ tags: elevenTags })],
  ["a 30-character tag", createValues({ tags: "t".repeat(30) })],
  ["a 31-character tag", createValues({ tags: "t".repeat(31) })],
  ["a 101-character module", createValues({ module: "m".repeat(101) })],
  ["a 1001-character description", createValues({ description: "d".repeat(1001) })],
  ["2000-character notes", createValues({ notes: "n".repeat(2000) })],
  ["2001-character notes", createValues({ notes: "n".repeat(2001) })],
  ["an overdue edit with the deadline unchanged", editValues({ title: "Lab report v2" }), overdueTask],
  ["an overdue edit moving the deadline to another past day", editValues({ deadline: "2026-11-21" }), overdueTask],
  ["an overdue edit moving the deadline to the future", editValues({ deadline: "2026-12-10" }), overdueTask],
  ["an edit with negative actual hours", editValues({ actualHours: "-3" }), overdueTask],
  ["an edit with a start after the unchanged deadline", editValues({ startDate: "2026-11-25" }), overdueTask],
];

const serverErrorFields = (values, existing) => {
  try {
    serverValidateTask(toTaskPayload(values), { existing, today: TODAY });
    return [];
  } catch (err) {
    if (!err.details) throw err;
    return Object.keys(err.details).sort();
  }
};

const clientErrorFields = (values, existing) =>
  Object.keys(validateTaskForm(values, { existing, today: TODAY })).sort();

describe("client and server task validation agree", () => {
  it.each(CASES)("on %s", (_, values, existing = null) => {
    expect(clientErrorFields(values, existing)).toEqual(serverErrorFields(values, existing));
  });

  it.each(["2026-02-28", "2026-02-29", "2028-02-29", "1900-02-29", "2026-04-31", "2026-1-01", "", "x"])(
    "on whether %j is a real date",
    (value) => {
      expect(isRealDate(value)).toBe(serverIsRealDate(value));
    }
  );
});
