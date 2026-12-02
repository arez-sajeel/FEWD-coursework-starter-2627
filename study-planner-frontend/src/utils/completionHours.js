// When to ask for the actual hours of a task that has just been completed, and how the answer
// is checked. The answers feed the dashboard's estimate accuracy, which only counts completed
// tasks with both an estimate and actual hours.
import { formatHours } from "./hours";
import { LIMITS, parseHours } from "./taskValidation";

// Logged time of at least three quarters of the estimate is taken as the real total. Below
// that, time has more likely gone unlogged than the task been that much quicker: work tends
// to overrun estimates, not undershoot them by a quarter or more.
export const PLAUSIBLY_FINAL_SHARE = 0.75;

// Offer the prompt only when:
//   - the task has just become completed (not when it already was)
//   - it has an estimate: without one its hours cannot be compared, so asking would be
//     nagging for data nothing uses
//   - the hours logged are below PLAUSIBLY_FINAL_SHARE of the estimate
export const shouldOfferHoursPrompt = (before, after) => {
  if (before.status === "completed" || after.status !== "completed") return false;
  const estimated = after.estimatedHours ?? 0;
  if (!(estimated > 0)) return false;
  return (after.actualHours ?? 0) < estimated * PLAUSIBLY_FINAL_SHARE;
};

// The prompt starts from what is already logged (blank when nothing is).
export const hoursPromptStart = (task) => ((task.actualHours ?? 0) > 0 ? String(task.actualHours) : "");

// "You estimated 4 h and logged 1 h so far."
export const describeHoursSoFar = (task) => {
  const estimated = `You estimated ${formatHours(task.estimatedHours ?? 0)}`;
  return (task.actualHours ?? 0) > 0
    ? `${estimated} and logged ${formatHours(task.actualHours)} so far.`
    : `${estimated} and have not logged any time.`;
};

// An error message for the typed hours, or null. A finished task took some time, so 0 is
// refused (it would also leave the task out of the accuracy figures).
export const validateActualHours = (text) => {
  const hours = parseHours(text);
  if (text.trim() === "") return "Enter how many hours it took, or choose Skip";
  if (!Number.isFinite(hours) || hours <= 0 || hours > LIMITS.hours) {
    return `Enter a number of hours above 0 and up to ${LIMITS.hours}`;
  }
  return null;
};
