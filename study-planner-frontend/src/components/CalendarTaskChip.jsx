import { Icon } from "./Icon";
import { describeTaskChip } from "../utils/calendar";
import { PRIORITY_LABELS, STATUS_LABELS, deadlineStatus } from "../utils/taskDisplay";
import styles from "./CalendarTaskChip.module.css";

const STATUS_ICONS = { "not-started": "circle", underway: "halfCircle", completed: "check" };
const PRIORITY_BARS = { low: 1, medium: 2, high: 3 };

// One to three bars, like a signal meter, so priority does not rely on colour alone.
export function PriorityMeter({ priority }) {
  const filled = PRIORITY_BARS[priority] ?? 2;
  return (
    <span className={styles.meter} data-priority={priority} aria-hidden="true">
      {[1, 2, 3].map((bar) => (
        <span key={bar} className={styles.meterBar} data-filled={bar <= filled || undefined} />
      ))}
    </span>
  );
}

// The status shape: an empty circle, half circle or tick; an alert sign when overdue.
export function StatusIcon({ status, overdue, size = 14 }) {
  return (
    <Icon name={overdue ? "alert" : (STATUS_ICONS[status] ?? "circle")} size={size} className={styles.statusIcon} />
  );
}

// A task in the calendar. Clicking opens it for editing; M (while it has focus) starts move
// mode. Its accessible name gives everything the icons show ("Essay, high priority, not
// started, overdue, from Tue 1 Dec"). The "row" variant (the mobile day list) also spells
// out module, status and priority as text.
// `dragProps` makes it draggable in the month grid; `tabIndex` lets the grid keep only the
// chosen day's tasks in the Tab order.
export function CalendarTaskChip({
  task,
  today,
  variant = "chip",
  tabIndex,
  dragProps,
  describedBy,
  onOpen,
  onStartMove,
}) {
  const overdue = deadlineStatus(task, today).tone === "overdue";

  const handleKeyDown = (event) => {
    if (event.key.toLowerCase() !== "m" || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    onStartMove(task, event.currentTarget);
  };

  return (
    <button
      type="button"
      className={styles.chip}
      data-variant={variant}
      data-status={task.status}
      data-priority={task.priority}
      data-overdue={overdue || undefined}
      tabIndex={tabIndex}
      aria-label={describeTaskChip(task, today)}
      aria-describedby={describedBy}
      aria-keyshortcuts="M"
      onClick={() => onOpen(task)}
      onKeyDown={handleKeyDown}
      {...dragProps}
    >
      <StatusIcon status={task.status} overdue={overdue} size={variant === "row" ? 18 : 14} />
      <span className={styles.text}>
        <span className={styles.title}>{task.title}</span>
        {variant === "row" && (
          <span className={styles.meta}>
            {task.module} · {STATUS_LABELS[task.status]}
            {overdue && " · Overdue"} · {PRIORITY_LABELS[task.priority]} priority
          </span>
        )}
      </span>
      <PriorityMeter priority={task.priority} />
    </button>
  );
}
