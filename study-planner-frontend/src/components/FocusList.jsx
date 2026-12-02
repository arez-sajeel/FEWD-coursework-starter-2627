import { useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { StatusSelect } from "./StatusSelect";
import { FOCUS_POINTS } from "../utils/focusScore";
import { formatHours } from "../utils/hours";
import { LIMITS } from "../utils/taskValidation";
import styles from "./FocusList.module.css";

const LOG_OPTIONS = [
  { hours: 0.5, label: "+30 min", spoken: "30 minutes" },
  { hours: 1, label: "+1 h", spoken: "1 hour" },
];

const loggedText = (task) => {
  const actual = task.actualHours ?? 0;
  const estimated = task.estimatedHours ?? 0;
  return estimated > 0 ? `${formatHours(actual)} of ${formatHours(estimated)} logged` : `${formatHours(actual)} logged`;
};

const points = (value) => `${value > 0 ? "+" : ""}${value}`;

const { priority } = FOCUS_POINTS;
// The scoring rules in words, built from the same constants the score uses.
const RULES = [
  `Overdue: ${FOCUS_POINTS.overdue} points, plus ${FOCUS_POINTS.perDayOverdue} for each day late (up to ${FOCUS_POINTS.maxDaysOverdue} days), so overdue work always comes first.`,
  `Deadline: ${FOCUS_POINTS.perDayOfUrgency} points for each day it is inside the next ${FOCUS_POINTS.urgencyWindowDays} days (due today scores ${FOCUS_POINTS.perDayOfUrgency * FOCUS_POINTS.urgencyWindowDays}).`,
  `Priority: high ${priority.high}, medium ${priority.medium}, low ${priority.low}.`,
  `Hours left: ${FOCUS_POINTS.perHourLeft} point per hour still to do, up to ${FOCUS_POINTS.maxHoursCounted}.`,
  `Already started: ${FOCUS_POINTS.started} points, because finishing what you have started avoids switching between tasks.`,
];

// The "Work on next" suggestions with quick actions: change status, or log time.
//
// Changing a task's status or hours can change its score, so the list may reorder, and
// React moving a focused element can drop focus. The control the user last used is
// remembered and focused again after the change; if its task has left the list (completed,
// or overtaken), focus goes to the section heading instead.
export function FocusList({ items, onStatusChange, onLogTime, headingRef }) {
  const listRef = useRef(null);
  const lastControl = useRef(null);
  const [logging, setLogging] = useState(() => new Set());

  useEffect(() => {
    const last = lastControl.current;
    if (!last) return;
    const focusLost = !document.activeElement || document.activeElement === document.body;
    if (!focusLost) return;
    const controls = listRef.current ? [...listRef.current.querySelectorAll("[data-control]")] : [];
    const control = controls.find((el) => el.dataset.task === last.id && el.dataset.control === last.control);
    if (control) control.focus();
    else headingRef?.current?.focus();
  }, [items, headingRef]);

  const changeStatus = (task, status) => {
    lastControl.current = { id: task._id, control: "status" };
    onStatusChange(task, status);
  };

  // While a task's time is being saved its log buttons do nothing, so two quick clicks
  // cannot send totals that arrive out of order. aria-disabled (not disabled) keeps focus
  // on the button.
  const logTime = (task, option) => {
    if (logging.has(task._id)) return;
    lastControl.current = { id: task._id, control: `log-${option.hours}` };
    setLogging((current) => new Set(current).add(task._id));
    onLogTime(task, option.hours).finally(() =>
      setLogging((current) => {
        const next = new Set(current);
        next.delete(task._id);
        return next;
      })
    );
  };

  return (
    <>
      <ol ref={listRef} className={styles.list}>
        {items.map(({ task, reason }) => {
          const busy = logging.has(task._id);
          return (
            <li key={task._id} className={styles.item}>
              <div className={styles.text}>
                <h3 className={styles.title}>{task.title}</h3>
                <p className={styles.module}>{task.module}</p>
                <p className={styles.reason}>
                  <span className="visually-hidden">Why: </span>
                  {reason}
                </p>
                <p className={styles.logged}>{loggedText(task)}</p>
              </div>
              <div className={styles.controls}>
                <StatusSelect
                  task={task}
                  onChange={changeStatus}
                  className={styles.status}
                  data-task={task._id}
                  data-control="status"
                />
                {LOG_OPTIONS.map((option) => {
                  const atLimit = (task.actualHours ?? 0) + option.hours > LIMITS.hours;
                  const unavailable = busy || atLimit;
                  return (
                    <Button
                      key={option.hours}
                      variant="secondary"
                      className={styles.log}
                      aria-disabled={unavailable || undefined}
                      data-task={task._id}
                      data-control={`log-${option.hours}`}
                      onClick={() => !unavailable && logTime(task, option)}
                    >
                      <span aria-hidden="true">{option.label}</span>
                      <span className="visually-hidden">
                        Log {option.spoken} on {task.title}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ol>

      <details className={styles.details}>
        <summary>How is this ordered?</summary>
        <div className={styles.detailsBody}>
          <p>Each unfinished task gets points, and the highest total comes first:</p>
          <ul className={styles.rules}>
            {RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
          {items.map(({ task, score, factors }) => (
            <table key={task._id} className={styles.breakdown}>
              <caption>
                {task.title}: {score} points
              </caption>
              <thead>
                <tr>
                  <th scope="col">Factor</th>
                  <th scope="col">Points</th>
                </tr>
              </thead>
              <tbody>
                {factors.map((factor) => (
                  <tr key={factor.key}>
                    <th scope="row">{factor.label}</th>
                    <td>{points(factor.points)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td>{score}</td>
                </tr>
              </tfoot>
            </table>
          ))}
        </div>
      </details>
    </>
  );
}
