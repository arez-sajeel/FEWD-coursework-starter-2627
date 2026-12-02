// The dashboard's at-a-glance numbers. Each one is a Tasks-page view (the same criteria the
// URL holds, see taskFilters.js), so a count is worked out with the Tasks page's own filter
// and its link opens exactly the tasks that were counted.
import { DEFAULT_CRITERIA, filterTasks } from "./taskFilters";
import { toTaskQuery } from "./taskQuery";

export const viewCriteria = (overrides) => ({ ...DEFAULT_CRITERIA, ...overrides });

// The Tasks page URL for a set of criteria: "/tasks?due=overdue", or just "/tasks".
export const tasksLink = (criteria) => {
  const query = toTaskQuery(criteria).toString();
  return query ? `/tasks?${query}` : "/tasks";
};

// Completed tasks are left out of "today" and "next 7 days": they need no more work. The
// overdue filter already leaves them out (a completed task is never overdue).
export const SUMMARY_VIEWS = [
  { id: "overdue", label: "Overdue", criteria: viewCriteria({ due: "overdue" }) },
  { id: "today", label: "Due today", criteria: viewCriteria({ due: "today", hideCompleted: true }) },
  { id: "week", label: "Due in the next 7 days", criteria: viewCriteria({ due: "week", hideCompleted: true }) },
];

export const COMPLETED_VIEW = viewCriteria({ statuses: ["completed"] });

// { completed, total, percent }, or null when there are no tasks (no rate to divide out).
export const completionRate = (tasks) => {
  if (tasks.length === 0) return null;
  const completed = tasks.filter((task) => task.status === "completed").length;
  return { completed, total: tasks.length, percent: Math.round((completed / tasks.length) * 100) };
};

export const summarise = (tasks, today) => ({
  views: SUMMARY_VIEWS.map((view) => ({
    id: view.id,
    label: view.label,
    count: filterTasks(tasks, view.criteria, today).length,
    href: tasksLink(view.criteria),
  })),
  completion: completionRate(tasks),
  completedHref: tasksLink(COMPLETED_VIEW),
});
