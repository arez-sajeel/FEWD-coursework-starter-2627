import { Alert } from "./Alert";
import { Button } from "./Button";
import { SlowRequestNotice } from "./SlowRequestNotice";
import styles from "./TasksLoadStatus.module.css";

// What a page shows while the task list is not ready: a loading message (a status, so it is
// announced) or, if loading failed, the reason with a Try again button. The same on every
// page that shows tasks; nothing at all once they are ready.
export function TasksLoadStatus({ status, error, onRetry }) {
  if (status === "loading") {
    return (
      <>
        <p role="status" aria-live="polite" className={styles.loading}>
          Loading your tasks…
        </p>
        <SlowRequestNotice active />
      </>
    );
  }
  if (status === "error") {
    return (
      <Alert>
        <p>Your tasks could not be loaded. {error}</p>
        <Button variant="secondary" icon="refresh" onClick={onRetry} className={styles.retry}>
          Try again
        </Button>
      </Alert>
    );
  }
  return null;
}
