import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { TasksContext } from "./TasksContext";
import {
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
import * as api from "../services/api";
import { TASKS_CHANNEL, openTabChannel } from "../services/tabChannel";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { useVisiblePolling } from "../hooks/useVisiblePolling";
import { shouldOfferHoursPrompt } from "../utils/completionHours";
import { addHours } from "../utils/hours";
import { LIMITS, serverFieldMessage } from "../utils/taskValidation";
import { mergeServerTasks, overlayPending } from "../utils/taskSync";
import { decodeTokenPayload } from "../utils/token";

const MESSAGE_VERSION = 1;

// Starts in "loading": the provider only mounts for a logged-in user and fetches at once.
const startLoading = (state) => tasksReducer(state, loadStarted());

// A 401 is already handled centrally (the user is logged out with a message), so it
// does not also get a toast here.
const isSessionError = (err) => err?.status === 401;

// A 404 for a task this tab still shows means it was deleted in another tab or on another device.
const isGone = (err) => err?.status === 404;

const deletedElsewhere = (title) => `"${title}" was deleted in another tab or on another device.`;

// Why a request failed, for a toast. A 400's field messages are reworded the way the form
// shows them ("Deadline cannot be in the past", not "deadline cannot be in the past").
const failureReason = (err) => {
  const fieldMessages = Object.entries(err.details ?? {})
    .filter(([, message]) => typeof message === "string")
    .map(([field, message]) => serverFieldMessage(field, message));
  return fieldMessages.length > 0 ? `${fieldMessages.join(". ")}.` : err.message;
};

// A copy of the pending writes for an action, so the reducer never reads a Map that changes later.
const snapshot = (pending) => new Map([...pending].map(([id, entries]) => [id, [...entries]]));

// Keeping the list fresh (see also utils/taskSync.js and hooks/useVisiblePolling.js):
//
// - Other tabs: after the server confirms a change, it is posted on a BroadcastChannel and
//   applied in every other tab at once, with no request.
// - Other devices: a background sync fetches the list every 30 s while the tab is visible,
//   and straight away when the tab is shown or focused again.
//
// Stale data is kept out in two ways:
// 1. `syncGenRef` counts everything that changes what this tab knows: a local write starting
//    or settling, or another tab's change arriving. A sync remembers the count when it is
//    sent and is thrown away if the count has moved by the time the response arrives (the
//    response may predate that change), and another sync follows a second later.
// 2. `pendingRef` lists the optimistic writes still on their way to the server. A sync that
//    is used has these laid back on top (mergeServerTasks), so they never flicker away.
// Open edit forms keep their own copy of the values (useForm), so a sync never touches them.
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

  const pendingRef = useRef(new Map());
  const syncGenRef = useRef(0);
  const writeSeqRef = useRef(0);
  const syncControllerRef = useRef(null);
  const channelRef = useRef(null);

  // Messages are tagged with the user id from the token. Tabs share one session, but this
  // check means a message can never change another user's list during a switch.
  const userId = useMemo(() => decodeTokenPayload(token)?.userId ?? null, [token]);

  const knowledgeChanged = useCallback(() => {
    syncGenRef.current += 1;
  }, []);

  const beginWrite = useCallback(
    (id, entry) => {
      const seq = ++writeSeqRef.current;
      pendingRef.current.set(id, [...(pendingRef.current.get(id) ?? []), { seq, ...entry }]);
      knowledgeChanged();
      return seq;
    },
    [knowledgeChanged]
  );

  const endWrite = useCallback(
    (id, seq) => {
      const rest = (pendingRef.current.get(id) ?? []).filter((entry) => entry.seq !== seq);
      if (rest.length > 0) pendingRef.current.set(id, rest);
      else pendingRef.current.delete(id);
      knowledgeChanged();
    },
    [knowledgeChanged]
  );

  // Only confirmed server versions are ever sent, never an optimistic or rolled-back one.
  const broadcast = useCallback(
    (message) => channelRef.current?.post({ v: MESSAGE_VERSION, user: userId, ...message }),
    [userId]
  );

  useEffect(() => {
    if (!userId) return undefined;
    const channel = openTabChannel(TASKS_CHANNEL);
    channelRef.current = channel;
    const unsubscribe = channel.subscribe((message) => {
      if (message?.v !== MESSAGE_VERSION || message.user !== userId) return;
      knowledgeChanged();
      dispatch(remoteChanged(message, snapshot(pendingRef.current)));
    });
    return () => {
      unsubscribe();
      channel.close();
      channelRef.current = null;
    };
  }, [userId, knowledgeChanged]);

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

  // One background sync (run by useVisiblePolling, which never starts two at once). Failures
  // are silent: the current list stays, and a 401 logs out through the central handler.
  const syncTasks = useCallback(async () => {
    const sentGen = syncGenRef.current;
    const controller = new AbortController();
    syncControllerRef.current = controller;
    try {
      const fresh = await api.getTasks(token, undefined, { signal: controller.signal });
      if (!Array.isArray(fresh)) return "failed";
      if (sentGen !== syncGenRef.current) return "retry";
      dispatch(tasksSynced(mergeServerTasks(fresh, pendingRef.current)));
      return "ok";
    } catch (err) {
      return err.name === "AbortError" ? "ok" : "failed";
    } finally {
      if (syncControllerRef.current === controller) syncControllerRef.current = null;
    }
  }, [token]);

  useEffect(() => () => syncControllerRef.current?.abort(), []);

  const requestSync = useVisiblePolling(syncTasks, { enabled: state.status === "ready" });

  // "Try again" after a failed load. A background sync still in flight is cancelled first.
  const reload = useCallback(() => {
    syncControllerRef.current?.abort();
    dispatch(loadStarted());
    return fetchTasks();
  }, [fetchTasks]);

  // Not optimistic: the server assigns the id and defaults and may reject fields, which
  // the form needs to show. Rejects with the ApiError (its `details` map fields to messages).
  const create = useCallback(
    async (task) => {
      knowledgeChanged();
      try {
        const saved = await api.createTask(token, task);
        dispatch(taskAdded(saved));
        broadcast({ type: "upsert", task: saved });
        return saved;
      } finally {
        knowledgeChanged();
      }
    },
    [token, broadcast, knowledgeChanged]
  );

  // Shows the change immediately, then swaps in the server's version (with any other writes
  // to the same task that are still pending laid on top). If the request fails, the old
  // version comes back and an error toast explains (unless failureMessage returns null), and
  // a sync is requested in case the old version is out of date. If the task has been deleted
  // elsewhere it is removed instead. The returned promise still rejects, so a form can show
  // field errors.
  const applyOptimistic = useCallback(
    async (id, changes, send, failureMessage) => {
      const previous = tasksRef.current.find((task) => task._id === id);
      if (!previous) throw new Error("That task no longer exists.");

      const seq = beginWrite(id, { kind: "update", changes });
      dispatch(taskReplaced({ ...previous, ...changes }));
      try {
        const saved = await send();
        endWrite(id, seq);
        dispatch(taskReplaced(overlayPending(saved, pendingRef.current.get(id) ?? [])));
        broadcast({ type: "upsert", task: saved });
        return saved;
      } catch (err) {
        endWrite(id, seq);
        if (isGone(err)) {
          dispatch(taskRemoved(id));
          toast.error(deletedElsewhere(previous.title));
          throw err;
        }
        dispatch(taskReplaced(previous));
        const message = failureMessage(previous, err);
        if (message && !isSessionError(err)) toast.error(`${message} ${failureReason(err)}`);
        if (!isSessionError(err)) requestSync();
        throw err;
      }
    },
    [toast, broadcast, requestSync, beginWrite, endWrite]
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

  // Removes the task immediately; if the server refuses, it goes back where it was. A 404
  // means it was already deleted elsewhere, which is what the user wanted.
  const remove = useCallback(
    async (id) => {
      const index = tasksRef.current.findIndex((task) => task._id === id);
      if (index === -1) throw new Error("That task no longer exists.");
      const previous = tasksRef.current[index];

      const seq = beginWrite(id, { kind: "delete" });
      dispatch(taskRemoved(id));
      try {
        await api.deleteTask(token, id);
      } catch (err) {
        endWrite(id, seq);
        if (isGone(err)) {
          broadcast({ type: "remove", id });
          return;
        }
        dispatch(taskRestored(previous, index));
        if (!isSessionError(err)) {
          toast.error(`Could not delete "${previous.title}", so it was put back. ${err.message}`);
          requestSync();
        }
        throw err;
      }
      endWrite(id, seq);
      broadcast({ type: "remove", id });
    },
    [token, toast, broadcast, requestSync, beginWrite, endWrite]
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
