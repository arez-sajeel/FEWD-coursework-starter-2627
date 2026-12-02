import { useId } from "react";
import { Button } from "./Button";
import { PriorityMeter } from "./CalendarTaskChip";
import { Icon } from "./Icon";
import { isMoveShortcut } from "../hooks/useMoveMode";
import { formatDate } from "../utils/dates";
import { describeLogged } from "../utils/hours";
import { PRIORITY_LABELS, deadlineStatus } from "../utils/taskDisplay";
import styles from "./BoardCard.module.css";

// One task on the board: title (the button that opens it for editing), module, priority, the
// deadline in words and the time logged against the estimate, plus a Move button (the way to
// move it on touch screens, and for anyone who prefers not to drag). M on the title starts
// move mode too. Priority and overdue each have words and a shape, not only a colour.
export function BoardCard({ task, today, moving, dragProps, moveHintId, onOpen, onStartMove }) {
  const detailsId = useId();
  const { label, tone } = deadlineStatus(task, today);
  const overdue = tone === "overdue";
  const due = label ?? `Due ${formatDate(task.deadline, { today })}`;

  const handleKeyDown = (event) => {
    if (!isMoveShortcut(event)) return;
    event.preventDefault();
    onStartMove(task, event.currentTarget);
  };

  return (
    <li
      className={styles.card}
      data-status={task.status}
      data-priority={task.priority}
      data-overdue={overdue || undefined}
      data-moving={moving || undefined}
      {...dragProps}
    >
      <h3 className={styles.title}>
        <button
          type="button"
          className={styles.open}
          data-card-open={task._id}
          aria-describedby={`${detailsId} ${moveHintId}`}
          aria-keyshortcuts="M"
          onClick={() => onOpen(task)}
          onKeyDown={handleKeyDown}
        >
          {task.title}
        </button>
      </h3>

      <div id={detailsId} className={styles.details}>
        <p className={styles.meta}>
          <span className={styles.module}>{task.module}</span>
          <span className={styles.priority}>
            <PriorityMeter priority={task.priority} />
            {PRIORITY_LABELS[task.priority] ?? task.priority} priority
          </span>
        </p>
        <p className={styles.due} data-tone={tone}>
          {overdue && <Icon name="alert" size={14} className={styles.dueIcon} />}
          <time dateTime={task.deadline}>{due}</time>
        </p>
        <p className={styles.hours}>{describeLogged(task)}</p>
      </div>

      <Button
        variant="ghost"
        icon="move"
        className={styles.move}
        onClick={(event) => onStartMove(task, event.currentTarget)}
      >
        Move <span className="visually-hidden">{task.title}</span>
      </Button>
    </li>
  );
}
