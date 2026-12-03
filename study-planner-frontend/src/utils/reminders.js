// Pure helpers for deadline reminders: which tasks the reminder centre lists, and which ones
// a browser notification should be shown for today.
import { addDays, isRealDate } from "./dates";
import { sortTasks } from "./taskFilters";

const isOpen = (task) => task.status !== "completed" && isRealDate(task.deadline);

// Tasks that need attention, grouped and in deadline order (then priority, then title).
// Completed tasks are never reminded about.
export const selectReminders = (tasks, today) => {
  const tomorrow = addDays(today, 1);
  const open = sortTasks(tasks.filter(isOpen), "deadline");
  const overdue = open.filter((task) => task.deadline < today);
  const dueToday = open.filter((task) => task.deadline === today);
  const dueTomorrow = open.filter((task) => task.deadline === tomorrow);
  return { overdue, dueToday, dueTomorrow, count: overdue.length + dueToday.length + dueTomorrow.length };
};

// The notification log is { taskId: "YYYY-MM-DD" }: the day each task was last notified.
// Anything else read back from storage is ignored.
export const parseNotifiedLog = (raw) => {
  try {
    const value = JSON.parse(raw);
    if (value === null || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, day]) => isRealDate(day)));
  } catch {
    return {};
  }
};

// Tasks due today or tomorrow (deadlines have no time, so "within 24 hours" is rounded to
// these two days) that have not been notified yet today.
export const tasksToNotify = (tasks, today, log) => {
  const tomorrow = addDays(today, 1);
  return sortTasks(tasks.filter(isOpen), "deadline").filter(
    (task) => (task.deadline === today || task.deadline === tomorrow) && log[task._id] !== today
  );
};

// A new log with `ids` marked as notified today. Entries from other days are dropped, so the
// log never grows beyond one day's tasks and each task can be notified again tomorrow.
export const markNotified = (log, ids, today) => {
  const next = Object.fromEntries(Object.entries(log).filter(([, day]) => day === today));
  for (const id of ids) next[id] = today;
  return next;
};
