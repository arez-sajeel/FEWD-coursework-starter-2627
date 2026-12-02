// Pure helpers for the calendar view. Every day is a "YYYY-MM-DD" string and every month a
// "YYYY-MM" string, never a Date kept around. Arithmetic goes through Date.UTC: UTC has no
// clock changes, so a day is always exactly one day long and a 23- or 25-hour local day at
// the end of March or October can never skip or repeat a date in the grid.
import { LOCALE, addDays, dateParts, daysBetween, formatDate, fromUtc } from "./dates";
import { PRIORITY_LABELS, STATUS_LABELS, deadlineStatus } from "./taskDisplay";
import { taskToFormValues, validateTaskForm } from "./taskValidation";

// A four-digit year from 1000 (Date.UTC reads years 0-99 as 1900-1999) and month 01-12.
const MONTH_PATTERN = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/;

const pad = (n) => String(n).padStart(2, "0");

const utcDate = (date) => {
  const [year, month, day] = dateParts(date);
  return new Date(Date.UTC(year, month - 1, day));
};

// "2026-12" for a valid month, otherwise null. Never throws (the value comes from the URL).
export const parseMonth = (text) => (typeof text === "string" && MONTH_PATTERN.test(text) ? text : null);

export const monthOf = (date) => date.slice(0, 7);

// Date.UTC rolls month 13 over into January of the next year, and month 0 back into December.
export const addMonths = (month, count) => {
  const [year, monthNumber] = dateParts(month);
  return fromUtc(new Date(Date.UTC(year, monthNumber - 1 + count, 1))).slice(0, 7);
};

// Day 0 of the next month is the last day of this one, so leap years come from Date itself.
export const daysInMonth = (month) => {
  const [year, monthNumber] = dateParts(month);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
};

// 0 for Monday to 6 for Sunday (getUTCDay counts from Sunday).
export const weekdayIndex = (date) => (utcDate(date).getUTCDay() + 6) % 7;

// The weeks shown for a month, Monday first: only the weeks the month touches (4 to 6), each
// seven { date, inMonth } days, including the end of the month before and the start of the next.
export const monthGrid = (month) => {
  const first = `${month}-01`;
  const offset = weekdayIndex(first);
  const start = addDays(first, -offset);
  const weekCount = Math.ceil((offset + daysInMonth(month)) / 7);
  return Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = addDays(start, week * 7 + day);
      return { date, inMonth: monthOf(date) === month };
    })
  );
};

// Formatted in UTC, matching the UTC dates built above, so the time zone cannot shift the day.
const monthTitleFormat = new Intl.DateTimeFormat(LOCALE, { month: "long", year: "numeric", timeZone: "UTC" });
const longDateFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const shortMonthFormat = new Intl.DateTimeFormat(LOCALE, { month: "short", timeZone: "UTC" });

// "December 2026"
export const formatMonthTitle = (month) => monthTitleFormat.format(utcDate(`${month}-01`));

// "Saturday 5 December", or "Monday 4 January 2027" outside this year. The year is added by
// hand because en-GB's own long format with a year puts a comma after the weekday.
export const formatLongDate = (date, today) => {
  const text = longDateFormat.format(utcDate(date));
  return date.slice(0, 4) === today.slice(0, 4) ? text : `${text} ${date.slice(0, 4)}`;
};

// "Dec", for the first day of a month in the grid.
export const formatShortMonth = (date) => shortMonthFormat.format(utcDate(date));

const sameDayInMonth = (date, count) => {
  const month = addMonths(monthOf(date), count);
  const day = Math.min(dateParts(date)[2], daysInMonth(month));
  return `${month}-${pad(day)}`;
};

// The day a key moves to from `date` in the month grid, or null for any other key.
// PageUp/PageDown keep the day number, clamped to the shorter month (31 January -> 28 February).
export const dateForKey = (date, key) => {
  switch (key) {
    case "ArrowLeft":
      return addDays(date, -1);
    case "ArrowRight":
      return addDays(date, 1);
    case "ArrowUp":
      return addDays(date, -7);
    case "ArrowDown":
      return addDays(date, 7);
    case "Home":
      return addDays(date, -weekdayIndex(date));
    case "End":
      return addDays(date, 6 - weekdayIndex(date));
    case "PageUp":
      return sameDayInMonth(date, -1);
    case "PageDown":
      return sameDayInMonth(date, 1);
    default:
      return null;
  }
};

// Map of deadline -> tasks, keeping the order the tasks arrive in (already sorted by the page).
export const tasksByDeadline = (tasks) => {
  const byDate = new Map();
  for (const task of tasks) {
    const list = byDate.get(task.deadline);
    if (list) list.push(task);
    else byDate.set(task.deadline, [task]);
  }
  return byDate;
};

// What fits in a day cell. With more than `max` tasks, the last slot becomes "+N more", so a
// crowded day is never taller than a full one.
export const splitDayTasks = (tasks, max = 3) =>
  tasks.length <= max
    ? { shown: tasks, hiddenCount: 0 }
    : { shown: tasks.slice(0, max - 1), hiddenCount: tasks.length - (max - 1) };

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

const isOverdue = (task, today) => deadlineStatus(task, today).tone === "overdue";

// The day's accessible name: "Saturday 5 December, 2 tasks, 1 overdue".
export const describeDay = ({ date, today, tasks }) => {
  const parts = [formatLongDate(date, today)];
  if (date === today) parts.push("today");
  parts.push(tasks.length === 0 ? "no tasks" : plural(tasks.length, "task"));
  const overdue = tasks.filter((task) => isOverdue(task, today)).length;
  if (overdue > 0) parts.push(`${overdue} overdue`);
  const completed = tasks.filter((task) => task.status === "completed").length;
  if (completed > 0) parts.push(`${completed} completed`);
  return parts.join(", ");
};

export const hasSpan = (task) => Boolean(task.startDate) && task.startDate < task.deadline;

// A task's accessible name in the calendar: "Essay, high priority, not started, overdue,
// from Tue 1 Dec". The chip itself only has room for the title and icons.
export const describeTaskChip = (task, today) => {
  const parts = [
    task.title,
    `${(PRIORITY_LABELS[task.priority] ?? task.priority).toLowerCase()} priority`,
    (STATUS_LABELS[task.status] ?? task.status).toLowerCase(),
  ];
  if (isOverdue(task, today)) parts.push("overdue");
  if (hasSpan(task)) parts.push(`from ${formatDate(task.startDate, { today })}`);
  return parts.join(", ");
};

// The span bars for one week row: each task with a start date is cut to the part inside this
// week (startCol..endCol, 0 = Monday) and given a lane, a row of bars. Lanes are filled
// greedily: segments in order of where they start (longer first on a tie), each in the first
// lane that is free by then. Segments past `maxLanes` are left out; their tasks still have
// their chip on the deadline day.
export const weekSpans = (week, tasks, maxLanes = 2) => {
  const weekStart = week[0];
  const weekEnd = week[week.length - 1];
  const segments = tasks
    .filter((task) => hasSpan(task) && task.startDate <= weekEnd && task.deadline >= weekStart)
    .map((task) => {
      const from = task.startDate > weekStart ? task.startDate : weekStart;
      const to = task.deadline < weekEnd ? task.deadline : weekEnd;
      return {
        task,
        startCol: daysBetween(weekStart, from),
        endCol: daysBetween(weekStart, to),
        continuesBefore: task.startDate < weekStart,
        continuesAfter: task.deadline > weekEnd,
      };
    })
    .sort((a, b) => a.startCol - b.startCol || b.endCol - b.startCol - (a.endCol - a.startCol));

  const laneEnds = [];
  const placed = [];
  for (const segment of segments) {
    let lane = laneEnds.findIndex((end) => end < segment.startCol);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = segment.endCol;
    if (lane < maxLanes) placed.push({ ...segment, lane });
  }
  return { segments: placed, laneCount: Math.min(laneEnds.length, maxLanes) };
};

// Tasks under way on `date`: started on or before it and due after it.
export const tasksActiveOn = (tasks, date) =>
  tasks.filter((task) => hasSpan(task) && task.startDate <= date && date < task.deadline);

// Why `task` cannot be moved to `deadline`, or null when it can. These are the task form's own
// rules (validateTaskForm, which the contract test keeps in line with the server): no
// deadline in the past, and the start date not after the deadline. Dropping a task back on
// its own day is not a change, so it is always allowed (and sends nothing).
export const validateReschedule = (task, deadline, today) => {
  if (deadline === task.deadline) return null;
  const errors = validateTaskForm({ ...taskToFormValues(task), deadline }, { existing: task, today });
  return errors.deadline ?? errors.startDate ?? null;
};
