import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { TasksContext } from "./TasksContext";
import {
  initialTasksState,
  loadFailed,
  loadStarted,
  loadSucceeded,
  taskAdded,
  taskRemoved,
  taskReplaced,
  taskRestored,
  tasksReducer,
} from "./tasksReducer";
import * as api from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { shouldOfferHoursPrompt } from "../utils/completionHours";
import { addHours } from "../utils/hours";
import { LIMITS, serverFieldMessage } from "../utils/taskValidation";

// Starts in "loading": the provider only mounts for a logged-in user and fetches at once.
const startLoading = (state) => tasksReducer(state, loadStarted());

// A 401 is already handled centrally (the user is logged out with a message), so it
// does not also get a toast here.
const isSessionError = (err) => err?.status === 401;

// Why a request failed, for a toast. A 400's field messages are reworded the way the form
// shows them ("Deadline cannot be in the past", not "deadline cannot be in the past").
const failureReason = (err) => {
  const fieldMessages = Object.entries(err.details ?? {})
    .filter(([, message]) => typeof message === "string")
    .map(([field, message]) => serverFieldMessage(field, message));
  return fieldMessages.length > 0 ? `${fieldMessages.join(". ")}.` : err.message;
};

export function TasksProvider({ children }) {
  const { token } = useAuth();
  const toast = useToast();
  const [state, dispatch] = useReducer(tasksReducer, initialTasksState, startLoading);
  // The task whose actual hours the completion prompt is asking for (see changeStatus).
  const [hoursPromptId, setHoursPromptId] = useState(null);
  // Tasks already asked about in this session, so undoing and redoing a completion never
  // asks twice.
  const askedForHours = useRef(new Set());

  // The latest list, so the actions can take a snapshot for rollback without being
  // recreated on every change.
  const tasksRef = useRef(state.tasks);
  useEffect(() => {
    tasksRef.current = state.tasks;
  }, [state.tasks]);

  const fetchTasks = useCallback(
    async (signal) => {
      try {
        const tasks = await api.getTasks(token, undefined, { signal });
        dispatch(loadSucceeded(tasks));
      } catch (err) {
        if (err.name === "AbortError") return;
        dispatch(loadFailed(err.message));
      }
    },
    [token]
  );

  // The abort stops a response for an unmounted provider (StrictMode mounts twice in
  // development, and logging out unmounts it) from being applied.
  useEffect(() => {
    const controller = new AbortController();
    fetchTasks(controller.signal);
    return () => controller.abort();
  }, [fetchTasks]);

  const reload = useCallback(() => {
    dispatch(loadStarted());
    return fetchTasks();
  }, [fetchTasks]);

  // Not optimistic: the server assigns the id and defaults and may reject fields, which
  // the form needs to show. Rejects with the ApiError (its `details` map fields to messages).
  const create = useCallback(
    async (task) => {
      const saved = await api.createTask(token, task);
      dispatch(taskAdded(saved));
      return saved;
    },
    [token]
  );

  // Shows the change immediately, then swaps in the server's version. If the request
  // fails, the old version comes back and an error toast explains (unless failureMessage
  // returns null). The returned promise still rejects, so a form can show field errors.
  const applyOptimistic = useCallback(
    async (id, changes, send, failureMessage) => {
      const previous = tasksRef.current.find((task) => task._id === id);
      if (!previous) throw new Error("That task no longer exists.");

      dispatch(taskReplaced({ ...previous, ...changes }));
      try {
        const saved = await send();
        dispatch(taskReplaced(saved));
        return saved;
      } catch (err) {
        dispatch(taskReplaced(previous));
        const message = failureMessage(previous, err);
        if (message && !isSessionError(err)) toast.error(`${message} ${failureReason(err)}`);
        throw err;
      }
    },
    [toast]
  );

  // A 400 with field `details` comes from the edit form, which shows each message on its
  // field, so it does not also get a toast.
  const update = useCallback(
    (id, changes) =>
      applyOptimistic(
        id,
        changes,
        () => api.updateTask(token, id, changes),
        (task, err) => (err.details ? null : `Could not save "${task.title}", so your change was undone.`)
      ),
    [applyOptimistic, token]
  );

  // Every quick status control (task list, dashboard, board) comes through here, so this is
  // where a confirmed completion opens the prompt for actual hours, when shouldOfferHoursPrompt
  // says it is worth asking. The edit form uses update(), which has its own hours field.
  const changeStatus = useCallback(
    async (id, status) => {
      const before = tasksRef.current.find((task) => task._id === id);
      const saved = await applyOptimistic(
        id,
        { status },
        () => api.updateTaskStatus(token, id, status),
        (task) => `Could not update the status of "${task.title}", so it was changed back.`
      );
      if (before && !askedForHours.current.has(id) && shouldOfferHoursPrompt(before, saved)) {
        askedForHours.current.add(id);
        setHoursPromptId(id);
      }
      return saved;
    },
    [applyOptimistic, token]
  );

  const closeHoursPrompt = useCallback(() => setHoursPromptId(null), []);

  // Sets the total time spent on a task (the completion prompt's answer).
  const recordHours = useCallback(
    (id, actualHours) =>
      applyOptimistic(
        id,
        { actualHours },
        () => api.updateTask(token, id, { actualHours }),
        (task) => `Could not record the hours for "${task.title}", so they were not saved.`
      ),
    [applyOptimistic, token]
  );

  // Moving a task to another day (calendar drag or move mode). There is no form to show a
  // field error, so a failure always gets a toast.
  const reschedule = useCallback(
    (id, deadline) =>
      applyOptimistic(
        id,
        { deadline },
        () => api.updateTask(token, id, { deadline }),
        (task) => `Could not move "${task.title}", so it was put back.`
      ),
    [applyOptimistic, token]
  );

  // Adds `hours` to the time logged on a task (the dashboard's +30 min / +1 h). The new total
  // is worked out from the task as the client has it and sent as actualHours, capped at the
  // server's limit. A failure always gets a toast, since there is no form to show it.
  const logTime = useCallback(
    (id, hours) => {
      const task = tasksRef.current.find((t) => t._id === id);
      if (!task) return Promise.reject(new Error("That task no longer exists."));
      const actualHours = Math.min(addHours(task.actualHours ?? 0, hours), LIMITS.hours);
      return applyOptimistic(
        id,
        { actualHours },
        () => api.updateTask(token, id, { actualHours }),
        (previous) => `Could not log time on "${previous.title}", so it was undone.`
      );
    },
    [applyOptimistic, token]
  );

  // Removes the task immediately; if the server refuses, it goes back where it was.
  const remove = useCallback(
    async (id) => {
      const index = tasksRef.current.findIndex((task) => task._id === id);
      if (index === -1) throw new Error("That task no longer exists.");
      const previous = tasksRef.current[index];

      dispatch(taskRemoved(id));
      try {
        await api.deleteTask(token, id);
      } catch (err) {
        dispatch(taskRestored(previous, index));
        if (!isSessionError(err)) {
          toast.error(`Could not delete "${previous.title}", so it was put back. ${err.message}`);
        }
        throw err;
      }
    },
    [token, toast]
  );

  const value = useMemo(
    () => ({
      tasks: state.tasks,
      status: state.status,
      isLoading: state.status === "loading",
      error: state.error,
      reload,
      create,
      update,
      changeStatus,
      reschedule,
      logTime,
      remove,
      hoursPromptId,
      closeHoursPrompt,
      recordHours,
    }),
    [state, reload, create, update, changeStatus, reschedule, logTime, remove, hoursPromptId, closeHoursPrompt, recordHours]
  );

  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>;
}
