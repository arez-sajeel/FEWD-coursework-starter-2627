import { describe, expect, it } from "vitest";
import {
  DEFAULT_WIP_LIMIT,
  boardCriteria,
  checkWip,
  columnHiddenBy,
  columnStats,
  describeColumnStats,
  groupByStatus,
  neighbourColumn,
  parseWipLimit,
  wipMoveWarning,
} from "./board";
import { DEFAULT_CRITERIA } from "./taskFilters";

const task = (id, status, extra = {}) => ({ _id: id, title: id, status, estimatedHours: 0, actualHours: 0, ...extra });

describe("parseWipLimit", () => {
  it("accepts whole numbers from 1 to 20, as numbers or text", () => {
    expect(parseWipLimit("3")).toBe(3);
    expect(parseWipLimit(1)).toBe(1);
    expect(parseWipLimit(" 20 ")).toBe(20);
  });

  it("rejects anything else", () => {
    for (const value of [null, undefined, "", "0", "21", "2.5", "abc", "-1", "Infinity"]) {
      expect(parseWipLimit(value)).toBeNull();
    }
  });

  it("has a default inside the range", () => {
    expect(parseWipLimit(DEFAULT_WIP_LIMIT)).toBe(DEFAULT_WIP_LIMIT);
  });
});

describe("groupByStatus", () => {
  it("puts each task in its status column, keeping the given order", () => {
    const tasks = [task("a", "underway"), task("b", "not-started"), task("c", "underway"), task("d", "completed")];
    const groups = groupByStatus(tasks);
    expect(groups["not-started"].map((t) => t._id)).toEqual(["b"]);
    expect(groups.underway.map((t) => t._id)).toEqual(["a", "c"]);
    expect(groups.completed.map((t) => t._id)).toEqual(["d"]);
  });

  it("always has all three columns, and leaves out unknown statuses", () => {
    const groups = groupByStatus([task("a", "archived"), task("b", "__proto__")]);
    expect(groups).toEqual({ "not-started": [], underway: [], completed: [] });
  });
});

describe("columnStats", () => {
  it("counts tasks and adds up the hours left on unfinished ones", () => {
    const stats = columnStats([
      task("a", "underway", { estimatedHours: 4, actualHours: 1 }),
      task("b", "underway", { estimatedHours: 2.5 }),
      task("c", "underway", { estimatedHours: 1, actualHours: 3 }),
    ]);
    expect(stats).toEqual({ count: 3, remaining: 5.5, unestimated: 0 });
  });

  it("counts tasks with no estimate separately, since they add no hours", () => {
    expect(columnStats([task("a", "not-started"), task("b", "not-started", { estimatedHours: 2 })])).toEqual({
      count: 2,
      remaining: 2,
      unestimated: 1,
    });
  });

  it("gives completed tasks nothing left", () => {
    expect(columnStats([task("a", "completed", { estimatedHours: 5, actualHours: 1 })])).toEqual({
      count: 1,
      remaining: 0,
      unestimated: 0,
    });
  });

  it("is all zeros for an empty column", () => {
    expect(columnStats([])).toEqual({ count: 0, remaining: 0, unestimated: 0 });
  });
});

describe("describeColumnStats", () => {
  it("gives the count and hours left", () => {
    expect(describeColumnStats("underway", { count: 3, remaining: 4.5 })).toBe("3 tasks · 4.5 h left");
    expect(describeColumnStats("not-started", { count: 1, remaining: 0.5 })).toBe("1 task · 30 min left");
  });

  it("says how many of the column's tasks are shown when filtered", () => {
    expect(describeColumnStats("underway", { count: 2, remaining: 1 }, 5)).toBe("2 of 5 tasks · 1 h left");
  });

  it("leaves the hours out of the completed column", () => {
    expect(describeColumnStats("completed", { count: 4, remaining: 0 })).toBe("4 tasks");
  });
});

describe("boardCriteria and columnHiddenBy", () => {
  it("leave unfiltered criteria alone", () => {
    expect(boardCriteria(DEFAULT_CRITERIA)).toBe(DEFAULT_CRITERIA);
    for (const status of ["not-started", "underway", "completed"]) {
      expect(columnHiddenBy(status, DEFAULT_CRITERIA)).toBeNull();
    }
  });

  it("fold away the columns a status filter leaves out, but still group every task", () => {
    const criteria = { ...DEFAULT_CRITERIA, q: "lab", statuses: ["underway"] };
    expect(boardCriteria(criteria)).toEqual({ ...criteria, statuses: [] });
    expect(columnHiddenBy("underway", criteria)).toBeNull();
    expect(columnHiddenBy("not-started", criteria)).toBe("status");
    expect(columnHiddenBy("completed", criteria)).toBe("status");
  });

  it("fold away only the completed column when completed tasks are hidden", () => {
    const criteria = { ...DEFAULT_CRITERIA, hideCompleted: true };
    expect(boardCriteria(criteria)).toEqual({ ...criteria, hideCompleted: false });
    expect(columnHiddenBy("completed", criteria)).toBe("completed");
    expect(columnHiddenBy("underway", criteria)).toBeNull();
  });
});

describe("work in progress", () => {
  it("warns only when over the limit", () => {
    expect(checkWip(2, 3)).toEqual({ over: false, message: null });
    expect(checkWip(3, 3)).toEqual({ over: false, message: null });
    expect(checkWip(4, 3)).toEqual({
      over: true,
      message: "4 underway, your limit is 3: consider finishing one first.",
    });
  });

  it("says when moving one more task in would go over", () => {
    expect(wipMoveWarning(2, 3)).toBeNull();
    expect(wipMoveWarning(3, 3)).toBe("Moving it here makes 4 underway, over your limit of 3.");
  });
});

describe("neighbourColumn", () => {
  it("steps left and right, stopping at the ends", () => {
    expect(neighbourColumn("not-started", 1)).toBe("underway");
    expect(neighbourColumn("underway", 1)).toBe("completed");
    expect(neighbourColumn("completed", 1)).toBe("completed");
    expect(neighbourColumn("underway", -1)).toBe("not-started");
    expect(neighbourColumn("not-started", -1)).toBe("not-started");
  });
});
