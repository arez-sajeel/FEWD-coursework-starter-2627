import { memo } from "react";
import { TaskCard } from "./TaskCard";
import styles from "./TaskList.module.css";

// The list of task cards. memo() lets React skip it while only the search box has changed:
// the page passes it the deferred results (see useDeferredValue in TasksPage), so the
// cards re-render in the background rather than on every keystroke. That only works while
// the handlers keep the same identity, so the page builds them with useCallback.
// The hidden heading keeps the outline in order (page h1, this h2, each card's h3) for
// screen reader users moving by headings, whether or not the Filters panel (h2) is open.
export const TaskList = memo(function TaskList({ tasks, today, highlight, onStatusChange, onEdit, onDelete }) {
  return (
    <>
      <h2 className="visually-hidden">Task list</h2>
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
    </>
  );
});
