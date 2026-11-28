import { Alert } from "../components/Alert";
import { Button } from "../components/Button";
import { EmptyState } from "../components/EmptyState";
import { PageHeading } from "../components/PageHeading";
import { useTasks } from "../hooks/useTasks";
import styles from "./TasksPage.module.css";

const countLabel = (count) => (count === 1 ? "1 task" : `${count} tasks`);

// Placeholder: shows the shared task data's loading, error and count states. The list,
// search and filters are built on top of this in the next feature.
export function TasksPage() {
  const { tasks, status, error, reload } = useTasks();

  return (
    <>
      <PageHeading title="Tasks" description="Everything you need to get done, in one list." />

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

      {status === "ready" && (
        <EmptyState icon="tasks" title={`You have ${countLabel(tasks.length)}`}>
          <p>The task list with search and filters will appear here.</p>
        </EmptyState>
      )}
    </>
  );
}
