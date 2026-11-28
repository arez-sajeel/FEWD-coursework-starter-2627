import { useMemo, useRef, useState } from "react";
import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyState } from "../components/EmptyState";
import { PageHeading } from "../components/PageHeading";
import { TaskCard } from "../components/TaskCard";
import { TaskForm } from "../components/TaskForm";
import { useTasks } from "../hooks/useTasks";
import { useToast } from "../hooks/useToast";
import { useToday } from "../hooks/useToday";
import { moduleSuggestions, sortByDeadline } from "../utils/taskDisplay";
import styles from "./TasksPage.module.css";

const countLabel = (count) => (count === 1 ? "1 task" : `${count} tasks`);

// The task list (nearest deadline first) with create, edit, quick status and delete.
// Search, filters and other views are separate features.
export function TasksPage() {
  const { tasks, status, error, reload, create, update, changeStatus, remove } = useTasks();
  const toast = useToast();
  const today = useToday();
  // null, { mode: "create" } or { mode: "edit", taskId }
  const [editor, setEditor] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  // Where focus goes when the control that opened a dialog has gone (e.g. a deleted card).
  const newTaskRef = useRef(null);

  const sortedTasks = useMemo(() => sortByDeadline(tasks), [tasks]);
  const modules = useMemo(() => moduleSuggestions(tasks), [tasks]);

  const editingTask = editor?.mode === "edit" ? tasks.find((task) => task._id === editor.taskId) : null;
  const deletingTask = tasks.find((task) => task._id === deletingId) ?? null;
  // An edit whose task has disappeared (deleted elsewhere) is not shown as a create form.
  const formOpen = editor?.mode === "create" || Boolean(editingTask);

  const openCreate = () => setEditor({ mode: "create" });
  const closeForm = () => setEditor(null);

  const saveTask = async (payload) => {
    if (editingTask) {
      const saved = await update(editingTask._id, payload);
      toast.success(`Changes to "${saved.title}" saved.`);
    } else {
      const saved = await create(payload);
      toast.success(`Task "${saved.title}" created.`);
    }
    closeForm();
  };

  // The provider has already rolled back and shown an error toast if this fails.
  const handleStatusChange = (task, newStatus) => {
    changeStatus(task._id, newStatus).catch(() => {});
  };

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
        <div>
          <p className={styles.summary}>{countLabel(tasks.length)}, nearest deadline first</p>
          <ul aria-label="Tasks" className={styles.list}>
            {sortedTasks.map((task) => (
              <li key={task._id}>
                <TaskCard
                  task={task}
                  today={today}
                  onStatusChange={handleStatusChange}
                  onEdit={() => setEditor({ mode: "edit", taskId: task._id })}
                  onDelete={() => setDeletingId(task._id)}
                />
              </li>
            ))}
          </ul>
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
