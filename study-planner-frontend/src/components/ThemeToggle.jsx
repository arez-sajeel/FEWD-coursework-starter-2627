import { useId } from "react";
import { useTheme } from "../hooks/useTheme";
import { Icon } from "./Icon";
import styles from "./ThemeToggle.module.css";

const OPTIONS = [
  { value: "system", label: "System", icon: "monitor" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
];

// A segmented control built from real radio buttons, so it is one Tab stop and the arrow
// keys move between options, with no custom keyboard code. `compact` shows icons only
// (the labels stay available to screen readers).
export function ThemeToggle({ compact = false }) {
  const [theme, setTheme] = useTheme();
  const name = useId();

  return (
    <fieldset className={`${styles.toggle} ${compact ? styles.compact : ""}`}>
      <legend className={styles.legend}>Theme</legend>
      <div className={styles.options}>
        {OPTIONS.map((option) => (
          <label key={option.value} className={styles.option} title={compact ? option.label : undefined}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={theme === option.value}
              onChange={() => setTheme(option.value)}
              className={styles.input}
            />
            <Icon name={option.icon} size={16} />
            <span className={styles.label}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
