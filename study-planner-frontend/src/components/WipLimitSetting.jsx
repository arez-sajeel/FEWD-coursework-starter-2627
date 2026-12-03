import { useCallback, useId, useRef, useState } from "react";
import { Button } from "./Button";
import { NumberSetting } from "./NumberSetting";
import { useDismiss } from "../hooks/useDismiss";
import { MAX_WIP_LIMIT, MIN_WIP_LIMIT, parseWipLimit } from "../utils/board";
import styles from "./WipLimitSetting.module.css";

// The Underway column's work-in-progress limit: a small "Limit: 3" button on the column's
// figures row that opens the setting in a popover (Escape or a click outside closes it, as
// with the Export menu), so the column keeps its room for cards.
export function WipLimitSetting({ limit, onLimitChange }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  const close = useCallback(() => setOpen(false), []);
  useDismiss({ open, onDismiss: close, rootRef, buttonRef });

  return (
    <div ref={rootRef} className={styles.root}>
      <Button
        ref={buttonRef}
        variant="ghost"
        className={styles.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <span className="visually-hidden">Work-in-progress</span> Limit: {limit}
      </Button>
      <div id={panelId} className={styles.panel} hidden={!open}>
        <NumberSetting
          label="Work-in-progress limit"
          hint="A soft limit: you can go over it. Saved in this browser."
          value={limit}
          onChange={onLimitChange}
          parse={parseWipLimit}
          min={MIN_WIP_LIMIT}
          max={MAX_WIP_LIMIT}
        />
      </div>
    </div>
  );
}
