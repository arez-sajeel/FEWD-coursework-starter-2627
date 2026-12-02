// The workload forecast: how many hours of work each of the next 14 days holds if every
// unfinished task is worked on evenly until its deadline.
//
// For each unfinished task:
//   - hours left = estimated minus actual, never negative
//   - spread evenly over every day from max(start date, today) to the deadline, weekends
//     included (no start date means "from today")
//   - an overdue task's hours all land on today
//   - hours that fall after the 14 days are added up as `laterHours`
//   - a task with no estimate, or one already over its estimate, has no hours to spread;
//     it is listed in `unestimated` or `overEstimate` so the page can say why it is missing
import { addDays, daysBetween, formatDate } from "./dates";
import { describeHours, formatHours, remainingHours, roundHours } from "./hours";

export const FORECAST_DAYS = 14;
export const DEFAULT_CAPACITY = 4;
export const MIN_CAPACITY = 1;
export const MAX_CAPACITY = 12;
export const CAPACITY_STEP = 0.5;

// A daily capacity from user input or storage, rounded to the nearest half hour, or null
// when it is not a number in range.
export const parseCapacity = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") return null;
  const hours = Number(value);
  if (!Number.isFinite(hours) || hours < MIN_CAPACITY || hours > MAX_CAPACITY) return null;
  return Math.round(hours / CAPACITY_STEP) * CAPACITY_STEP;
};

// The days a task's remaining work is spread over: { from, to }, both inclusive.
const workWindow = (task, today) => {
  if (task.deadline < today) return { from: today, to: today };
  const start = task.startDate && task.startDate > today ? task.startDate : today;
  // The server never stores a start after the deadline; if one ever arrived, use the deadline.
  return { from: start > task.deadline ? task.deadline : start, to: task.deadline };
};

export const workloadForecast = (tasks, today, { days = FORECAST_DAYS, capacity = DEFAULT_CAPACITY } = {}) => {
  const dates = Array.from({ length: days }, (_, i) => addDays(today, i));
  const lastDate = dates[dates.length - 1];
  const byDate = new Map(dates.map((date) => [date, { date, hours: 0, items: [] }]));
  const unestimated = [];
  const overEstimate = [];
  let laterHours = 0;

  for (const task of tasks) {
    if (task.status === "completed") continue;
    if (!((task.estimatedHours ?? 0) > 0)) {
      unestimated.push(task);
      continue;
    }
    const left = remainingHours(task);
    if (left === 0) {
      overEstimate.push(task);
      continue;
    }

    const { from, to } = workWindow(task, today);
    const spanDays = daysBetween(from, to) + 1;
    const perDay = left / spanDays;
    for (let i = 0; i < spanDays; i += 1) {
      const date = addDays(from, i);
      if (date > lastDate) {
        laterHours += perDay * (spanDays - i);
        break;
      }
      const day = byDate.get(date);
      day.hours += perDay;
      day.items.push({ id: task._id, title: task.title, hours: roundHours(perDay) });
    }
  }

  // Rounded before comparing, so 3 x 1.333... is 4 and not "over" a 4-hour capacity.
  const forecastDays = dates.map((date) => {
    const day = byDate.get(date);
    const hours = roundHours(day.hours);
    return { ...day, hours, overloaded: hours > capacity };
  });
  const sum = (list) => roundHours(list.reduce((total, day) => total + day.hours, 0));
  const busiest = forecastDays.reduce((best, day) => (day.hours > (best?.hours ?? 0) ? day : best), null);

  return {
    days: forecastDays,
    capacity,
    total: sum(forecastDays),
    next7: sum(forecastDays.slice(0, 7)),
    busiest,
    overloadedCount: forecastDays.filter((day) => day.overloaded).length,
    laterHours: roundHours(laterHours),
    unestimated,
    overEstimate,
  };
};

const countTasks = (count) => (count === 1 ? "1 unfinished task has" : `${count} unfinished tasks have`);
const leftOut = (count) => (count === 1 ? "so it is not included" : "so they are not included");

// The forecast in plain words: `summary` (the chart's caption) and `notes` (what it leaves out).
export const describeWorkload = (forecast, today) => {
  const { next7, total, busiest, capacity, overloadedCount, laterHours, unestimated, overEstimate } = forecast;
  const days = forecast.days.length;
  const sentences = [];

  if (total === 0) {
    sentences.push(`No estimated work in the next ${days} days.`);
  } else {
    sentences.push(
      next7 > 0
        ? `About ${describeHours(next7)} of work in the next 7 days.`
        : "No estimated work in the next 7 days."
    );
    sentences.push(`Busiest day: ${formatDate(busiest.date, { today })}, about ${describeHours(busiest.hours)}.`);
    sentences.push(
      overloadedCount === 0
        ? `No day is over your ${formatHours(capacity)} daily capacity.`
        : `${overloadedCount === 1 ? "1 day is" : `${overloadedCount} days are`} over your ${formatHours(capacity)} daily capacity.`
    );
  }

  const notes = [];
  if (laterHours > 0) notes.push(`Another ${describeHours(laterHours)} of work falls after these ${days} days.`);
  if (unestimated.length > 0) {
    notes.push(`${countTasks(unestimated.length)} no time estimate, ${leftOut(unestimated.length)}.`);
  }
  if (overEstimate.length > 0) {
    notes.push(`${countTasks(overEstimate.length)} already used up the time estimated, ${leftOut(overEstimate.length)}.`);
  }

  return { summary: sentences.join(" "), notes };
};
