// Pure helpers for keeping the task list fresh without losing changes still on their way to
// the server. The provider keeps a list of pending optimistic writes per task:
//
//   pending: Map<taskId, Array<{ seq, kind: "update" | "delete", changes }>>
//
// Entries are added when an optimistic write starts and removed when it settles, in start
// order. Whatever fresh data arrives (a background sync or a change from another tab), these
// writes are laid back on top, so the user never sees their own change flicker away.

const NO_ENTRIES = [];

const entriesFor = (pending, id) => pending.get(id) ?? NO_ENTRIES;

const hasPendingDelete = (entries) => entries.some((entry) => entry.kind === "delete");

// The task with every pending update applied on top, oldest first.
export const overlayPending = (task, entries) =>
  entries.reduce((current, entry) => (entry.kind === "update" ? { ...current, ...entry.changes } : current), task);

// The server's list (and order), with pending updates applied and pending deletes left out.
// Tasks only the client has are dropped: creating is not optimistic, so a task missing from a
// fresh response really has gone. A response that started before a local write settled is
// discarded by the provider before it gets here (see TasksProvider).
export const mergeServerTasks = (serverTasks, pending) =>
  serverTasks
    .filter((task) => !hasPendingDelete(entriesFor(pending, task._id)))
    .map((task) => overlayPending(task, entriesFor(pending, task._id)));

const timeOf = (task) => {
  const time = Date.parse(task?.updatedAt ?? "");
  return Number.isNaN(time) ? null : time;
};

// True when `incoming` is known to be an older version than `local`. Messages from two tabs
// can arrive in either order; one without timestamps is never treated as older.
const isOlder = (incoming, local) => {
  const incomingTime = timeOf(incoming);
  const localTime = timeOf(local);
  return incomingTime !== null && localTime !== null && incomingTime < localTime;
};

// Applies a change another tab has had confirmed by the server:
//   { type: "upsert", task }  created or changed
//   { type: "remove", id }    deleted
// Returns the same array when nothing changes.
export const applyRemoteChange = (tasks, message, pending) => {
  if (message.type === "remove") {
    return tasks.some((task) => task._id === message.id) ? tasks.filter((task) => task._id !== message.id) : tasks;
  }
  if (message.type !== "upsert" || !message.task?._id) return tasks;

  const incoming = message.task;
  const entries = entriesFor(pending, incoming._id);
  if (hasPendingDelete(entries)) return tasks;

  const index = tasks.findIndex((task) => task._id === incoming._id);
  if (index === -1) return [...tasks, overlayPending(incoming, entries)];
  if (isOlder(incoming, tasks[index])) return tasks;

  const next = [...tasks];
  next[index] = overlayPending(incoming, entries);
  return next;
};

const sameTask = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

// `next`, but reusing the objects from `previous` for tasks that have not changed, and
// `previous` itself when nothing has. A background sync that finds no changes then causes no
// re-render, and unchanged tasks keep their identity for memoised views.
export const keepUnchanged = (previous, next) => {
  const byId = new Map(previous.map((task) => [task._id, task]));
  const merged = next.map((task) => {
    const old = byId.get(task._id);
    return old && sameTask(old, task) ? old : task;
  });
  const unchanged = merged.length === previous.length && merged.every((task, index) => task === previous[index]);
  return unchanged ? previous : merged;
};
