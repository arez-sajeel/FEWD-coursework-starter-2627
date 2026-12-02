// "Work on next": unfinished tasks ranked by a points score that is simple enough to show in
// full. Each factor adds points, and the plain-words reason is built from the same factors,
// so the explanation can never disagree with the ranking.
//
//   overdue          100, plus 2 per day late (counted up to 14 days)
//   deadline         not overdue: 3 per day inside the next 14 days (due today 42, in 7 days 21)
//   priority         high 20, medium 10, low 0
//   hours left       1 per hour still to do (estimated minus actual), up to 10
//   already started  8 for an underway task: finishing it avoids switching between tasks
//
// A task that is not overdue scores at most 42 + 20 + 10 + 8 = 80, so every overdue task
// (at least 100) comes first.
import { daysBetween } from "./dates";
import { describeHours, remainingHours, roundHours } from "./hours";
import { PRIORITY_LABELS, deadlineStatus } from "./taskDisplay";

export const FOCUS_POINTS = Object.freeze({
  overdue: 100,
  perDayOverdue: 2,
  maxDaysOverdue: 14,
  perDayOfUrgency: 3,
  urgencyWindowDays: 14,
  priority: Object.freeze({ high: 20, medium: 10, low: 0 }),
  perHourLeft: 1,
  maxHoursCounted: 10,
  started: 8,
});

export const FOCUS_LIMIT = 5;

const deadlineFactor = (task, today) => {
  const days = daysBetween(today, task.deadline);
  const { label } = deadlineStatus(task, today);
  if (days < 0) {
    const late = Math.min(-days, FOCUS_POINTS.maxDaysOverdue);
    return { key: "overdue", label, points: FOCUS_POINTS.overdue + late * FOCUS_POINTS.perDayOverdue };
  }
  const daysInside = Math.max(0, FOCUS_POINTS.urgencyWindowDays - days);
  return { key: "deadline", label, points: daysInside * FOCUS_POINTS.perDayOfUrgency };
};

const priorityFactor = (task) => {
  const priority = task.priority in FOCUS_POINTS.priority ? task.priority : "medium";
  return { key: "priority", label: `${PRIORITY_LABELS[priority]} priority`, points: FOCUS_POINTS.priority[priority] };
};

// No estimate and an estimate already used up both score 0, but get different wording.
const hoursFactor = (task) => {
  if (!((task.estimatedHours ?? 0) > 0)) return { key: "hours", label: "No time estimate", points: 0 };
  const left = remainingHours(task);
  if (left === 0) return { key: "hours", label: "Already over its time estimate", points: 0 };
  const counted = Math.min(left, FOCUS_POINTS.maxHoursCounted);
  return {
    key: "hours",
    label: `About ${describeHours(left)} left`,
    points: roundHours(counted * FOCUS_POINTS.perHourLeft),
  };
};

// { total, factors: [{ key, label, points }] } for one unfinished task.
export const focusScore = (task, today) => {
  const factors = [deadlineFactor(task, today), priorityFactor(task), hoursFactor(task)];
  if (task.status === "underway") factors.push({ key: "started", label: "Already started", points: FOCUS_POINTS.started });
  const total = roundHours(factors.reduce((sum, factor) => sum + factor.points, 0));
  return { total, factors };
};

const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);

// "High priority, due in 2 days, about 6 hours left". Lateness is the most urgent thing to
// know, so an overdue task leads with it; otherwise priority comes first.
export const explainFocus = (factors) => {
  const find = (key) => factors.find((factor) => factor.key === key);
  const overdue = find("overdue");
  const ordered = overdue
    ? [overdue, find("priority"), find("hours"), find("started")]
    : [find("priority"), find("deadline"), find("hours"), find("started")];
  const [first, ...rest] = ordered.filter(Boolean).map((factor) => factor.label);
  return [first, ...rest.map(lowerFirst)].join(", ");
};

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

// The top `limit` unfinished tasks, highest score first. Equal scores go to the earlier
// deadline, then alphabetical title, so the order is always the same for the same tasks.
export const rankFocusTasks = (tasks, today, limit = FOCUS_LIMIT) =>
  tasks
    .filter((task) => task.status !== "completed")
    .map((task) => {
      const { total, factors } = focusScore(task, today);
      return { task, score: total, factors, reason: explainFocus(factors) };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.task.deadline < b.task.deadline ? -1 : a.task.deadline > b.task.deadline ? 1 : 0) ||
        collator.compare(a.task.title, b.task.title)
    )
    .slice(0, limit);
