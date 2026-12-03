import { useState } from "react";
import { CalendarTaskChip } from "./CalendarTaskChip";
import { describeDay, formatShortMonth, splitDayTasks, validateReschedule } from "../utils/calendar";
import styles from "./MonthGrid.module.css";

// One day of the full month grid: the day number, the tasks due that day and, when they do
// not all fit, a "+N more" button that expands the day in place.
//
// mover      the task being moved or dragged, if any: days it cannot go to are hatched and
//            their name says why
// moving     move mode is on, so a click anywhere in the day (even on a task) drops it here
// dropError  why the task being dragged over this day cannot be dropped here
// dropErrorAt  "top" or "bottom": the edge of the day to show dropError at, away from the
//            pointer, so the dragged task never covers it
export function CalendarDay({
  day,
  column,
  today,
  tasks,
  active,
  mover,
  moving,
  dropProps,
  dropState,
  dropError,
  dropErrorAt = "bottom",
  dragSourceProps,
  moveHintId,
  onActivate,
  onOpenTask,
  onStartMove,
}) {
  const [expanded, setExpanded] = useState(false);
  const { date, inMonth } = day;
  const dayNumber = Number(date.slice(8));
  const blocked = mover ? validateReschedule(mover, date, today) : null;
  const { shown, hiddenCount } = expanded ? { shown: tasks, hiddenCount: 0 } : splitDayTasks(tasks);
  const tabIndex = active ? 0 : -1;

  let label = describeDay({ date, today, tasks });
  if (blocked) label += `, cannot move here: ${blocked}`;

  // A click on a task or the "more" button is theirs, except in move mode.
  const handleClick = (event) => {
    if (!moving && event.target.closest("button")) return;
    onActivate(date);
  };

  return (
    <div
      role="gridcell"
      data-date={date}
      tabIndex={tabIndex}
      aria-label={label}
      aria-current={date === today ? "date" : undefined}
      className={styles.day}
      data-outside={!inMonth || undefined}
      data-past={date < today || undefined}
      data-blocked={blocked ? true : undefined}
      data-drop={dropState}
      style={{ gridColumn: column + 1 }}
      onClick={handleClick}
      {...dropProps}
    >
      <div className={styles.dayHead} aria-hidden="true">
        <span className={styles.dayNumber}>{dayNumber}</span>
        {(dayNumber === 1 || !inMonth) && <span className={styles.dayMonth}>{formatShortMonth(date)}</span>}
        {date === today && <span className={styles.todayLabel}>Today</span>}
      </div>

      {shown.length > 0 && (
        <ul className={styles.dayTasks}>
          {shown.map((task) => (
            <li key={task._id}>
              <CalendarTaskChip
                task={task}
                today={today}
                tabIndex={tabIndex}
                dragProps={dragSourceProps?.(task)}
                describedBy={moveHintId}
                onOpen={onOpenTask}
                onStartMove={onStartMove}
              />
            </li>
          ))}
        </ul>
      )}

      {(hiddenCount > 0 || expanded) && (
        <button
          type="button"
          className={styles.more}
          tabIndex={tabIndex}
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? (
            "Show fewer"
          ) : (
            <>
              +{hiddenCount} more <span className="visually-hidden">tasks</span>
            </>
          )}
        </button>
      )}

      {dropError && (
        <p className={styles.dropReason} data-at={dropErrorAt} aria-hidden="true">
          {dropError}
        </p>
      )}
    </div>
  );
}
