// Pure helpers for the hours a task stores (estimatedHours, actualHours).

// Two decimal places is finer than anyone logs time, and stops floating-point sums such as
// 1.3 + 0.5 showing up as 1.8000000000000003.
export const roundHours = (hours) => Math.round(hours * 100) / 100;

export const addHours = (a, b) => roundHours(a + b);

// Estimated minus actual, never negative. A task with no estimate has nothing "left".
export const remainingHours = (task) =>
  roundHours(Math.max(0, (task.estimatedHours ?? 0) - (task.actualHours ?? 0)));

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Short form for figures: "30 min", "1 h", "2.5 h". Under an hour is shown in whole minutes.
export const formatHours = (hours) => {
  if (hours > 0 && hours < 1) return `${Math.round(hours * 60)} min`;
  return `${roundHours(Math.round(hours * 10) / 10)} h`;
};

// Long, rounded form for sentences: "30 minutes", "1 hour", "6.5 hours". An hour or more is
// rounded to the nearest half hour and anything shorter to the nearest 5 minutes (at least 5),
// because these are estimates and false precision would only distract.
export const describeHours = (hours) => {
  if (hours <= 0) return "0 hours";
  const minutes = Math.max(5, Math.round((hours * 60) / 5) * 5);
  if (minutes < 60) return plural(minutes, "minute");
  return plural(Math.max(1, Math.round(hours * 2) / 2), "hour");
};

// Time logged against the estimate, for a card: "1 h of 4 h logged", or "2 h logged" when the
// task has no estimate.
export const describeLogged = (task) => {
  const actual = formatHours(task.actualHours ?? 0);
  const estimated = task.estimatedHours ?? 0;
  return estimated > 0 ? `${actual} of ${formatHours(estimated)} logged` : `${actual} logged`;
};
