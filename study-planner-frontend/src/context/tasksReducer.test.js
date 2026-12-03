import { describe, expect, it } from "vitest";
import {
  errorCleared,
  initialTasksState,
  loadFailed,
  loadStarted,
  loadSucceeded,
  remoteChanged,
  taskAdded,
  taskRemoved,
  taskReplaced,
  taskRestored,
  tasksReducer,
  tasksSynced,
} from "./tasksReducer";

const essay = { _id: "t1", title: "Essay", status: "not-started" };
const lab = { _id: "t2", title: "Lab report", status: "underway" };
const revision = { _id: "t3", title: "Revision", status: "completed" };

// Frozen, so any action that mutated the state instead of copying it would throw.
const freeze = (state) => Object.freeze({ ...state, tasks: Object.freeze(state.tasks.map(Object.freeze)) });

const ready = (tasks = [essay, lab, revision]) => freeze({ tasks, status: "ready", error: null });

const titles = (state) => state.tasks.map((task) => task.title);

describe("tasksReducer: loading", () => {
  it("starts idle with no tasks", () => {
    expect(initialTasksState).toEqual({ tasks: [], status: "idle", error: null });
  });

  it("loadStarted sets loading, keeps current tasks and clears an old error", () => {
    const state = freeze({ tasks: [essay], status: "error", error: "Offline" });
    expect(tasksReducer(state, loadStarted())).toEqual({ tasks: [essay], status: "loading", error: null });
  });

  it("loadSucceeded replaces the list and sets ready", () => {
    const state = freeze({ tasks: [essay], status: "loading", error: null });
    expect(tasksReducer(state, loadSucceeded([lab, revision]))).toEqual({
      tasks: [lab, revision],
      status: "ready",
      error: null,
    });
  });

  it("loadFailed records the message and keeps any tasks already shown", () => {
    const state = freeze({ tasks: [essay], status: "loading", error: null });
    expect(tasksReducer(state, loadFailed("Cannot reach the server"))).toEqual({
      tasks: [essay],
      status: "error",
      error: "Cannot reach the server",
    });
  });

  it("errorCleared removes the error only", () => {
    const state = freeze({ tasks: [essay], status: "error", error: "Offline" });
    expect(tasksReducer(state, errorCleared())).toEqual({ tasks: [essay], status: "error", error: null });
  });
});

describe("tasksReducer: changes", () => {
  it("taskAdded appends the new task", () => {
    const next = tasksReducer(ready([essay]), taskAdded(lab));
    expect(next.tasks).toEqual([essay, lab]);
  });

  it("taskReplaced swaps the task with the same id and keeps the others untouched", () => {
    const updated = { ...lab, title: "Lab report v2" };
    const next = tasksReducer(ready(), taskReplaced(updated));
    expect(titles(next)).toEqual(["Essay", "Lab report v2", "Revision"]);
    expect(next.tasks[0]).toBe(essay);
    expect(next.tasks[2]).toBe(revision);
  });

  it("taskReplaced with an unknown id leaves the list as it was", () => {
    const state = ready();
    expect(tasksReducer(state, taskReplaced({ _id: "nope", title: "Ghost" })).tasks).toEqual(state.tasks);
  });

  it("taskRemoved removes the task with that id", () => {
    expect(titles(tasksReducer(ready(), taskRemoved("t2")))).toEqual(["Essay", "Revision"]);
  });

  it("taskRemoved with an unknown id leaves the list as it was", () => {
    const state = ready();
    expect(tasksReducer(state, taskRemoved("nope")).tasks).toEqual(state.tasks);
  });

  it.each([
    [0, ["Lab report", "Essay", "Revision"]],
    [1, ["Essay", "Lab report", "Revision"]],
    [2, ["Essay", "Revision", "Lab report"]],
  ])("taskRestored puts the task back at index %i", (index, expected) => {
    expect(titles(tasksReducer(ready([essay, revision]), taskRestored(lab, index)))).toEqual(expected);
  });

  it("taskRestored clamps an index outside the list", () => {
    expect(titles(tasksReducer(ready([essay]), taskRestored(lab, 99)))).toEqual(["Essay", "Lab report"]);
    expect(titles(tasksReducer(ready([essay]), taskRestored(lab, -3)))).toEqual(["Lab report", "Essay"]);
  });

  it("taskRestored never duplicates a task that is already in the list", () => {
    const next = tasksReducer(ready(), taskRestored(lab, 0));
    expect(titles(next)).toEqual(["Lab report", "Essay", "Revision"]);
  });
});

describe("tasksReducer: rollback", () => {
  it("rolling back an optimistic edit restores the original list", () => {
    const original = ready();
    const optimistic = tasksReducer(original, taskReplaced({ ...lab, status: "completed" }));
    expect(optimistic.tasks[1].status).toBe("completed");

    const rolledBack = tasksReducer(optimistic, taskReplaced(lab));
    expect(rolledBack.tasks).toEqual(original.tasks);
  });

  it("rolling back an optimistic delete restores the task at its old position", () => {
    const original = ready();
    const index = original.tasks.findIndex((task) => task._id === "t2");
    const optimistic = tasksReducer(original, taskRemoved("t2"));
    expect(titles(optimistic)).toEqual(["Essay", "Revision"]);

    const rolledBack = tasksReducer(optimistic, taskRestored(lab, index));
    expect(rolledBack.tasks).toEqual(original.tasks);
  });
});

describe("tasksReducer: other actions", () => {
  it("returns the same state object for an unknown action", () => {
    const state = ready();
    expect(tasksReducer(state, { type: "tasks/unknown" })).toBe(state);
  });
});

describe("tasksReducer: sync", () => {
  it("tasksSynced replaces the list without a loading state", () => {
    const changed = { ...lab, status: "completed" };
    const next = tasksReducer(ready(), tasksSynced([essay, changed]));
    expect(next).toEqual({ tasks: [essay, changed], status: "ready", error: null });
    expect(next.tasks[0]).toBe(essay);
  });

  it("tasksSynced with an unchanged list returns the same state, so nothing re-renders", () => {
    const state = ready();
    expect(tasksReducer(state, tasksSynced([{ ...essay }, { ...lab }, { ...revision }]))).toBe(state);
  });

  it("tasksSynced recovers from a load error", () => {
    const state = freeze({ tasks: [], status: "error", error: "Offline" });
    expect(tasksReducer(state, tasksSynced([essay]))).toEqual({ tasks: [essay], status: "ready", error: null });
  });

  it("remoteChanged applies another tab's change, keeping this tab's pending writes on top", () => {
    const pending = new Map([["t2", [{ seq: 1, kind: "update", changes: { status: "completed" } }]]]);
    const next = tasksReducer(ready(), remoteChanged({ type: "upsert", task: { ...lab, title: "Lab v2" } }, pending));
    expect(next.tasks[1]).toEqual({ ...lab, title: "Lab v2", status: "completed" });
  });

  it("remoteChanged removes a task deleted in another tab", () => {
    expect(titles(tasksReducer(ready(), remoteChanged({ type: "remove", id: "t1" }, new Map())))).toEqual([
      "Lab report",
      "Revision",
    ]);
  });

  it("remoteChanged is ignored until the list has loaded", () => {
    const state = freeze({ tasks: [], status: "loading", error: null });
    expect(tasksReducer(state, remoteChanged({ type: "upsert", task: essay }, new Map()))).toBe(state);
  });
});
