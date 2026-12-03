// Pure state transitions for the task list. No API calls or side effects here: the
// provider calls the API and dispatches these actions, which keeps every transition
// unit-testable on its own.
//
// status: "idle"    nothing requested yet
//         "loading" the list is being fetched
//         "ready"   tasks hold the server's list (possibly with optimistic changes on top)
//         "error"   the last fetch failed; `error` says why
// `error` is only about loading the list. A failed create/update/delete is reported to
// the caller (and as a toast) and rolled back, so the list stays usable.

import { applyRemoteChange, keepUnchanged } from "../utils/taskSync";

export const initialTasksState = { tasks: [], status: "idle", error: null };

export const TASK_ACTIONS = {
  LOAD_STARTED: "tasks/loadStarted",
  LOAD_SUCCEEDED: "tasks/loadSucceeded",
  LOAD_FAILED: "tasks/loadFailed",
  ADDED: "tasks/added",
  REPLACED: "tasks/replaced",
  REMOVED: "tasks/removed",
  RESTORED: "tasks/restored",
  ERROR_CLEARED: "tasks/errorCleared",
  SYNCED: "tasks/synced",
  REMOTE_CHANGED: "tasks/remoteChanged",
};

export const loadStarted = () => ({ type: TASK_ACTIONS.LOAD_STARTED });

export const loadSucceeded = (tasks) => ({ type: TASK_ACTIONS.LOAD_SUCCEEDED, tasks });

export const loadFailed = (error) => ({ type: TASK_ACTIONS.LOAD_FAILED, error });

// A task the server has just created.
export const taskAdded = (task) => ({ type: TASK_ACTIONS.ADDED, task });

// Swaps in a new version of an existing task (matched by _id). Used three ways: the
// optimistic edit, the server's confirmed version, and the rollback to the old version.
export const taskReplaced = (task) => ({ type: TASK_ACTIONS.REPLACED, task });

export const taskRemoved = (id) => ({ type: TASK_ACTIONS.REMOVED, id });

// Puts a removed task back at its old position (rollback of a failed delete).
export const taskRestored = (task, index) => ({ type: TASK_ACTIONS.RESTORED, task, index });

export const errorCleared = () => ({ type: TASK_ACTIONS.ERROR_CLEARED });

// A background refresh: `tasks` is the server's list already merged with pending optimistic
// changes (mergeServerTasks). Unlike loadSucceeded there is no loading state before it.
export const tasksSynced = (tasks) => ({ type: TASK_ACTIONS.SYNCED, tasks });

// A change another tab has had confirmed ({ type: "upsert", task } or { type: "remove", id }).
// `pending` is a copy of this tab's pending writes, so the reducer stays pure.
export const remoteChanged = (message, pending) => ({ type: TASK_ACTIONS.REMOTE_CHANGED, message, pending });

export function tasksReducer(state, action) {
  switch (action.type) {
    case TASK_ACTIONS.LOAD_STARTED:
      return { ...state, status: "loading", error: null };

    case TASK_ACTIONS.LOAD_SUCCEEDED:
      return { tasks: action.tasks, status: "ready", error: null };

    case TASK_ACTIONS.LOAD_FAILED:
      return { ...state, status: "error", error: action.error };

    case TASK_ACTIONS.ADDED:
      return { ...state, tasks: [...state.tasks, action.task] };

    case TASK_ACTIONS.REPLACED:
      return {
        ...state,
        tasks: state.tasks.map((task) => (task._id === action.task._id ? action.task : task)),
      };

    case TASK_ACTIONS.REMOVED:
      return { ...state, tasks: state.tasks.filter((task) => task._id !== action.id) };

    case TASK_ACTIONS.RESTORED: {
      // Leave out any copy already in the list, so restoring twice cannot duplicate it.
      const others = state.tasks.filter((task) => task._id !== action.task._id);
      const index = Math.min(Math.max(action.index, 0), others.length);
      return {
        ...state,
        tasks: [...others.slice(0, index), action.task, ...others.slice(index)],
      };
    }

    case TASK_ACTIONS.ERROR_CLEARED:
      return { ...state, error: null };

    case TASK_ACTIONS.SYNCED: {
      const tasks = keepUnchanged(state.tasks, action.tasks);
      if (tasks === state.tasks && state.status === "ready" && state.error === null) return state;
      return { tasks, status: "ready", error: null };
    }

    // Only applied to a loaded list: a list still loading will include the change anyway.
    case TASK_ACTIONS.REMOTE_CHANGED: {
      if (state.status !== "ready") return state;
      const tasks = applyRemoteChange(state.tasks, action.message, action.pending);
      return tasks === state.tasks ? state : { ...state, tasks };
    }

    default:
      return state;
  }
}
