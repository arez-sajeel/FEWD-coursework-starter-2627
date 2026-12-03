import { useId } from "react";
import { BoardCard } from "./BoardCard";
import { Button } from "./Button";
import { StatusIcon } from "./CalendarTaskChip";
import { Icon } from "./Icon";
import { WipLimitSetting } from "./WipLimitSetting";
import { STATUS_LABELS } from "../utils/taskDisplay";
import styles from "./BoardColumn.module.css";

const EMPTY_TEXT = {
  "not-started": "Nothing waiting to start.",
  underway: "Nothing underway.",
  completed: "Nothing completed yet.",
};

// One status column: a heading with an Add task button, its figures, and its cards as a list
// named by the heading. Underway also has the work-in-progress limit (beside its figures)
// and, when over it, a warning.
//
// hiddenBy   "status" or "completed" when the filters fold this column away: its cards are
//            replaced by a note and a button to show them (the column stays a drop target)
// target     move mode is choosing this column; it is marked with an outline and words
// dropState  "ok" while a task is dragged over it from another column
// wip        Underway only: { limit, onLimitChange, warning }
export function BoardColumn({
  status,
  tasks,
  statsText,
  unestimated,
  hiddenBy,
  hiddenCount,
  filtering,
  target,
  targetNote,
  dropState,
  dropProps,
  wip,
  card,
  onAdd,
  onShow,
  onClickCapture,
}) {
  const headingId = useId();
  const statsId = useId();
  const label = STATUS_LABELS[status];

  return (
    <section
      className={styles.column}
      data-column={status}
      data-target={target || undefined}
      data-drop={dropState}
      data-over-limit={wip?.warning ? true : undefined}
      aria-labelledby={headingId}
      tabIndex={-1}
      onClickCapture={onClickCapture}
      {...dropProps}
    >
      <header className={styles.header}>
        <h2 id={headingId} className={styles.heading} data-status={status}>
          <StatusIcon status={status} size={18} />
          {label}
        </h2>
        <Button variant="ghost" icon="plus" className={styles.add} onClick={() => onAdd(status)}>
          Add task <span className="visually-hidden">to {label}</span>
        </Button>
        <div className={styles.figures}>
          <p id={statsId} className={styles.stats}>
            {statsText}
            {unestimated > 0 && (
              <span className={styles.unestimated}>
                {" "}
                {unestimated === 1 ? "1 task has" : `${unestimated} tasks have`} no estimate
              </span>
            )}
          </p>
          {wip && <WipLimitSetting limit={wip.limit} onLimitChange={wip.onLimitChange} />}
        </div>
      </header>

      {wip?.warning && (
        <p className={styles.warning}>
          <Icon name="alert" size={18} className={styles.warningIcon} />
          <span>{wip.warning}</span>
        </p>
      )}

      {target && (
        <p className={styles.targetNote}>
          <Icon name="move" size={16} />
          {targetNote}
        </p>
      )}

      {hiddenBy ? (
        <div className={styles.folded}>
          <p>
            {hiddenBy === "completed"
              ? "Completed tasks are hidden."
              : "Hidden by your status filter."}{" "}
            {hiddenCount > 0 && `${hiddenCount === 1 ? "1 task matches" : `${hiddenCount} tasks match`} here.`}
          </p>
          <Button variant="secondary" className={styles.show} onClick={() => onShow(status)}>
            Show {label.toLowerCase()} tasks
          </Button>
        </div>
      ) : tasks.length > 0 ? (
        <ul className={styles.list} aria-labelledby={headingId} aria-describedby={statsId}>
          {tasks.map((task) => (
            <BoardCard
              key={task._id}
              task={task}
              today={card.today}
              moving={task._id === card.movingId}
              dragProps={card.dragSourceProps(task)}
              moveHintId={card.moveHintId}
              onOpen={card.onOpen}
              onStartMove={card.onStartMove}
            />
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>{filtering ? "No matching tasks." : EMPTY_TEXT[status]}</p>
      )}
    </section>
  );
}
