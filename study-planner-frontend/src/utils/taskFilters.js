// Pure helpers for filtering and sorting tasks. Every task view (list now, calendar and board
// later) describes what it shows with one plain "criteria" object, kept in the URL:
//
//   q              search text as typed
//   modules        module names (any of them)
//   statuses       task statuses (any of them)
//   priorities     priorities (any of them)
//   due            "" | "overdue" | "today" | "week" | "month" | "custom"
//   from, to       "YYYY-MM-DD" or "", only used when due is "custom"
//   sort           "deadline" | "priority" | "newest" | "title"
//   hideCompleted  leave completed tasks out
//
// Within one group any selected value matches; across groups every group has to match.
import { addDays, formatDate, isRealDate, toDateString } from "./dates";
import { PRIORITY_LABELS, PRIORITY_RANK, STATUS_LABELS } from "./taskDisplay";
import { matchesSearch, searchTokens } from "./taskSearch";

export const SORT_OPTIONS = [
  { value: "deadline", label: "Deadline" },
  { value: "priority", label: "Priority" },
  { value: "newest", label: "Newest first" },
  { value: "title", label: "Title A–Z" },
];
export const SORT_KEYS = SORT_OPTIONS.map((option) => option.value);

// `label` is the radio button, `chip` the wording of the active-filter chip.
export const DEADLINE_PRESETS = [
  { value: "overdue", label: "Overdue", chip: "Overdue" },
  { value: "today", label: "Due today", chip: "Due today" },
  { value: "week", label: "Next 7 days", chip: "Due in the next 7 days" },
  { value: "month", label: "This month", chip: "Due this month" },
];
export const DUE_VALUES = [...DEADLINE_PRESETS.map((preset) => preset.value), "custom"];

export const DEFAULT_CRITERIA = Object.freeze({
  q: "",
  modules: Object.freeze([]),
  statuses: Object.freeze([]),
  priorities: Object.freeze([]),
  due: "",
  from: "",
  to: "",
  sort: "deadline",
  hideCompleted: false,
});

const isCompleted = (task) => task.status === "completed";

// The first and last day of today's calendar month. Day 0 of the next month is the last
// day of this one, so month lengths and leap years come from Date itself.
const monthRange = (today) => {
  const [year, month] = today.split("-").map(Number);
  return { from: `${today.slice(0, 7)}-01`, to: toDateString(new Date(year, month, 0)) };
};

// The inclusive deadline range a deadline filter stands for, or null for no deadline filter.
// Either end may be missing (an open-ended custom range, or "overdue" which has no start).
export const deadlineRange = ({ due, from = "", to = "" }, today) => {
  switch (due) {
    case "overdue":
      return { from: "", to: addDays(today, -1) };
    case "today":
      return { from: today, to: today };
    case "week":
      return { from: today, to: addDays(today, 6) };
    case "month":
      return monthRange(today);
    case "custom":
      return from || to ? { from, to } : null;
    default:
      return null;
  }
};

export const hasDeadlineFilter = ({ due, from, to }) =>
  DEADLINE_PRESETS.some((preset) => preset.value === due) || (due === "custom" && Boolean(from || to));

// Field errors for the custom range, in the same { field: message } shape as the task form.
// Empty when the range can be applied. Either end may be blank (an open-ended range).
export const validateDateRange = ({ from = "", to = "" }) => {
  const errors = {};
  if (from && !isRealDate(from)) errors.from = "Enter a real date";
  if (to && !isRealDate(to)) errors.to = "Enter a real date";
  if (!errors.from && !errors.to && from && to && from > to) {
    errors.to = "To date cannot be before the From date";
  }
  return errors;
};

const lowerSet = (values) => new Set(values.map((value) => value.trim().toLowerCase()));

// One test function for the criteria, so the search words and sets are worked out once
// per filtering pass rather than once per task.
const taskPredicate = (criteria, today) => {
  const tokens = searchTokens(criteria.q);
  const modules = lowerSet(criteria.modules);
  const range = deadlineRange(criteria, today);

  return (task) => {
    if (criteria.hideCompleted && isCompleted(task)) return false;
    if (criteria.statuses.length > 0 && !criteria.statuses.includes(task.status)) return false;
    if (criteria.priorities.length > 0 && !criteria.priorities.includes(task.priority)) return false;
    if (modules.size > 0 && !modules.has((task.module ?? "").trim().toLowerCase())) return false;
    if (range) {
      // A completed task is never overdue (the card does not call it that either).
      if (criteria.due === "overdue" && isCompleted(task)) return false;
      if (range.from && task.deadline < range.from) return false;
      if (range.to && task.deadline > range.to) return false;
    }
    return matchesSearch(task, tokens);
  };
};

export const matchesCriteria = (task, criteria, today) => taskPredicate(criteria, today)(task);

export const filterTasks = (tasks, criteria, today) => tasks.filter(taskPredicate(criteria, today));

// Natural, case-insensitive title order ("Lab 2" before "Lab 10").
const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

const compareText = (a = "", b = "") => (a < b ? -1 : a > b ? 1 : 0);
const rank = (task) => PRIORITY_RANK[task.priority] ?? PRIORITY_RANK.medium;

const byDeadline = (a, b) => compareText(a.deadline, b.deadline);
const byPriority = (a, b) => rank(a) - rank(b);
const byTitle = (a, b) => collator.compare(a.title, b.title);
// createdAt is an ISO timestamp, so text order is time order. Missing counts as oldest.
const byNewest = (a, b) => compareText(String(b.createdAt ?? ""), String(a.createdAt ?? ""));
const completedLast = (a, b) => Number(isCompleted(a)) - Number(isCompleted(b));

// Each sort, with the tie-breakers that follow it.
const SORT_CHAINS = {
  deadline: [byDeadline, byPriority, byTitle],
  priority: [byPriority, byDeadline, byTitle],
  newest: [byNewest, byDeadline, byTitle],
  title: [byTitle, byDeadline, byPriority],
};

// Returns a new array. Completed tasks always come after unfinished ones, whatever the sort.
export const sortTasks = (tasks, sort = "deadline") => {
  const chain = [completedLast, ...SORT_CHAINS[SORT_KEYS.includes(sort) ? sort : "deadline"]];
  return [...tasks].sort((a, b) => {
    for (const compare of chain) {
      const result = compare(a, b);
      if (result !== 0) return result;
    }
    return 0;
  });
};

// Hiding completed tasks and filtering for them contradict each other, so one always gives
// way: ticking the Completed status shows completed tasks again (this rule, also applied to
// URLs), and hiding them takes Completed out of the status filter (setHideCompleted).
export const normalizeCriteria = (criteria) =>
  criteria.hideCompleted && criteria.statuses.includes("completed")
    ? { ...criteria, hideCompleted: false }
    : criteria;

export const setHideCompleted = (criteria, hide) =>
  hide
    ? { ...criteria, hideCompleted: true, statuses: criteria.statuses.filter((s) => s !== "completed") }
    : { ...criteria, hideCompleted: false };

// Keeps only modules the user actually has (case-insensitively), in their stored spelling,
// so a tampered or out-of-date ?module= is ignored. Returns the same object when nothing
// changes, which keeps memoised values stable.
export const restrictToModules = (criteria, knownModules) => {
  const byKey = new Map(knownModules.map((name) => [name.toLowerCase(), name]));
  const modules = [
    ...new Set(criteria.modules.map((name) => byKey.get(name.trim().toLowerCase())).filter(Boolean)),
  ];
  const unchanged =
    modules.length === criteria.modules.length && modules.every((name, i) => name === criteria.modules[i]);
  return unchanged ? criteria : { ...criteria, modules };
};

// Search and filters cleared; the sort and the completed-task setting are view preferences
// and stay as they are.
export const clearFilters = (criteria) => ({
  ...DEFAULT_CRITERIA,
  sort: criteria.sort,
  hideCompleted: criteria.hideCompleted,
});

const deadlineChipLabel = ({ due, from, to }, today) => {
  if (due !== "custom") return DEADLINE_PRESETS.find((preset) => preset.value === due)?.chip;
  const date = (value) => formatDate(value, { today });
  if (from && to) return from === to ? `Due ${date(from)}` : `Due ${date(from)} – ${date(to)}`;
  return from ? `Due from ${date(from)}` : `Due by ${date(to)}`;
};

const without = (key, value) => (criteria) => ({
  ...criteria,
  [key]: criteria[key].filter((item) => item !== value),
});

// One removable chip per active search or filter value: { id, label, remove(criteria) }.
export const filterChips = (criteria, today) => {
  const chips = [];
  const q = criteria.q.trim();
  if (q) chips.push({ id: "q", label: `Search: “${q}”`, remove: (c) => ({ ...c, q: "" }) });
  for (const name of criteria.modules) {
    chips.push({ id: `module:${name}`, label: `Module: ${name}`, remove: without("modules", name) });
  }
  for (const status of criteria.statuses) {
    chips.push({ id: `status:${status}`, label: `Status: ${STATUS_LABELS[status]}`, remove: without("statuses", status) });
  }
  for (const priority of criteria.priorities) {
    chips.push({
      id: `priority:${priority}`,
      label: `Priority: ${PRIORITY_LABELS[priority]}`,
      remove: without("priorities", priority),
    });
  }
  if (hasDeadlineFilter(criteria)) {
    chips.push({
      id: "due",
      label: deadlineChipLabel(criteria, today),
      remove: (c) => ({ ...c, due: "", from: "", to: "" }),
    });
  }
  return chips;
};

// How many filters are set inside the filter panel (search is outside it), for its badge.
export const countPanelFilters = (criteria) =>
  criteria.modules.length +
  criteria.statuses.length +
  criteria.priorities.length +
  (hasDeadlineFilter(criteria) ? 1 : 0);

export const hasActiveFilters = (criteria) => criteria.q.trim() !== "" || countPanelFilters(criteria) > 0;

const listFormat = new Intl.ListFormat("en-GB", { type: "conjunction" });

// The explanation shown when nothing matches, e.g.
// No tasks match “zzz” with these filters: Status: Completed and Module: Maths.
export const describeNoResults = (criteria, today) => {
  const q = criteria.q.trim();
  const filters = filterChips(criteria, today)
    .filter((chip) => chip.id !== "q")
    .map((chip) => chip.label);
  const list = listFormat.format(filters);
  if (q && filters.length > 0) return `No tasks match “${q}” with these filters: ${list}.`;
  if (q) return `No tasks match “${q}”.`;
  if (filters.length > 0) return `No tasks match these filters: ${list}.`;
  return "No tasks to show.";
};
