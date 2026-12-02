// How well the student's time estimates match reality, from completed tasks that have both
// an estimate and logged time.
//
// ratio = total actual hours / total estimated hours. Totalling first (rather than averaging
// each task's ratio) weights a 10-hour task more than a 1-hour one, and the estimate total
// is always above 0 because only tasks with an estimate are counted.
import { roundHours } from "./hours";

export const MIN_ACCURACY_SAMPLES = 3;
// Within 10% either way counts as "about right": estimates are never exact.
export const ACCURACY_TOLERANCE = 0.1;

const taskCount = (count) => (count === 1 ? "1 task" : `${count} tasks`);

export const estimateAccuracy = (tasks) => {
  const samples = tasks.filter(
    (task) => task.status === "completed" && (task.estimatedHours ?? 0) > 0 && (task.actualHours ?? 0) > 0
  );
  const estimated = roundHours(samples.reduce((sum, task) => sum + task.estimatedHours, 0));
  const actual = roundHours(samples.reduce((sum, task) => sum + task.actualHours, 0));
  const base = { count: samples.length, estimated, actual };

  if (samples.length < MIN_ACCURACY_SAMPLES) {
    const needed = MIN_ACCURACY_SAMPLES - samples.length;
    const tasksNeeded = samples.length === 0 ? taskCount(needed) : `${needed} more ${needed === 1 ? "task" : "tasks"}`;
    return {
      ...base,
      enough: false,
      tone: null,
      message: `Complete ${tasksNeeded} with both estimated and actual hours to see how accurate your estimates are.`,
    };
  }

  const ratio = actual / estimated;
  // Rounded to the nearest 5%, because two or three tasks cannot justify more precision.
  const percent = Math.round((Math.abs(ratio - 1) * 100) / 5) * 5;

  if (Math.abs(ratio - 1) <= ACCURACY_TOLERANCE) {
    return { ...base, enough: true, ratio, tone: "accurate", message: "Your estimates are about right." };
  }
  if (ratio > 1) {
    return {
      ...base,
      enough: true,
      ratio,
      tone: "under",
      message: `Your tasks take about ${percent}% longer than you estimate.`,
      tip: `Try adding about ${percent}% to your next estimates.`,
    };
  }
  return {
    ...base,
    enough: true,
    ratio,
    tone: "over",
    message: `Your tasks take about ${percent}% less time than you estimate.`,
    tip: "You could plan a little less time for similar tasks.",
  };
};
