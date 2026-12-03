import { useCallback, useMemo, useRef, useState } from "react";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { ExportMenu } from "../components/ExportMenu";
import { PageHeading } from "../components/PageHeading";
import { TaskForm } from "../components/TaskForm";
import { TaskList } from "../components/TaskList";
import { TaskViewLayout } from "../components/TaskViewLayout";
import { useOpenTaskFromUrl } from "../hooks/useOpenTaskFromUrl";
import { useSlashShortcut } from "../hooks/useSlashShortcut";
import { HIDDEN_NOTE, useTaskEditor } from "../hooks/useTaskEditor";
import { useTaskViewCriteria } from "../hooks/useTaskViewCriteria";
import { useTasks } from "../hooks/useTasks";
import { useToast } from "../hooks/useToast";
import { useToday } from "../hooks/useToday";
import { STATUS_LABELS } from "../utils/taskDisplay";
import {
  clearFilters,
  describeNoResults,
  filterTasks,
  hasActiveFilters,
  matchesCriteria,
  setHideCompleted,
  sortTasks,
} from "../utils/taskFilters";
import { searchTokens } from "../utils/taskSearch";
import styles from "./TasksPage.module.css";

const countLabel = (count) => (count === 1 ? "1 task" : `${count} tasks`);

// The task list with search, filters and sort (all kept in the URL), plus create, edit,
// quick status change and delete.
export function TasksPage() {
  const { tasks, status, error, reload, create, update, changeStatus, remove } = useTasks();
  const toast = useToast();
  const today = useToday();
  const { criteria, deferredCriteria, setCriteria, handleSearch, modules, isStale } = useTaskViewCriteria(tasks);
  const [deletingId, setDeletingId] = useState(null);
  // Where focus goes when the control that opened a dialog has gone (e.g. a deleted card).
  const newTaskRef = useRef(null);
  const searchRef = useRef(null);
  const summaryRef = useRef(null);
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
  useOpenTaskFromUrl({ tasks, ready: status === "ready", openEdit: editor.openEdit });

  const visibleTasks = useMemo(
    () => sortTasks(filterTasks(tasks, deferredCriteria, today), deferredCriteria.sort),
    [tasks, deferredCriteria, today]
  );
  const highlight = useMemo(() => searchTokens(deferredCriteria.q), [deferredCriteria.q]);
  const filtering = hasActiveFilters(deferredCriteria) || deferredCriteria.hideCompleted;

  const deletingTask = tasks.find((task) => task._id === deletingId) ?? null;

  const openCreate = () => editor.openCreate();

  const clearAll = () => {
    setCriteria(clearFilters(criteria));
    searchRef.current?.focus();
  };

  const showCompleted = () => {
    setCriteria(setHideCompleted(criteria, false));
    summaryRef.current?.focus();
  };

  // If the new status takes the task out of the current view, its card (and the select that
  // has focus) disappears, so focus moves to the result count first and a toast explains.
  // The provider has already rolled back and shown an error toast if the change fails.
  const handleStatusChange = useCallback(
    (task, newStatus) => {
      const leavesView = !matchesCriteria({ ...task, status: newStatus }, deferredCriteria, today);
      if (leavesView) summaryRef.current?.focus();
      changeStatus(task._id, newStatus)
        .then((saved) => {
          if (leavesView) {
            toast.success(`"${saved.title}" is now ${STATUS_LABELS[newStatus].toLowerCase()}.${HIDDEN_NOTE}`);
          }
        })
        .catch(() => {});
    },
    [changeStatus, deferredCriteria, today, toast]
  );

  const handleDelete = useCallback((task) => setDeletingId(task._id), []);

  // The task disappears at once (optimistic); the success message waits for the server, so
  // it can never be followed by "it was put back".
  const confirmDelete = async () => {
    const task = deletingTask;
    setDeletingId(null);
    try {
      await remove(task._id);
      toast.success(`Task "${task.title}" deleted.`);
    } catch {
      // Already reported by the provider's error toast.
    }
  };

  const summary = filtering
    ? `Showing ${visibleTasks.length} of ${countLabel(tasks.length)}`
    : countLabel(tasks.length);

  // Only worked out when nothing matches: would a completed task match if they were shown?
  const completedWouldMatch =
    visibleTasks.length === 0 &&
    deferredCriteria.hideCompleted &&
    filterTasks(tasks, setHideCompleted(deferredCriteria, false), today).length > 0;

  return (
    <>
      <PageHeading title="Tasks" description="Everything you need to get done, in one list.">
        {status === "ready" && tasks.length > 0 && <ExportMenu allTasks={tasks} viewTasks={visibleTasks} />}
        {status === "ready" && (
          <Button icon="plus" onClick={openCreate} ref={newTaskRef}>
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
          icon="tasks"
          title="No tasks yet"
          action={
            <Button icon="plus" onClick={openCreate}>
              Create your first task
            </Button>
          }
        >
          <p>Add your coursework, revision and deadlines to start planning.</p>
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
          {visibleTasks.length > 0 ? (
            <div className={styles.listWrap} data-stale={isStale || undefined}>
              <TaskList
                tasks={visibleTasks}
                today={today}
                highlight={highlight}
                onStatusChange={handleStatusChange}
                onEdit={editor.openEdit}
                onDelete={handleDelete}
              />
            </div>
          ) : (
            <EmptyState
              icon="search"
              title="No tasks match"
              action={
                <div className={styles.noResultsActions}>
                  {completedWouldMatch && (
                    <Button variant="secondary" onClick={showCompleted}>
                      Show completed tasks
                    </Button>
                  )}
                  {hasActiveFilters(deferredCriteria) && (
                    <Button icon="close" onClick={clearAll}>
                      Clear search and filters
                    </Button>
                  )}
                </div>
              }
            >
              <p>
                {describeNoResults(deferredCriteria, today)}
                {completedWouldMatch && " Some completed tasks match, but completed tasks are hidden."}
              </p>
            </EmptyState>
          )}
        </TaskViewLayout>
      )}

      {editor.form && <TaskForm key={editor.form.key} {...editor.form.props} />}

      {deletingTask && (
        <ConfirmDialog
          title="Delete this task?"
          confirmLabel="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setDeletingId(null)}
          returnFocusRef={newTaskRef}
        >
          <p>
            &ldquo;{deletingTask.title}&rdquo; will be removed permanently. This cannot be undone.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
