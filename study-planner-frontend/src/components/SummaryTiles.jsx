import { Link } from "react-router";
import styles from "./SummaryTiles.module.css";

// The at-a-glance numbers. Each tile is a link to the Tasks page filtered to exactly the
// tasks it counts. The link is named by its visible text, so speech-input users can say what
// they see ("2 Overdue"), plus a few hidden words so it makes sense on its own in a screen
// reader's links list ("2 Overdue, view these tasks").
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
          >
            <span className={styles.value}>{view.count}</span>{" "}
            <span className={styles.label}>{view.label}</span>
            <span className="visually-hidden">, view these tasks</span>
          </Link>
        </li>
      ))}
      <li>
        <Link to={completedHref} className={styles.tile}>
          <span className={styles.value}>{completion.percent}%</span>{" "}
          <span className={styles.label}>
            Complete · {completion.completed} of {completion.total} done
          </span>
          <span className="visually-hidden">, view completed tasks</span>
          <span className={styles.meter} aria-hidden="true">
            <span className={styles.meterFill} style={{ width: `${completion.percent}%` }} />
          </span>
        </Link>
      </li>
    </ul>
  );
}
