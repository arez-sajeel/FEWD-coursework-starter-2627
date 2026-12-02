import { useId } from "react";
import { Button } from "./Button";
import { CalendarTaskChip } from "./CalendarTaskChip";
import { formatLongDate } from "../utils/calendar";
import { formatDate } from "../utils/dates";
import styles from "./DayAgenda.module.css";

// The chosen day's tasks under the compact month (phones and touch screens): what is due,
// each with a Move button (the touch way to reschedule), what is under way that day (tasks
// whose start-to-deadline span covers it), and a button to add a task unless the day is past.
export function DayAgenda({ date, today, dueTasks, activeTasks, moveHintId, onOpenTask, onStartMove, onCreate }) {
  const headingId = useId();
  const shortDate = formatDate(date, { today });

  return (
    <section className={styles.agenda} aria-labelledby={headingId}>
      <div className={styles.header}>
        <h2 id={headingId} className={styles.title}>
          {formatLongDate(date, today)}
        </h2>
        {date >= today && (
          <Button variant="secondary" icon="plus" onClick={() => onCreate(date)}>
            Add task <span className="visually-hidden">on {shortDate}</span>
          </Button>
        )}
      </div>

      {dueTasks.length > 0 ? (
        <ul className={styles.list} aria-label={`Due on ${shortDate}`}>
          {dueTasks.map((task) => (
            <li key={task._id} className={styles.item}>
              <CalendarTaskChip
                task={task}
                today={today}
                variant="row"
                describedBy={moveHintId}
                onOpen={onOpenTask}
                onStartMove={onStartMove}
              />
              <Button variant="ghost" icon="move" onClick={(event) => onStartMove(task, event.currentTarget)}>
                Move <span className="visually-hidden">{task.title}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>Nothing due on this day.</p>
      )}

      {activeTasks.length > 0 && (
        <>
          <h3 className={styles.subheading}>In progress</h3>
          <ul className={styles.list} aria-label={`In progress on ${shortDate}`}>
            {activeTasks.map((task) => (
              <li key={task._id} className={styles.item}>
                <CalendarTaskChip
                  task={task}
                  today={today}
                  variant="row"
                  describedBy={moveHintId}
                  onOpen={onOpenTask}
                  onStartMove={onStartMove}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
