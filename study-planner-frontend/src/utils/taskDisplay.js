// Pure helpers for showing tasks: labels, the deadline wording and the list order.
import { daysBetween, todayString } from "./dates";

export const STATUS_LABELS = {
  "not-started": "Not started",
  underway: "Underway",
  completed: "Completed",
};

export const PRIORITY_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// The relative wording next to a deadline, plus a tone for styling:
// "Overdue by 2 days" (overdue), "Due today" / "Due tomorrow" (soon), "Due in 5 days" (normal).
// A completed task is never overdue, so it gets no label.
export const deadlineStatus = (task, today = todayString()) => {
  if (task.status === "completed") return { label: null, tone: "done" };
  const days = daysBetween(today, task.deadline);
  if (days < 0) return { label: `Overdue by ${plural(-days, "day")}`, tone: "overdue" };
  if (days === 0) return { label: "Due today", tone: "soon" };
  if (days === 1) return { label: "Due tomorrow", tone: "soon" };
  return { label: `Due in ${plural(days, "day")}`, tone: "normal" };
};

// Nearest deadline first; on the same day, higher priority first, then by title.
// Returns a new array (never sorts the provider's list in place).
export const sortByDeadline = (tasks) =>
  [...tasks].sort(
    (a, b) =>
      a.deadline.localeCompare(b.deadline) ||
      (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1) ||
      a.title.localeCompare(b.title)
  );

// The modules the user has already used, for the form's suggestions: trimmed, without
// blanks or case-only duplicates (the first spelling wins), alphabetical.
export const moduleSuggestions = (tasks) => {
  const byKey = new Map();
  for (const task of tasks) {
    const name = (task.module ?? "").trim();
    const key = name.toLowerCase();
    if (name && !byKey.has(key)) byKey.set(key, name);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b));
};
