import { useEffect, useId, useRef, useState } from "react";
import { Button } from "./Button";
import { ThemeToggle } from "./ThemeToggle";
import styles from "./AccountMenu.module.css";

// The signed-in user, the theme choice and Log out.
// On small screens the panel is a disclosure opened from the top bar (button with
// aria-expanded; Escape or a click outside closes it). On wide screens the CSS hides the
// button and always shows the panel at the bottom of the sidebar. One component and one
// ThemeToggle serve both layouts.
export function AccountMenu({ username, onLogout }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const initial = username ? username.charAt(0).toUpperCase() : "?";

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={styles.account}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <span className={styles.avatar} aria-hidden="true">
          {initial}
        </span>
        <span className="visually-hidden">Account: </span>
        <span className={styles.triggerName}>{username}</span>
      </button>

      <div id={panelId} className={styles.panel} data-open={open}>
        <div className={styles.user}>
          <span className={styles.avatar} aria-hidden="true">
            {initial}
          </span>
          <div className={styles.userText}>
            <span className={styles.signedIn}>Signed in as</span>
            <span className={styles.username}>{username}</span>
          </div>
        </div>
        <ThemeToggle />
        <Button variant="secondary" icon="logout" block onClick={onLogout}>
          Log out
        </Button>
      </div>
    </div>
  );
}
