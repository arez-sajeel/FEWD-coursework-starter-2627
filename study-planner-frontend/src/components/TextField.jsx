import { useId } from "react";
import { Icon } from "./Icon";
import styles from "./TextField.module.css";

const CONTROL_CLASSES = { input: "", textarea: styles.textarea, select: styles.select };

// A labelled form control: an <input> by default, or a <textarea> / <select> with `as`
// (a select's <option>s are passed as children). The hint and error are linked with
// aria-describedby, so a screen reader reads them with the field; aria-invalid marks the
// field while it has an error.
export function TextField({ label, hint, error, ref, className, as = "input", children, ...controlProps }) {
  const Control = as;
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  const controlClass = [styles.input, CONTROL_CLASSES[as], error ? styles.invalid : ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={`${styles.field} ${className ?? ""}`}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
      <Control
        id={id}
        ref={ref}
        className={controlClass}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...controlProps}
      >
        {children}
      </Control>
      {error && (
        <p id={errorId} className={styles.error}>
          <Icon name="alert" size={16} className={styles.errorIcon} />
          {error}
        </p>
      )}
    </div>
  );
}
