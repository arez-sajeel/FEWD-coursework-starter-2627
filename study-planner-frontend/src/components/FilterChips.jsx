import { useEffect, useRef } from "react";
import { Icon } from "./Icon";
import styles from "./FilterChips.module.css";

// The active search and filters as removable chips, plus "Clear all". Removing a chip
// removes the button that had focus, so focus moves to the chip that took its place (or the
// one before it), or to `fallbackFocusRef` (the search box) when none are left.
// Keep this mounted even with no chips, so that last focus move still happens.
export function FilterChips({ chips, onRemove, onClearAll, fallbackFocusRef }) {
  const listRef = useRef(null);
  // The index of the chip just removed, until the new list has rendered.
  const pendingFocus = useRef(null);

  useEffect(() => {
    if (pendingFocus.current === null) return;
    const index = pendingFocus.current;
    pendingFocus.current = null;
    const buttons = listRef.current?.querySelectorAll("button") ?? [];
    const target = buttons[Math.min(index, buttons.length - 1)] ?? fallbackFocusRef.current;
    target?.focus();
  }, [chips, fallbackFocusRef]);

  if (chips.length === 0) return null;

  return (
    <div className={styles.chips}>
      <ul aria-label="Active filters" ref={listRef} className={styles.list}>
        {chips.map((chip, index) => (
          <li key={chip.id}>
            <button
              type="button"
              className={styles.chip}
              onClick={() => {
                pendingFocus.current = index;
                onRemove(chip);
              }}
            >
              <span className="visually-hidden">Remove filter:</span>{" "}
              <span className={styles.label}>{chip.label}</span>
              <Icon name="close" size={14} />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={styles.clear}
        onClick={() => {
          pendingFocus.current = 0;
          onClearAll();
        }}
      >
        Clear all
      </button>
    </div>
  );
}
