import { memo } from "react";
import { TaskCard } from "./TaskCard";
import styles from "./TaskList.module.css";

// The list of task cards. memo() lets React skip it while only the search box has changed:
// the page passes it the deferred results (see useDeferredValue in TasksPage), so the
// cards re-render in the background rather than on every keystroke. That only works while
// the handlers keep the same identity, so the page builds them with useCallback.
export const TaskList = memo(function TaskList({ tasks, today, highlight, onStatusChange, onEdit, onDelete }) {
  return (
    <ul aria-label="Tasks" className={styles.list}>
      {tasks.map((task) => (
        <li key={task._id}>
          <TaskCard
            task={task}
            today={today}
            highlight={highlight}
            onStatusChange={onStatusChange}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </li>
      ))}
    </ul>
  );
});
