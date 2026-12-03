import { CalendarDay } from "./CalendarDay";
import { Icon } from "./Icon";
import { dateForKey, describeDay, validateReschedule, weekSpans } from "../utils/calendar";
import { deadlineStatus } from "../utils/taskDisplay";
import styles from "./MonthGrid.module.css";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const NO_TASKS = [];

// The month as an ARIA grid (the WAI-ARIA "grid" pattern, as in the APG date picker):
// rows of weeks, one gridcell per day, named by describeDay(). It is a single Tab stop: only
// the active day has tabIndex 0 (a "roving tabindex"), the arrow keys, Home/End and
// PageUp/PageDown move between days (dateForKey), and Enter or Space activates the day.
// Tab goes from the active day into its tasks, then out of the grid.
//
// variant "full"     every day lists its tasks, with span bars across each week
//         "compact"  small days with dots; the page shows the active day's tasks below
//
// The page decides what moving and activating mean (it owns the month and the active day).
export function MonthGrid({
  grid,
  today,
  activeDate,
  variant,
  labelledBy,
  describedBy,
  tasksByDate,
  spanTasks,
  mover,
  moving,
  drag,
  moveHintId,
  onNavigate,
  onActivate,
  onOpenTask,
  onStartMove,
  onDropTask,
}) {
  const full = variant === "full";

  // Keys pressed on a day; keys on the tasks inside it are left to them.
  const handleKeyDown = (event) => {
    const date = event.target.dataset?.date;
    if (!date || event.target.getAttribute("role") !== "gridcell") return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onActivate(date);
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const next = dateForKey(date, event.key);
    if (!next) return;
    event.preventDefault();
    onNavigate(next);
  };

  const dropTarget = (date) =>
    drag.dropTargetProps(date, {
      check: (task) => validateReschedule(task, date, today),
      onDrop: (task) => onDropTask(task, date),
    });

  return (
    <div
      role="grid"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={styles.grid}
      data-variant={variant}
      data-moving={mover ? true : undefined}
      onKeyDown={handleKeyDown}
    >
      <div role="row" className={styles.weekdays}>
        {WEEKDAYS.map((name) => (
          <div role="columnheader" key={name} className={styles.weekday}>
            <span aria-hidden="true">{full ? name.slice(0, 3) : name.slice(0, 1)}</span>
            <span className="visually-hidden">{name}</span>
          </div>
        ))}
      </div>

      {grid.map((week) => {
        const { segments, laneCount } = full ? weekSpans(week.map((day) => day.date), spanTasks) : { segments: [] };
        return (
          <div role="row" key={week[0].date} className={styles.week} style={{ "--lanes": laneCount ?? 0 }}>
            {/* Decorative: each task's chip on its deadline day says the same ("from Tue 1 Dec"). */}
            {segments.map((segment) => (
              <div
                key={segment.task._id}
                aria-hidden="true"
                className={styles.bar}
                data-status={segment.task.status}
                data-priority={segment.task.priority}
                data-before={segment.continuesBefore || undefined}
                data-after={segment.continuesAfter || undefined}
                style={{ gridColumn: `${segment.startCol + 1} / ${segment.endCol + 2}`, "--lane": segment.lane }}
                onClick={() => onOpenTask(segment.task)}
              >
                {segment.task.title}
              </div>
            ))}

            {week.map((day, column) => {
              const tasks = tasksByDate.get(day.date) ?? NO_TASKS;
              const active = day.date === activeDate;
              if (!full) {
                return (
                  <CompactDay
                    key={day.date}
                    day={day}
                    column={column}
                    today={today}
                    tasks={tasks}
                    active={active}
                    mover={mover}
                    onActivate={onActivate}
                  />
                );
              }
              const over = drag.over?.key === day.date ? drag.over : null;
              return (
                <CalendarDay
                  key={day.date}
                  day={day}
                  column={column}
                  today={today}
                  tasks={tasks}
                  active={active}
                  mover={mover}
                  moving={moving}
                  dropProps={dropTarget(day.date)}
                  dropState={over ? (over.error ? "blocked" : "ok") : undefined}
                  dropError={over?.error}
                  dropErrorAt={over?.pointerLow ? "top" : "bottom"}
                  dragSourceProps={drag.dragSourceProps}
                  moveHintId={moveHintId}
                  onActivate={onActivate}
                  onOpenTask={onOpenTask}
                  onStartMove={onStartMove}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// A small day for phones: the number, a dot per task (hollow when completed, up to three) and
// an alert sign when something is overdue. Its name gives the counts in words.
function CompactDay({ day, column, today, tasks, active, mover, onActivate }) {
  const { date, inMonth } = day;
  const blocked = mover ? validateReschedule(mover, date, today) : null;
  const overdue = tasks.some((task) => deadlineStatus(task, today).tone === "overdue");

  let label = describeDay({ date, today, tasks });
  if (blocked) label += `, cannot move here: ${blocked}`;

  return (
    <div
      role="gridcell"
      data-date={date}
      tabIndex={active ? 0 : -1}
      aria-label={label}
      aria-current={date === today ? "date" : undefined}
      aria-selected={active}
      className={styles.compactDay}
      data-outside={!inMonth || undefined}
      data-past={date < today || undefined}
      data-blocked={blocked ? true : undefined}
      style={{ gridColumn: column + 1 }}
      onClick={() => onActivate(date)}
    >
      <span className={styles.dayNumber} aria-hidden="true">
        {Number(date.slice(8))}
      </span>
      <span className={styles.dots} aria-hidden="true">
        {tasks.slice(0, 3).map((task) => (
          <span key={task._id} className={styles.dot} data-done={task.status === "completed" || undefined} />
        ))}
        {tasks.length > 3 && <span className={styles.dotMore}>+</span>}
        {overdue && <Icon name="alert" size={12} className={styles.dotAlert} />}
      </span>
    </div>
  );
}
