import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import styles from "./ToastRegion.module.css";

const SUCCESS_TIMEOUT_MS = 5000;

// Success messages disappear after a few seconds (the timer pauses while the pointer or
// focus is on the toast). Errors stay until dismissed, so nobody misses them
// (WCAG 2.2.1 Timing Adjustable).
function Toast({ toast, onDismiss }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (toast.type !== "success" || paused) return undefined;
    const timer = setTimeout(() => onDismiss(toast.id), SUCCESS_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [toast, paused, onDismiss]);

  return (
    <div
      className={`${styles.toast} ${styles[toast.type]}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Icon name={toast.type === "error" ? "alert" : "check"} className={styles.icon} />
      <p className={styles.message}>{toast.message}</p>
      <button type="button" className={styles.close} onClick={() => onDismiss(toast.id)}>
        <Icon name="close" size={18} />
        <span className="visually-hidden">Dismiss notification</span>
      </button>
    </div>
  );
}

// The two live regions are always in the page, even when empty: screen readers only
// announce content added to a live region that already exists. Errors use role="alert"
// (announced immediately); successes use role="status" (announced when the user is idle).
export function ToastRegion({ toasts, onDismiss }) {
  const errors = toasts.filter((toast) => toast.type === "error");
  const successes = toasts.filter((toast) => toast.type !== "error");

  return (
    <section className={styles.region} aria-label="Notifications">
      <div role="alert" className={styles.stack}>
        {errors.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </div>
      <div role="status" className={styles.stack}>
        {successes.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </div>
    </section>
  );
}
