import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "../components/Button";
import { CalendarHeader } from "../components/CalendarHeader";
import { CalendarLegend } from "../components/CalendarLegend";
import { DayAgenda } from "../components/DayAgenda";
import { MonthGrid } from "../components/MonthGrid";
import { EmptyState } from "../components/EmptyState";
import { ExportMenu } from "../components/ExportMenu";
import { PageHeading } from "../components/PageHeading";
import { TasksLoadStatus } from "../components/TasksLoadStatus";
import { TaskForm } from "../components/TaskForm";
import { TaskViewLayout } from "../components/TaskViewLayout";
import { useCalendarMonth } from "../hooks/useCalendarMonth";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useMoveMode } from "../hooks/useMoveMode";
import { useSlashShortcut } from "../hooks/useSlashShortcut";
import { HIDDEN_NOTE, useTaskEditor } from "../hooks/useTaskEditor";
import { useTaskDrag } from "../hooks/useTaskDrag";
import { useTaskViewCriteria } from "../hooks/useTaskViewCriteria";
import { useTasks } from "../hooks/useTasks";
import { useToast } from "../hooks/useToast";
import { useToday } from "../hooks/useToday";
import {
  addMonths,
  formatLongDate,
  formatMonthTitle,
  monthGrid,
  monthOf,
  tasksActiveOn,
  tasksByDeadline,
  validateReschedule,
} from "../utils/calendar";
import { formatDate } from "../utils/dates";
import { filterTasks, hasActiveFilters, matchesCriteria, sortTasks } from "../utils/taskFilters";
import styles from "./CalendarPage.module.css";

// Below this width a seven-column grid with task titles is too cramped, and touch-only
// devices cannot drag reliably, so both get the compact month with the day's agenda.
const COMPACT_QUERY = "(max-width: 63.99rem), (hover: none)";

const countLabel = (count) => (count === 1 ? "1 task" : `${count} tasks`);

// The tasks laid out by month. It shares the search and filters (in the URL) with the task
// list, and adds ?month. Tasks can be opened, added on a day, and moved to another day by
// dragging or with move mode (keyboard, touch and screen readers).
export function CalendarPage() {
  const { tasks, status, error, reload, create, update, reschedule } = useTasks();
  const toast = useToast();
  const today = useToday();
  const { criteria, deferredCriteria, setCriteria, handleSearch, modules, isStale } = useTaskViewCriteria(tasks);
  const [month, setMonth] = useCalendarMonth(today);
  const compact = useMediaQuery(COMPACT_QUERY);
  const drag = useTaskDrag();
  const titleId = useId();
  const helpId = useId();
  const moveHintId = useId();
  const newTaskRef = useRef(null);
  const searchRef = useRef(null);
  const summaryRef = useRef(null);
  const calendarRef = useRef(null);
  useSlashShortcut(searchRef);

  const editor = useTaskEditor({
    tasks,
    criteria,
    today,
    create,
    update,
    moduleOptions: modules,
    returnFocusRef: newTaskRef,
  });

  // The day with the grid's Tab stop (and, on phones, the day whose tasks are listed). When
  // the month changes some other way (Back, the month buttons), it falls back to today or the 1st.
  const [chosenDate, setChosenDate] = useState(today);
  const activeDate =
    monthOf(chosenDate) === month ? chosenDate : monthOf(today) === month ? today : `${month}-01`;

  const move = useMoveMode(tasks);
  const { movingTask } = move;

  const visibleTasks = useMemo(
    () => sortTasks(filterTasks(tasks, deferredCriteria, today), deferredCriteria.sort),
    [tasks, deferredCriteria, today]
  );
  const byDate = useMemo(() => tasksByDeadline(visibleTasks), [visibleTasks]);
  const grid = useMemo(() => monthGrid(month), [month]);
  const monthTitle = formatMonthTitle(month);

  // Focus follows the active day after a keyboard move, which may first change the month,
  // so it waits for that render.
  const pendingFocus = useRef(false);
  useEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    calendarRef.current?.querySelector(`[role="gridcell"][data-date="${activeDate}"]`)?.focus();
  });

  const goToDate = useCallback(
    (date, { focus = false } = {}) => {
      setChosenDate(date);
      setMonth(monthOf(date));
      if (focus) pendingFocus.current = true;
    },
    [setMonth]
  );

  const showMonth = (next) => {
    setMonth(next);
    setChosenDate(monthOf(today) === next ? today : `${next}-01`);
  };

  // Shared by dragging and move mode. The task moves at once; the provider puts it back and
  // shows an error toast if the server refuses.
  const moveTask = (task, date) => {
    if (date === task.deadline) return;
    reschedule(task._id, date)
      .then((saved) => {
        const hidden = matchesCriteria(saved, criteria, today) ? "" : HIDDEN_NOTE;
        toast.success(`Moved "${saved.title}" to ${formatDate(date, { today })}.${hidden}`);
      })
      .catch(() => {});
  };

  const startMove = (task, returnFocus) => {
    move.start(
      task,
      returnFocus,
      compact
        ? `Moving "${task.title}". Tap or choose the new day, or choose Cancel.`
        : `Moving "${task.title}". Choose a day with the arrow keys and press Enter, or press Escape to cancel.`
    );
    goToDate(task.deadline, { focus: true });
  };

  const cancelMove = () => {
    if (!move.cancel()) pendingFocus.current = true;
  };

  // A refused day keeps move mode on, so the user can choose again.
  const dropMovingTask = (date) => {
    const problem = validateReschedule(movingTask, date, today);
    if (problem) {
      move.announce(`Cannot move "${movingTask.title}" to ${formatLongDate(date, today)}. ${problem}.`);
      return;
    }
    move.finish();
    goToDate(date, { focus: true });
    moveTask(movingTask, date);
  };

  // Enter or Space on a day, or a click on it.
  const activateDay = (date) => {
    if (movingTask) {
      dropMovingTask(date);
    } else if (compact) {
      goToDate(date);
    } else {
      if (monthOf(date) === month) setChosenDate(date);
      if (date >= today) editor.openCreate({ deadline: date });
    }
  };

  // In move mode a click on a task is a click on its day (a drop), handled by the day.
  const openTask = (task) => {
    if (!movingTask) editor.openEdit(task);
  };

  const handleKeyDown = (event) => {
    if (movingTask && event.key === "Escape") {
      event.preventDefault();
      cancelMove();
    }
  };

  const inMonth = (list) => list.filter((task) => monthOf(task.deadline) === month).length;
  const total = inMonth(tasks);
  const filtering = hasActiveFilters(deferredCriteria) || deferredCriteria.hideCompleted;
  const summary = filtering
    ? `Showing ${inMonth(visibleTasks)} of ${countLabel(total)} due in ${monthTitle}`
    : total === 0
      ? `No tasks due in ${monthTitle}`
      : `${countLabel(total)} due in ${monthTitle}`;

  return (
    <>
      <PageHeading title="Calendar" description="See your deadlines laid out by month.">
        {status === "ready" && tasks.length > 0 && <ExportMenu allTasks={tasks} viewTasks={visibleTasks} />}
        {status === "ready" && (
          <Button icon="plus" onClick={() => editor.openCreate()} ref={newTaskRef}>
            New task
          </Button>
        )}
      </PageHeading>

      <TasksLoadStatus status={status} error={error} onRetry={reload} />

      {status === "ready" && tasks.length === 0 && (
        <EmptyState
          icon="calendar"
          title="No tasks yet"
          action={
            <Button icon="plus" onClick={() => editor.openCreate()}>
              Create your first task
            </Button>
          }
        >
          <p>Add your coursework and revision with their deadlines to see them laid out by month.</p>
        </EmptyState>
      )}

      {status === "ready" && tasks.length > 0 && (
        <TaskViewLayout
          view="calendar"
          criteria={criteria}
          modules={modules}
          today={today}
          onChange={setCriteria}
          onSearch={handleSearch}
          searchRef={searchRef}
          summary={summary}
          summaryRef={summaryRef}
        >
          <div ref={calendarRef} className={styles.calendar} data-stale={isStale || undefined} onKeyDown={handleKeyDown}>
            <CalendarHeader
              title={monthTitle}
              titleId={titleId}
              onPrevious={() => showMonth(addMonths(month, -1))}
              onNext={() => showMonth(addMonths(month, 1))}
              onToday={() => showMonth(monthOf(today))}
            />

            {movingTask && (
              <div className={styles.moveBanner}>
                <p>
                  Moving <strong>&ldquo;{movingTask.title}&rdquo;</strong>.{" "}
                  {compact ? "Tap the new day." : "Choose the new day, then press Enter or click it."}
                </p>
                <Button variant="secondary" onClick={cancelMove}>
                  Cancel
                </Button>
              </div>
            )}

            <p id={helpId} className="visually-hidden">
              {compact
                ? "Use the arrow keys to move between days and Enter to show a day's tasks."
                : "Use the arrow keys to move between days. Press Enter on today or a later day to add a task. Press Tab to reach that day's tasks."}
            </p>
            <p id={moveHintId} className="visually-hidden">
              Press M to move this task to another day.
            </p>

            <MonthGrid
              grid={grid}
              today={today}
              activeDate={activeDate}
              variant={compact ? "compact" : "full"}
              labelledBy={titleId}
              describedBy={helpId}
              tasksByDate={byDate}
              spanTasks={visibleTasks}
              mover={movingTask ?? drag.draggingTask}
              moving={Boolean(movingTask)}
              drag={drag}
              moveHintId={moveHintId}
              onNavigate={(date) => goToDate(date, { focus: true })}
              onActivate={activateDay}
              onOpenTask={openTask}
              onStartMove={startMove}
              onDropTask={moveTask}
            />

            {compact && (
              <DayAgenda
                date={activeDate}
                today={today}
                dueTasks={byDate.get(activeDate) ?? []}
                activeTasks={tasksActiveOn(visibleTasks, activeDate)}
                moveHintId={moveHintId}
                onOpenTask={openTask}
                onStartMove={startMove}
                onCreate={(date) => editor.openCreate({ deadline: date })}
              />
            )}

            <CalendarLegend compact={compact} />
          </div>
        </TaskViewLayout>
      )}

      <p role="status" className="visually-hidden">
        {move.announcement}
      </p>

      {editor.form && <TaskForm key={editor.form.key} {...editor.form.props} />}
    </>
  );
}
