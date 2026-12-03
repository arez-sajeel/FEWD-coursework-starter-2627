import { describe, expect, it } from "vitest";
import { applyRemoteChange, keepUnchanged, mergeServerTasks, overlayPending } from "./taskSync";

const essay = { _id: "t1", title: "Essay", status: "not-started", updatedAt: "2026-12-01T10:00:00.000Z" };
const lab = { _id: "t2", title: "Lab report", status: "underway", updatedAt: "2026-12-01T10:00:00.000Z" };

const update = (seq, changes) => ({ seq, kind: "update", changes });
const del = (seq) => ({ seq, kind: "delete" });

describe("overlayPending", () => {
  it("applies pending updates oldest first", () => {
    const entries = [update(1, { status: "underway" }), update(2, { status: "completed", actualHours: 2 })];
    expect(overlayPending(essay, entries)).toEqual({ ...essay, status: "completed", actualHours: 2 });
  });

  it("returns the task unchanged with no entries", () => {
    expect(overlayPending(essay, [])).toBe(essay);
  });
});

describe("mergeServerTasks", () => {
  it("takes the server's list as it is when nothing is pending", () => {
    const fresh = [{ ...lab, title: "Lab write-up" }, essay];
    expect(mergeServerTasks(fresh, new Map())).toEqual(fresh);
  });

  it("keeps a pending optimistic change on top of the server's older copy", () => {
    const pending = new Map([["t1", [update(1, { status: "completed" })]]]);
    // The server has not applied the change yet, but another device renamed the task.
    const fresh = [{ ...essay, title: "Final essay" }, lab];

    expect(mergeServerTasks(fresh, pending)).toEqual([
      { ...essay, title: "Final essay", status: "completed" },
      lab,
    ]);
  });

  it("leaves out a task whose delete is still pending", () => {
    const pending = new Map([["t2", [del(3)]]]);
    expect(mergeServerTasks([essay, lab], pending)).toEqual([essay]);
  });

  it("drops a task the server no longer has (deleted on another device)", () => {
    expect(mergeServerTasks([lab], new Map())).toEqual([lab]);
  });

  it("does not change the server's objects", () => {
    const fresh = [Object.freeze({ ...essay })];
    const pending = new Map([["t1", [update(1, { title: "Changed" })]]]);
    expect(() => mergeServerTasks(fresh, pending)).not.toThrow();
    expect(fresh[0].title).toBe("Essay");
  });
});

describe("applyRemoteChange", () => {
  const tasks = [essay, lab];

  it("adds a task created in another tab", () => {
    const created = { _id: "t9", title: "New", updatedAt: "2026-12-01T11:00:00.000Z" };
    expect(applyRemoteChange(tasks, { type: "upsert", task: created }, new Map())).toEqual([essay, lab, created]);
  });

  it("replaces a task changed in another tab, keeping its position", () => {
    const changed = { ...essay, status: "completed", updatedAt: "2026-12-01T11:00:00.000Z" };
    expect(applyRemoteChange(tasks, { type: "upsert", task: changed }, new Map())).toEqual([changed, lab]);
  });

  it("ignores a version older than the one already shown", () => {
    const local = [{ ...essay, title: "Newer", updatedAt: "2026-12-01T12:00:00.000Z" }, lab];
    const older = { ...essay, title: "Older", updatedAt: "2026-12-01T11:00:00.000Z" };
    expect(applyRemoteChange(local, { type: "upsert", task: older }, new Map())).toBe(local);
  });

  it("keeps this tab's pending change on top of another tab's version", () => {
    const pending = new Map([["t1", [update(1, { status: "underway" })]]]);
    const changed = { ...essay, title: "Renamed", updatedAt: "2026-12-01T11:00:00.000Z" };
    expect(applyRemoteChange(tasks, { type: "upsert", task: changed }, pending)[0]).toEqual({
      ...changed,
      status: "underway",
    });
  });

  it("does not bring back a task this tab is deleting", () => {
    const pending = new Map([["t2", [del(1)]]]);
    const changed = { ...lab, title: "Renamed", updatedAt: "2026-12-01T11:00:00.000Z" };
    expect(applyRemoteChange([essay], { type: "upsert", task: changed }, pending)).toEqual([essay]);
  });

  it("removes a task deleted in another tab", () => {
    expect(applyRemoteChange(tasks, { type: "remove", id: "t1" }, new Map())).toEqual([lab]);
  });

  it("returns the same list for a change it cannot use", () => {
    expect(applyRemoteChange(tasks, { type: "remove", id: "missing" }, new Map())).toBe(tasks);
    expect(applyRemoteChange(tasks, { type: "upsert" }, new Map())).toBe(tasks);
    expect(applyRemoteChange(tasks, { type: "other" }, new Map())).toBe(tasks);
  });
});

describe("keepUnchanged", () => {
  it("returns the previous list when nothing changed", () => {
    const previous = [essay, lab];
    expect(keepUnchanged(previous, [{ ...essay }, { ...lab }])).toBe(previous);
  });

  it("reuses unchanged tasks and takes changed ones", () => {
    const changed = { ...lab, status: "completed" };
    const result = keepUnchanged([essay, lab], [{ ...essay }, changed]);
    expect(result[0]).toBe(essay);
    expect(result[1]).toBe(changed);
  });

  it("notices a different order, an addition or a removal", () => {
    expect(keepUnchanged([essay, lab], [{ ...lab }, { ...essay }])).toEqual([lab, essay]);
    expect(keepUnchanged([essay], [essay, lab])).toEqual([essay, lab]);
    expect(keepUnchanged([essay, lab], [essay])).toEqual([essay]);
  });
});
