// Pure helpers for the board: one column per status, what each column shows, its figures and
// the soft limit on work in progress.
import { formatHours, remainingHours, roundHours } from "./hours";
import { STATUSES } from "./taskValidation";

export const BOARD_COLUMNS = STATUSES;

export const DEFAULT_WIP_LIMIT = 3;
export const MIN_WIP_LIMIT = 1;
export const MAX_WIP_LIMIT = 20;

// A work-in-progress limit from user input or storage: a whole number in range, else null.
export const parseWipLimit = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const limit = Number(value);
  return Number.isInteger(limit) && limit >= MIN_WIP_LIMIT && limit <= MAX_WIP_LIMIT ? limit : null;
};

// The board's columns ARE the statuses, so the status filter and "Hide completed" do not
// remove tasks before grouping. The board filters by everything else, then columnHiddenBy()
// says which columns those two settings fold away. Same object back when nothing changes.
export const boardCriteria = (criteria) =>
  criteria.statuses.length === 0 && !criteria.hideCompleted
    ? criteria
    : { ...criteria, statuses: [], hideCompleted: false };

// Why a column's cards are folded away: "completed" (Hide completed), "status" (the status
// filter leaves this status out) or null (shown).
export const columnHiddenBy = (status, criteria) => {
  if (status === "completed" && criteria.hideCompleted) return "completed";
  if (criteria.statuses.length > 0 && !criteria.statuses.includes(status)) return "status";
  return null;
};

// { "not-started": [...], underway: [...], completed: [...] }, keeping the order of `tasks`
// (already sorted by the view's sort). A task with an unknown status is left out.
export const groupByStatus = (tasks) => {
  const groups = Object.fromEntries(BOARD_COLUMNS.map((status) => [status, []]));
  for (const task of tasks) {
    if (BOARD_COLUMNS.includes(task.status)) groups[task.status].push(task);
  }
  return groups;
};

// The figures in a column's heading. Completed work has nothing left, whatever its hours say,
// and a task with no estimate cannot add to the hours left, so those are counted separately.
export const columnStats = (tasks) => {
  const open = tasks.filter((task) => task.status !== "completed");
  return {
    count: tasks.length,
    remaining: roundHours(open.reduce((sum, task) => sum + remainingHours(task), 0)),
    unestimated: open.filter((task) => !((task.estimatedHours ?? 0) > 0)).length,
  };
};

const taskCount = (count) => (count === 1 ? "1 task" : `${count} tasks`);

// "3 tasks · 4.5 h left", "2 of 5 tasks · 1 h left" (filtered), "4 tasks" (completed).
// `total` is how many tasks have this status before any filter.
export const describeColumnStats = (status, stats, total = stats.count) => {
  const count = total === stats.count ? taskCount(stats.count) : `${stats.count} of ${taskCount(total)}`;
  return status === "completed" ? count : `${count} · ${formatHours(stats.remaining)} left`;
};

// The soft limit, counted over every underway task (filters change what is shown, not how
// much has been started). Going over is allowed; it only earns a warning.
export const checkWip = (count, limit) => ({
  over: count > limit,
  message: count > limit ? `${count} underway, your limit is ${limit}: consider finishing one first.` : null,
});

// What moving one more task into Underway would do, for move mode's announcement.
export const wipMoveWarning = (count, limit) =>
  count + 1 > limit ? `Moving it here makes ${count + 1} underway, over your limit of ${limit}.` : null;

// The column `step` places from `status` (-1 left, 1 right), stopping at either end.
export const neighbourColumn = (status, step) => {
  const index = BOARD_COLUMNS.indexOf(status) + step;
  return BOARD_COLUMNS[Math.min(Math.max(index, 0), BOARD_COLUMNS.length - 1)];
};
