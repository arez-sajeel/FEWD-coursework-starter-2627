import { useCallback, useMemo, useRef } from "react";
import { Alert } from "../components/Alert";
import { Button, ButtonLink } from "../components/Button";
import { DashboardCard } from "../components/DashboardCard";
import { EmptyState } from "../components/EmptyState";
import { EstimateAccuracy } from "../components/EstimateAccuracy";
import { FocusList } from "../components/FocusList";
import { ModuleProgress } from "../components/ModuleProgress";
import { PageHeading } from "../components/PageHeading";
import { SummaryTiles } from "../components/SummaryTiles";
import { TaskForm } from "../components/TaskForm";
import { WorkloadChart } from "../components/WorkloadChart";
import { useAuth } from "../hooks/useAuth";
import { useDailyCapacity } from "../hooks/useDailyCapacity";
import { useTaskEditor } from "../hooks/useTaskEditor";
import { useTasks } from "../hooks/useTasks";
import { useToast } from "../hooks/useToast";
import { useToday } from "../hooks/useToday";
import { summarise } from "../utils/dashboardSummary";
import { estimateAccuracy } from "../utils/estimateAccuracy";
import { rankFocusTasks } from "../utils/focusScore";
import { describeHours, formatHours } from "../utils/hours";
import { moduleProgress } from "../utils/moduleProgress";
import { STATUS_LABELS, moduleSuggestions } from "../utils/taskDisplay";
import { DEFAULT_CRITERIA } from "../utils/taskFilters";
import { describeWorkload, workloadForecast } from "../utils/workload";
import styles from "./DashboardPage.module.css";

// The study overview: at-a-glance counts (each a link to the matching Tasks view), what to
// work on next, the workload for the next 14 days, progress by module and how accurate the
// user's time estimates are. Every number comes from a pure function in utils/.
export function DashboardPage() {
  const { username } = useAuth();
  const { tasks, status, error, reload, create, update, changeStatus, logTime } = useTasks();
  const toast = useToast();
  const today = useToday();
  const [capacity, setCapacity] = useDailyCapacity();
  const focusHeadingRef = useRef(null);
  const emptyActionRef = useRef(null);

  const modules = useMemo(() => moduleSuggestions(tasks), [tasks]);
  const editor = useTaskEditor({
    tasks,
    criteria: DEFAULT_CRITERIA,
    today,
    create,
    update,
    moduleOptions: modules,
    returnFocusRef: emptyActionRef,
  });

  const summary = useMemo(() => summarise(tasks, today), [tasks, today]);
  const focus = useMemo(() => rankFocusTasks(tasks, today), [tasks, today]);
  const forecast = useMemo(() => workloadForecast(tasks, today, { capacity }), [tasks, today, capacity]);
  const workloadText = useMemo(() => describeWorkload(forecast, today), [forecast, today]);
  const progress = useMemo(() => moduleProgress(tasks), [tasks]);
  const accuracy = useMemo(() => estimateAccuracy(tasks), [tasks]);
  const hasUnfinished = tasks.some((task) => task.status !== "completed");

  // The provider rolls back and shows an error toast if a change fails. A completed task
  // leaves the list, so that change is confirmed with a toast.
  const handleStatusChange = useCallback(
    (task, newStatus) => {
      changeStatus(task._id, newStatus)
        .then((saved) => {
          if (newStatus === "completed") {
            toast.success(`"${saved.title}" is now ${STATUS_LABELS[newStatus].toLowerCase()}.`);
          }
        })
        .catch(() => {});
    },
    [changeStatus, toast]
  );

  // Returns a promise that always settles, so the list knows when the save is over.
  const handleLogTime = useCallback(
    (task, hours) =>
      logTime(task._id, hours)
        .then((saved) => {
          toast.success(
            `Logged ${describeHours(hours)} on "${saved.title}" (${formatHours(saved.actualHours)} in total).`
          );
        })
        .catch(() => {}),
    [logTime, toast]
  );

  return (
    <>
      <PageHeading title="Dashboard" description={`Welcome back, ${username}.`} />

      {status === "loading" && (
        <p role="status" aria-live="polite">
          Loading your tasks…
        </p>
      )}

      {status === "error" && (
        <Alert>
          <p>Your dashboard could not be loaded. {error}</p>
          <Button variant="secondary" icon="refresh" onClick={reload} className={styles.retry}>
            Try again
          </Button>
        </Alert>
      )}

      {status === "ready" && tasks.length === 0 && (
        <EmptyState
          icon="dashboard"
          title="Plan your first task"
          action={
            <Button icon="plus" onClick={() => editor.openCreate()} ref={emptyActionRef}>
              Add your first task
            </Button>
          }
        >
          <p>
            Add a piece of coursework or revision with its deadline. Your overdue work, what to do next, your
            workload for the next two weeks and your progress by module will show up here.
          </p>
        </EmptyState>
      )}

      {status === "ready" && tasks.length > 0 && (
        <div className={styles.layout}>
          <SummaryTiles summary={summary} />

          <div className={styles.grid}>
            <DashboardCard
              title="Work on next"
              description="Your most pressing unfinished tasks, and why."
              headingRef={focusHeadingRef}
            >
              {hasUnfinished ? (
                <FocusList
                  items={focus}
                  onStatusChange={handleStatusChange}
                  onLogTime={handleLogTime}
                  headingRef={focusHeadingRef}
                />
              ) : (
                <div className={styles.allDone}>
                  <p>Nothing left to do. Nice work.</p>
                  <ButtonLink variant="secondary" to="/tasks">
                    Go to your tasks
                  </ButtonLink>
                </div>
              )}
            </DashboardCard>

            <DashboardCard
              title="Workload, next 14 days"
              description="Hours left on each unfinished task, spread evenly over the days until its deadline, weekends included."
            >
              <WorkloadChart
                forecast={forecast}
                description={workloadText}
                today={today}
                capacity={capacity}
                onCapacityChange={setCapacity}
              />
            </DashboardCard>

            <DashboardCard title="Progress by module">
              <ModuleProgress rows={progress} />
            </DashboardCard>

            <DashboardCard title="Estimate accuracy" description="Estimated against actual hours on completed tasks.">
              <EstimateAccuracy accuracy={accuracy} />
            </DashboardCard>
          </div>
        </div>
      )}

      {editor.form && <TaskForm key={editor.form.key} {...editor.form.props} />}
    </>
  );
}
