import { useCallback, useDeferredValue, useId, useMemo, useRef, useState } from "react";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { FilterChips } from "../components/FilterChips";
import { PageHeading } from "../components/PageHeading";
import { TaskFilters } from "../components/TaskFilters";
import { TaskForm } from "../components/TaskForm";
import { TaskList } from "../components/TaskList";
import { TaskToolbar } from "../components/TaskToolbar";
import { useSlashShortcut } from "../hooks/useSlashShortcut";
import { useTaskCriteria } from "../hooks/useTaskCriteria";
import { useTasks } from "../hooks/useTasks";
import { useToast } from "../hooks/useToast";
import { useToday } from "../hooks/useToday";
import { STATUS_LABELS, moduleSuggestions } from "../utils/taskDisplay";
import {
  clearFilters,
  countPanelFilters,
  describeNoResults,
  filterChips,
  filterTasks,
  hasActiveFilters,
  matchesCriteria,
  restrictToModules,
  setHideCompleted,
  sortTasks,
} from "../utils/taskFilters";
import { searchTokens } from "../utils/taskSearch";
import styles from "./TasksPage.module.css";

const countLabel = (count) => (count === 1 ? "1 task" : `${count} tasks`);

const HIDDEN_NOTE = " It is hidden by your current filters.";

// The task list with search, filters and sort (all kept in the URL), plus create, edit,
// quick status change and delete.
export function TasksPage() {
  const { tasks, status, error, reload, create, update, changeStatus, remove } = useTasks();
  const toast = useToast();
  const today = useToday();
  const [urlCriteria, setCriteria] = useTaskCriteria();
  // null, { mode: "create" } or { mode: "edit", taskId }
  const [editor, setEditor] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersId = useId();
  // Where focus goes when the control that opened a dialog has gone (e.g. a deleted card).
  const newTaskRef = useRef(null);
  const searchRef = useRef(null);
  const summaryRef = useRef(null);
  useSlashShortcut(searchRef);

  const modules = useMemo(() => moduleSuggestions(tasks), [tasks]);
  // Modules the user does not have (an old bookmark or an edited URL) are ignored. Nothing
  // below is shown or written back to the URL until the tasks have loaded.
  const criteria = useMemo(() => restrictToModules(urlCriteria, modules), [urlCriteria, modules]);

  // The search box and chips use `criteria` and update at once; the list uses a deferred
  // copy, which React re-renders in the background and abandons if the user types again.
  // The URL's criteria are deferred (not `criteria`), so the list never lags behind the
  // module list when the tasks arrive, only behind the URL.
  const deferredUrlCriteria = useDeferredValue(urlCriteria);
  const deferredCriteria = useMemo(
    () => restrictToModules(deferredUrlCriteria, modules),
    [deferredUrlCriteria, modules]
  );
  const visibleTasks = useMemo(
    () => sortTasks(filterTasks(tasks, deferredCriteria, today), deferredCriteria.sort),
    [tasks, deferredCriteria, today]
  );
  const highlight = useMemo(() => searchTokens(deferredCriteria.q), [deferredCriteria.q]);
  const chips = useMemo(() => filterChips(criteria, today), [criteria, today]);
  const filtering = hasActiveFilters(deferredCriteria) || deferredCriteria.hideCompleted;
  const isStale = urlCriteria !== deferredUrlCriteria;

  const editingTask = editor?.mode === "edit" ? tasks.find((task) => task._id === editor.taskId) : null;
  const deletingTask = tasks.find((task) => task._id === deletingId) ?? null;
  // An edit whose task has disappeared (deleted elsewhere) is not shown as a create form.
  const formOpen = editor?.mode === "create" || Boolean(editingTask);

  const openCreate = () => setEditor({ mode: "create" });
  const closeForm = () => setEditor(null);

  // The first letter of a new search adds one history entry; the rest of the typing replaces
  // it, so Back returns to the list as it was before searching, not one letter at a time.
  const handleSearch = (q) => setCriteria({ ...criteria, q }, { replace: criteria.q !== "" });

  const clearAll = () => {
    setCriteria(clearFilters(criteria));
    searchRef.current?.focus();
  };

  const showCompleted = () => {
    setCriteria(setHideCompleted(criteria, false));
    summaryRef.current?.focus();
  };

  const hiddenNote = (task) => (matchesCriteria(task, criteria, today) ? "" : HIDDEN_NOTE);

  const saveTask = async (payload) => {
    if (editingTask) {
      const saved = await update(editingTask._id, payload);
      toast.success(`Changes to "${saved.title}" saved.${hiddenNote(saved)}`);
    } else {
      const saved = await create(payload);
      toast.success(`Task "${saved.title}" created.${hiddenNote(saved)}`);
    }
    closeForm();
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

  const handleEdit = useCallback((task) => setEditor({ mode: "edit", taskId: task._id }), []);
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
        <div className={styles.layout}>
          <div className={styles.toolbar}>
            <TaskToolbar
              criteria={criteria}
              onSearch={handleSearch}
              onChange={setCriteria}
              searchRef={searchRef}
              filterCount={countPanelFilters(criteria)}
              filtersOpen={filtersOpen}
              onToggleFilters={() => setFiltersOpen((open) => !open)}
              panelId={filtersId}
            />
          </div>

          <section id={filtersId} className={styles.filters} data-open={filtersOpen} aria-labelledby={`${filtersId}-title`}>
            <h2 id={`${filtersId}-title`} className={styles.filtersTitle}>
              Filters
            </h2>
            <TaskFilters criteria={criteria} modules={modules} onChange={setCriteria} />
          </section>

          <div className={styles.results}>
            <FilterChips
              chips={chips}
              onRemove={(chip) => setCriteria(chip.remove(criteria))}
              onClearAll={() => setCriteria(clearFilters(criteria))}
              fallbackFocusRef={searchRef}
            />

            <p ref={summaryRef} tabIndex={-1} role="status" className={styles.summary}>
              {summary}
            </p>

            {visibleTasks.length > 0 ? (
              <div className={styles.listWrap} data-stale={isStale || undefined}>
                <TaskList
                  tasks={visibleTasks}
                  today={today}
                  highlight={highlight}
                  onStatusChange={handleStatusChange}
                  onEdit={handleEdit}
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
          </div>
        </div>
      )}

      {formOpen && (
        <TaskForm
          key={editingTask?._id ?? "new"}
          task={editingTask}
          moduleOptions={modules}
          onSubmit={saveTask}
          onClose={closeForm}
          returnFocusRef={newTaskRef}
        />
      )}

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
