import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Alert } from "../components/Alert";
import { BoardColumn } from "../components/BoardColumn";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { PageHeading } from "../components/PageHeading";
import { TaskForm } from "../components/TaskForm";
import { TaskViewLayout } from "../components/TaskViewLayout";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useMoveMode } from "../hooks/useMoveMode";
import { useSlashShortcut } from "../hooks/useSlashShortcut";
import { HIDDEN_NOTE, useTaskEditor } from "../hooks/useTaskEditor";
import { useTaskDrag } from "../hooks/useTaskDrag";
import { useTaskViewCriteria } from "../hooks/useTaskViewCriteria";
import { useTasks } from "../hooks/useTasks";
import { useToast } from "../hooks/useToast";
import { useToday } from "../hooks/useToday";
import { useWipLimit } from "../hooks/useWipLimit";
import {
  BOARD_COLUMNS,
  boardCriteria,
  checkWip,
  columnHiddenBy,
  columnStats,
  describeColumnStats,
  groupByStatus,
  neighbourColumn,
  wipMoveWarning,
} from "../utils/board";
import { STATUS_LABELS } from "../utils/taskDisplay";
import {
  SORT_OPTIONS,
  filterTasks,
  hasActiveFilters,
  matchesCriteria,
  normalizeCriteria,
  setHideCompleted,
  sortTasks,
} from "../utils/taskFilters";
import styles from "./BoardPage.module.css";

// Below this width the three columns would be too narrow for their cards, so one column is
// shown at a time with a switcher above it.
const COMPACT_QUERY = "(max-width: 47.99rem)";

const countLabel = (count) => (count === 1 ? "1 task" : `${count} tasks`);
const sortLabel = (sort) => SORT_OPTIONS.find((option) => option.value === sort)?.label.toLowerCase() ?? "deadline";

// The tasks as a kanban board, one column per status. It shares the search, filters and sort
// (in the URL) with the other task views. A task changes status by being dragged to another
// column, or with move mode (M then the arrow keys, or the Move button). There is no manual
// order within a column, since the server stores none: cards follow the view's sort.
export function BoardPage() {
  const { tasks, status, error, reload, create, update, changeStatus } = useTasks();
  const toast = useToast();
  const today = useToday();
  const { criteria, deferredCriteria, setCriteria, handleSearch, modules, isStale } = useTaskViewCriteria(tasks);
  const compact = useMediaQuery(COMPACT_QUERY);
  const drag = useTaskDrag();
  const move = useMoveMode(tasks);
  const { movingTask } = move;
  const [wipLimit, setWipLimit] = useWipLimit();
  const moveHintId = useId();
  const newTaskRef = useRef(null);
  const searchRef = useRef(null);
  const summaryRef = useRef(null);
  const boardRef = useRef(null);
  const bannerRef = useRef(null);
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

  // The column shown on phones, and the column move mode would drop into.
  const [activeColumn, setActiveColumn] = useState(BOARD_COLUMNS[0]);

  // Everything except the status filter and "Hide completed" picks the tasks; those two fold
  // whole columns away instead (see columnHiddenBy).
  const groups = useMemo(
    () => groupByStatus(sortTasks(filterTasks(tasks, boardCriteria(deferredCriteria), today), deferredCriteria.sort)),
    [tasks, deferredCriteria, today]
  );
  const totals = useMemo(() => groupByStatus(tasks), [tasks]);
  const underwayCount = totals.underway.length;
  const wip = checkWip(underwayCount, wipLimit);
  const filtering = hasActiveFilters(deferredCriteria) || deferredCriteria.hideCompleted;

  // Focus to restore after a render: a card (after a keyboard move, which remounts it in its
  // new column) or a column (in move mode). A new object each time, so asking twice works.
  const [focusRequest, setFocusRequest] = useState(null);
  useEffect(() => {
    if (!focusRequest || !boardRef.current) return;
    const card = focusRequest.taskId
      ? [...boardRef.current.querySelectorAll("[data-card-open]")].find(
          (el) => el.dataset.cardOpen === focusRequest.taskId
        )
      : null;
    const column = boardRef.current.querySelector(`[data-column="${focusRequest.column}"]`);
    (card ?? column)?.focus();
  }, [focusRequest]);

  // Shared by dragging and move mode. The card moves at once; the provider puts it back with
  // an error toast if the server refuses.
  const moveTask = (task, newStatus) => {
    if (newStatus === task.status) return;
    const overLimit = newStatus === "underway" ? checkWip(underwayCount + 1, wipLimit).message : null;
    changeStatus(task._id, newStatus)
      .then((saved) => {
        const hidden = matchesCriteria(saved, criteria, today) ? "" : HIDDEN_NOTE;
        toast.success(`Moved "${saved.title}" to ${STATUS_LABELS[newStatus]}.${hidden}${overLimit ? ` ${overLimit}` : ""}`);
      })
      .catch(() => {
        // The rollback remounts the card in its old column; keep focus with it.
        if (document.activeElement === document.body) setFocusRequest({ taskId: task._id, column: task.status });
      });
  };

  const describeTarget = (column, task) => {
    if (column === task.status) return `${STATUS_LABELS[column]}, where it is now.`;
    const warning = column === "underway" ? wipMoveWarning(underwayCount, wipLimit) : null;
    return `${STATUS_LABELS[column]}.${warning ? ` ${warning}` : ""}`;
  };

  const chooseTarget = (column) => {
    setActiveColumn(column);
    setFocusRequest({ column });
    move.announce(describeTarget(column, movingTask));
  };

  const startMove = (task, returnFocus) => {
    move.start(
      task,
      returnFocus,
      compact
        ? `Moving "${task.title}" from ${STATUS_LABELS[task.status]}. Choose the column to move it to, or Cancel.`
        : `Moving "${task.title}" from ${STATUS_LABELS[task.status]}. Choose a column with the left and right arrow keys and press Enter, or press Escape to cancel.`
    );
    setActiveColumn(task.status);
    setFocusRequest({ column: task.status });
  };

  const cancelMove = () => {
    const column = movingTask?.status;
    if (!move.cancel()) setFocusRequest({ column });
  };

  const dropOn = (column) => {
    const task = movingTask;
    if (!task) return;
    move.finish(column === task.status ? `"${task.title}" stays in ${STATUS_LABELS[column]}.` : "");
    setActiveColumn(column);
    setFocusRequest({ taskId: task._id, column });
    moveTask(task, column);
  };

  // Move mode's keys, wherever focus is on the board. The banner's own buttons keep Enter.
  const handleKeyDown = (event) => {
    if (!movingTask) return;
    if (event.key === "Escape") {
      event.preventDefault();
      cancelMove();
      return;
    }
    if (bannerRef.current?.contains(event.target) || event.target.matches("input, select, textarea")) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      chooseTarget(neighbourColumn(activeColumn, event.key === "ArrowLeft" ? -1 : 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      dropOn(activeColumn);
    }
  };

  // In move mode a click anywhere in a column (even on a card) drops the task there.
  const columnClick = (column) => (event) => {
    if (!movingTask) return;
    event.preventDefault();
    event.stopPropagation();
    dropOn(column);
  };

  const showColumn = (column) => {
    setCriteria(
      column === "completed" && criteria.hideCompleted
        ? setHideCompleted(criteria, false)
        : normalizeCriteria({ ...criteria, statuses: [...criteria.statuses, column] })
    );
  };

  const cardProps = {
    today,
    movingId: movingTask?._id,
    dragSourceProps: drag.dragSourceProps,
    moveHintId,
    onOpen: (task) => !movingTask && editor.openEdit(task),
    onStartMove: startMove,
  };

  const columnView = (column) => {
    const hiddenBy = columnHiddenBy(column, deferredCriteria);
    const shown = hiddenBy ? [] : groups[column];
    const stats = columnStats(groups[column]);
    const dragging = drag.draggingTask && drag.draggingTask.status !== column && drag.over?.key === column;
    return {
      hiddenBy,
      shown,
      count: groups[column].length,
      props: {
        status: column,
        tasks: shown,
        statsText: describeColumnStats(column, stats, totals[column].length),
        unestimated: hiddenBy ? 0 : stats.unestimated,
        hiddenBy,
        hiddenCount: groups[column].length,
        filtering,
        target: Boolean(movingTask) && activeColumn === column,
        targetNote:
          movingTask && column === movingTask.status
            ? "Where it is now"
            : `Move here${column === "underway" && wipMoveWarning(underwayCount, wipLimit) ? " (over your limit)" : ""}`,
        dropState: dragging ? "ok" : undefined,
        dropProps: drag.dropTargetProps(column, { check: () => null, onDrop: (task) => moveTask(task, column) }),
        wip:
          column === "underway"
            ? { limit: wipLimit, onLimitChange: setWipLimit, warning: wip.message }
            : undefined,
        card: cardProps,
        onAdd: (newStatus) => editor.openCreate({ status: newStatus }),
        onShow: showColumn,
        onClickCapture: columnClick(column),
      },
    };
  };

  const views = Object.fromEntries(BOARD_COLUMNS.map((column) => [column, columnView(column)]));
  const shownCount = BOARD_COLUMNS.reduce((sum, column) => sum + views[column].shown.length, 0);
  const order = `ordered by ${sortLabel(deferredCriteria.sort)} in each column`;
  const summary = filtering
    ? `Showing ${shownCount} of ${countLabel(tasks.length)}, ${order}`
    : `${countLabel(tasks.length)}, ${order}`;
  const visibleColumns = compact ? [activeColumn] : BOARD_COLUMNS;

  return (
    <>
      <PageHeading title="Board" description="Track tasks by status at a glance.">
        {status === "ready" && (
          <Button icon="plus" onClick={() => editor.openCreate()} ref={newTaskRef}>
            New task
          </Button>
        )}
      </PageHeading>

      {status === "loading" && (
        <p role="status" aria-live="polite">
          Loading your tasks…
        </p>
      )}

      {status === "error" && (
        <Alert>
          <p>Your tasks could not be loaded. {error}</p>
          <Button variant="secondary" icon="refresh" onClick={reload} className={styles.retry}>
            Try again
          </Button>
        </Alert>
      )}

      {status === "ready" && tasks.length === 0 && (
        <EmptyState
          icon="board"
          title="No tasks yet"
          action={
            <Button icon="plus" onClick={() => editor.openCreate()}>
              Create your first task
            </Button>
          }
        >
          <p>Add your coursework and revision, then move each task across as you start and finish it.</p>
        </EmptyState>
      )}

      {status === "ready" && tasks.length > 0 && (
        <TaskViewLayout
          criteria={criteria}
          modules={modules}
          today={today}
          onChange={setCriteria}
          onSearch={handleSearch}
          searchRef={searchRef}
          summary={summary}
          summaryRef={summaryRef}
        >
          <div className={styles.board} data-stale={isStale || undefined} onKeyDown={handleKeyDown}>
            {movingTask && (
              <div ref={bannerRef} className={styles.moveBanner}>
                <p>
                  Moving <strong>&ldquo;{movingTask.title}&rdquo;</strong> from {STATUS_LABELS[movingTask.status]}.{" "}
                  {compact ? "Choose where to:" : "Use the arrow keys and Enter, click a column, or choose:"}
                </p>
                <div className={styles.moveActions}>
                  {BOARD_COLUMNS.filter((column) => column !== movingTask.status).map((column) => (
                    <Button key={column} variant="secondary" onClick={() => dropOn(column)}>
                      To {STATUS_LABELS[column]}
                    </Button>
                  ))}
                  <Button variant="ghost" onClick={cancelMove}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {compact && (
              <div className={styles.switcher} role="group" aria-label="Column to show">
                {BOARD_COLUMNS.map((column) => (
                  <button
                    key={column}
                    type="button"
                    className={styles.switch}
                    aria-pressed={column === activeColumn}
                    onClick={() => setActiveColumn(column)}
                  >
                    <span>{STATUS_LABELS[column]}</span>{" "}
                    <span className={styles.switchCount}>
                      {views[column].count}{" "}
                      <span className="visually-hidden">
                        {views[column].count === 1 ? "task" : "tasks"}
                        {views[column].hiddenBy && ", hidden"}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            <p id={moveHintId} className="visually-hidden">
              Press M to move this task to another column.
            </p>

            <div ref={boardRef} className={styles.columns} data-compact={compact || undefined}>
              {visibleColumns.map((column) => (
                <BoardColumn key={column} {...views[column].props} />
              ))}
            </div>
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
