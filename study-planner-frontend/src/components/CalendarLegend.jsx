import { PriorityMeter, StatusIcon } from "./CalendarTaskChip";
import styles from "./CalendarLegend.module.css";

const STATUS_KEYS = [
  { status: "not-started", label: "Not started" },
  { status: "underway", label: "Underway" },
  { status: "completed", label: "Completed" },
  { status: "not-started", overdue: true, label: "Overdue" },
];

const PRIORITY_KEYS = [
  { priority: "low", label: "Low priority" },
  { priority: "medium", label: "Medium priority" },
  { priority: "high", label: "High priority" },
];

// What the calendar's icons mean, and how to move a task. `compact` is the phone layout,
// which has no span bars and no dragging.
export function CalendarLegend({ compact }) {
  return (
    <div className={styles.legend}>
      <h2 className="visually-hidden">Key</h2>
      <ul className={styles.keys}>
        {STATUS_KEYS.map((key) => (
          <li key={key.label} className={styles.key} data-overdue={key.overdue || undefined}>
            <StatusIcon status={key.status} overdue={key.overdue} />
            {key.label}
          </li>
        ))}
        {PRIORITY_KEYS.map((key) => (
          <li key={key.label} className={styles.key}>
            <PriorityMeter priority={key.priority} />
            {key.label}
          </li>
        ))}
        {!compact && (
          <li className={styles.key}>
            <span className={styles.barSample} aria-hidden="true" />
            Start date to deadline
          </li>
        )}
      </ul>
      <p className={styles.tip}>
        {compact
          ? "To reschedule a task, choose Move, then tap the new day."
          : "To reschedule a task, drag it to another day, or focus it and press M, then choose a day with the arrow keys and press Enter."}
      </p>
    </div>
  );
}
