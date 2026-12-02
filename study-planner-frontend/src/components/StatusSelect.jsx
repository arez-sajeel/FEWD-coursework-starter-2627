import { useId } from "react";
import { STATUS_LABELS } from "../utils/taskDisplay";
import { STATUSES } from "../utils/taskValidation";
import styles from "./StatusSelect.module.css";

// A task's status as a coloured pill that is also the control to change it. The hidden label
// names the task ("Status of Essay"), so each select makes sense on its own.
export function StatusSelect({ task, onChange, className, ...props }) {
  const id = useId();

  return (
    <>
      <label htmlFor={id} className="visually-hidden">
        Status of {task.title}
      </label>
      <select
        id={id}
        className={`${styles.status} ${className ?? ""}`}
        data-status={task.status}
        value={task.status}
        onChange={(event) => onChange(task, event.target.value)}
        {...props}
      >
        {STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </select>
    </>
  );
}
