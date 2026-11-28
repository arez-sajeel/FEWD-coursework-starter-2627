import { useId } from "react";
import { Button } from "./Button";
import { Highlight } from "./Highlight";
import { Icon } from "./Icon";
import { formatDate } from "../utils/dates";
import { PRIORITY_LABELS, STATUS_LABELS, deadlineStatus } from "../utils/taskDisplay";
import { matchSnippet } from "../utils/taskSearch";
import { STATUSES } from "../utils/taskValidation";
import styles from "./TaskCard.module.css";

const NO_HIGHLIGHT = [];

// One task in the list. The status select doubles as the status badge and the quick way to
// change it. Every control's accessible name includes the task title, so a screen reader
// user moving between controls knows which task each one belongs to.
// `highlight` is the current search words: they are marked in the title and module, and a
// match in a field the card does not show (description, tags, notes) gets a snippet line.
export function TaskCard({ task, today, highlight = NO_HIGHLIGHT, onStatusChange, onEdit, onDelete }) {
  const titleId = useId();
  const statusId = useId();
  const { label, tone } = deadlineStatus(task, today);
  const completed = task.status === "completed";
  const snippet = highlight.length > 0 ? matchSnippet(task, highlight) : null;

  return (
    <article className={styles.card} data-status={task.status} aria-labelledby={titleId}>
      <div className={styles.main}>
        <h3 id={titleId} className={styles.title}>
          {completed && <Icon name="check" size={18} className={styles.doneIcon} />}
          <span>
            <Highlight text={task.title} tokens={highlight} />
          </span>
          {completed && (
            <>
              {" "}
              <span className="visually-hidden">(completed)</span>
            </>
          )}
        </h3>

        <p className={styles.meta}>
          <span className={styles.module}>
            <Highlight text={task.module} tokens={highlight} />
          </span>
          <span className={styles.priority} data-priority={task.priority}>
            {PRIORITY_LABELS[task.priority] ?? task.priority} priority
          </span>
        </p>

        {snippet && (
          <p className={styles.snippet}>
            <span className={styles.snippetLabel}>{snippet.label}:</span>{" "}
            <Highlight text={snippet.text} tokens={highlight} />
          </p>
        )}

        <p className={styles.deadline}>
          <Icon name="calendar" size={16} className={styles.deadlineIcon} />
          <span className="visually-hidden">Deadline: </span>
          <time dateTime={task.deadline}>{formatDate(task.deadline, { today })}</time>
          {label && (
            <span className={styles.relative} data-tone={tone}>
              {label}
            </span>
          )}
        </p>
      </div>

      <div className={styles.controls}>
        <label htmlFor={statusId} className="visually-hidden">
          Status of {task.title}
        </label>
        <select
          id={statusId}
          className={styles.status}
          data-status={task.status}
          value={task.status}
          onChange={(event) => onStatusChange(task, event.target.value)}
        >
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <Button variant="ghost" icon="edit" onClick={() => onEdit(task)} className={styles.action}>
          <span className={styles.actionLabel}>Edit</span> <span className="visually-hidden">{task.title}</span>
        </Button>
        <Button variant="ghost" icon="trash" onClick={() => onDelete(task)} className={styles.action}>
          <span className={styles.actionLabel}>Delete</span> <span className="visually-hidden">{task.title}</span>
        </Button>
      </div>
    </article>
  );
}
