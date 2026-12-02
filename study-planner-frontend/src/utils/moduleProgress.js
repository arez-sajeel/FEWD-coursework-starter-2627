// Progress for each module: how many of its tasks are completed and the hours logged on it.
import { tasksLink, viewCriteria } from "./dashboardSummary";
import { roundHours } from "./hours";

export const NO_MODULE_LABEL = "No module";

// Modules are grouped ignoring case and surrounding spaces, keeping the first spelling seen
// (the same rule as the form's module suggestions). Sorted alphabetically. Each row links to
// the Tasks page filtered to that module. A blank module cannot be chosen in the module
// filter, so tasks without one are grouped as "No module" with no link (href null).
export const moduleProgress = (tasks) => {
  const byKey = new Map();
  for (const task of tasks) {
    const name = (task.module ?? "").trim();
    const key = name.toLowerCase();
    if (!byKey.has(key)) byKey.set(key, { module: name, total: 0, completed: 0, actualHours: 0, estimatedHours: 0 });
    const row = byKey.get(key);
    row.total += 1;
    if (task.status === "completed") row.completed += 1;
    row.actualHours += task.actualHours ?? 0;
    row.estimatedHours += task.estimatedHours ?? 0;
  }

  return [...byKey.values()]
    .map((row) => ({
      ...row,
      module: row.module || NO_MODULE_LABEL,
      // total is at least 1 for every row, so this never divides by zero.
      percent: Math.round((row.completed / row.total) * 100),
      actualHours: roundHours(row.actualHours),
      estimatedHours: roundHours(row.estimatedHours),
      href: row.module ? tasksLink(viewCriteria({ modules: [row.module] })) : null,
    }))
    .sort((a, b) => a.module.localeCompare(b.module));
};
