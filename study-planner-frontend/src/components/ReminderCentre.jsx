import { useCallback, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { Icon } from "./Icon";
import { NotificationToggle } from "./NotificationToggle";
import { useDismiss } from "../hooks/useDismiss";
import { taskLink } from "../hooks/useOpenTaskFromUrl";
import { useTasks } from "../hooks/useTasks";
import { useToday } from "../hooks/useToday";
import { formatDate } from "../utils/dates";
import { selectReminders } from "../utils/reminders";
import styles from "./ReminderCentre.module.css";

const GROUPS = [
  { key: "overdue", title: "Overdue" },
  { key: "dueToday", title: "Due today" },
  { key: "dueTomorrow", title: "Due tomorrow" },
];

const NO_REMINDERS = { overdue: [], dueToday: [], dueTomorrow: [], count: 0 };

const attentionLabel = (count) => `${count} ${count === 1 ? "task needs" : "tasks need"} attention`;

// The bell in the app shell: how many tasks are overdue, due today or due tomorrow, and a
// panel listing them, each linking to the task. It is worked out from the task list in the
// browser, so it updates with every change, whether made here, in another tab or (after the
// next sync) on another device. The browser-notification opt-in sits at the bottom.
// A disclosure like the account menu: Escape or a click outside closes it.
export function ReminderCentre({ notifications }) {
  const { tasks, status } = useTasks();
  const today = useToday();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const headingId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  const reminders = useMemo(
    () => (status === "ready" ? selectReminders(tasks, today) : NO_REMINDERS),
    [tasks, status, today]
  );
  const { count } = reminders;

  const close = useCallback(() => setOpen(false), []);
  useDismiss({ open, onDismiss: close, rootRef, buttonRef });

  return (
    <div ref={rootRef} className={styles.root}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <Icon name="bell" />
        <span className="visually-hidden">Reminders{count > 0 && `, ${attentionLabel(count)}`}</span>
        {count > 0 && (
          <span className={styles.badge} data-tone={reminders.overdue.length > 0 ? "overdue" : "soon"} aria-hidden="true">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      <section id={panelId} className={styles.panel} aria-labelledby={headingId} hidden={!open}>
        <h2 id={headingId} className={styles.heading}>
          Reminders
        </h2>

        {count === 0 ? (
          <p className={styles.empty}>Nothing is overdue or due today or tomorrow.</p>
        ) : (
          GROUPS.filter(({ key }) => reminders[key].length > 0).map(({ key, title }) => (
            <div key={key} className={styles.group}>
              <h3 className={styles.groupTitle} data-group={key}>
                {title} <span className={styles.groupCount}>({reminders[key].length})</span>
              </h3>
              <ul className={styles.list}>
                {reminders[key].map((task) => (
                  <li key={task._id}>
                    <Link to={taskLink(task._id)} className={styles.item} onClick={close}>
                      <span className={styles.title}>{task.title}</span>
                      <span className={styles.meta}>
                        {task.module} · <time dateTime={task.deadline}>{formatDate(task.deadline, { today })}</time>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}

        <NotificationToggle {...notifications} />
      </section>
    </div>
  );
}
