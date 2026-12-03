import { useCallback, useId, useRef, useState } from "react";
import { Button } from "./Button";
import { useCalendarExport } from "../hooks/useCalendarExport";
import { useDismiss } from "../hooks/useDismiss";
import styles from "./ExportMenu.module.css";

const countLabel = (count) => (count === 1 ? "1 task" : `${count} tasks`);

// "Export" beside a task view's heading: downloads every task, or only the ones the current
// search and filters show, as an .ics file for Google Calendar, Outlook or Apple Calendar.
export function ExportMenu({ allTasks, viewTasks }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const exportTasks = useCalendarExport();

  const close = useCallback(() => setOpen(false), []);
  useDismiss({ open, onDismiss: close, rootRef, buttonRef });

  const choose = (tasks, scope) => {
    exportTasks(tasks, scope);
    close();
    buttonRef.current?.focus();
  };

  return (
    <div ref={rootRef} className={styles.root}>
      <Button
        ref={buttonRef}
        variant="secondary"
        icon="download"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        Export
      </Button>
      <div id={panelId} className={styles.panel} hidden={!open}>
        <p className={styles.intro}>Download as a calendar file (.ics)</p>
        <Button variant="ghost" block className={styles.option} onClick={() => choose(allTasks, "all")}>
          All tasks ({countLabel(allTasks.length)})
        </Button>
        <Button
          variant="ghost"
          block
          className={styles.option}
          disabled={viewTasks.length === 0}
          onClick={() => choose(viewTasks, "view")}
        >
          Tasks in this view ({countLabel(viewTasks.length)})
        </Button>
      </div>
    </div>
  );
}
