import { useId, useState } from "react";
import styles from "./NumberSetting.module.css";

// A labelled number input for a stored preference (daily capacity, work-in-progress limit).
// Every valid entry is applied as it is typed; `parse` decides what is valid (null if not).
// An invalid entry is left as typed until the field loses focus, then the value actually in
// use comes back, so the field never shows a number that is not being used.
export function NumberSetting({ label, hint, value, onChange, parse, min, max, step = 1, className }) {
  const inputId = useId();
  const hintId = useId();
  const [text, setText] = useState(String(value));

  const change = (event) => {
    setText(event.target.value);
    onChange(event.target.value);
  };

  const resetIfInvalid = () => {
    if (parse(text) === null) setText(String(value));
  };

  return (
    <div className={`${styles.setting} ${className ?? ""}`}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <input
        id={inputId}
        type="number"
        inputMode={Number.isInteger(step) ? "numeric" : "decimal"}
        min={min}
        max={max}
        step={step}
        value={text}
        onChange={change}
        onBlur={resetIfInvalid}
        aria-describedby={hint ? hintId : undefined}
        className={styles.input}
      />
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
