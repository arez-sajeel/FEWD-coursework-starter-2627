import { Link } from "react-router";
import { formatHours } from "../utils/hours";
import styles from "./ModuleProgress.module.css";

const hoursText = ({ actualHours, estimatedHours }) =>
  estimatedHours > 0
    ? `${formatHours(actualHours)} spent of ${formatHours(estimatedHours)} estimated`
    : `${formatHours(actualHours)} spent`;

// One row per module: its name (a link to the module's tasks), a completion bar and the same
// figures as text. The bar is decorative (aria-hidden) because the text says it all.
export function ModuleProgress({ rows }) {
  return (
    <ul className={styles.list}>
      {rows.map((row) => (
        <li key={row.module} className={styles.row}>
          <div className={styles.heading}>
            {row.href ? (
              <Link to={row.href} className={styles.name}>
                {row.module}
              </Link>
            ) : (
              <span className={styles.name}>{row.module}</span>
            )}
            <span className={styles.percent}>{row.percent}%</span>
          </div>
          <span className={styles.track} aria-hidden="true">
            <span className={styles.fill} style={{ width: `${row.percent}%` }} />
          </span>
          <p className={styles.figures}>
            {row.completed} of {row.total} {row.total === 1 ? "task" : "tasks"} done · {hoursText(row)}
          </p>
        </li>
      ))}
    </ul>
  );
}
