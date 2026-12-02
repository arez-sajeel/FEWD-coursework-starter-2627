import { Link } from "react-router";
import styles from "./SummaryTiles.module.css";

const NOUN = { overdue: "overdue", today: "due today", week: "due in the next 7 days" };

const linkName = ({ id, count }) => `${count} ${count === 1 ? "task" : "tasks"} ${NOUN[id]}`;

// The at-a-glance numbers. Each tile is a link to the Tasks page filtered to exactly the
// tasks it counts. The link's accessible name is the whole sentence ("2 tasks overdue"),
// so it makes sense on its own in a screen reader's links list.
export function SummaryTiles({ summary }) {
  const { views, completion, completedHref } = summary;

  return (
    <ul className={styles.tiles}>
      {views.map((view) => (
        <li key={view.id}>
          <Link
            to={view.href}
            className={styles.tile}
            data-tone={view.id === "overdue" && view.count > 0 ? "alert" : undefined}
            aria-label={`${linkName(view)}, view in Tasks`}
          >
            <span className={styles.value}>{view.count}</span>
            <span className={styles.label}>{view.label}</span>
          </Link>
        </li>
      ))}
      <li>
        <Link
          to={completedHref}
          className={styles.tile}
          aria-label={`${completion.percent}% complete: ${completion.completed} of ${completion.total} tasks done, view completed tasks`}
        >
          <span className={styles.value}>{completion.percent}%</span>
          <span className={styles.label}>
            Complete · {completion.completed} of {completion.total} done
          </span>
          <span className={styles.meter} aria-hidden="true">
            <span className={styles.meterFill} style={{ width: `${completion.percent}%` }} />
          </span>
        </Link>
      </li>
    </ul>
  );
}
