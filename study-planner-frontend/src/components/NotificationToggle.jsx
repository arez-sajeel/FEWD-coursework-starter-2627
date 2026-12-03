import { useId, useState } from "react";
import styles from "./NotificationToggle.module.css";

const HINTS = {
  unsupported: "This browser cannot show notifications from this page. Reminders still appear here.",
  denied: "Notifications are blocked for this site. To use them, allow notifications in your browser's site settings.",
  default: "Your browser will ask for permission. Notifications only appear while the app is open in a tab.",
  on: "Each task is notified once a day while the app is open in a tab. They stop when every tab is closed.",
  off: "Notifications only appear while the app is open in a tab.",
};

// The opt-in for browser notifications. The permission prompt only ever comes from ticking
// this box, never on page load. `support` and `setWanted` come from useDeadlineNotifications.
export function NotificationToggle({ support, enabled, setWanted }) {
  const hintId = useId();
  const [asking, setAsking] = useState(false);

  let hint;
  if (support === "unsupported" || support === "denied" || support === "default") hint = HINTS[support];
  else hint = enabled ? HINTS.on : HINTS.off;

  const handleChange = async (event) => {
    const on = event.target.checked;
    setAsking(true);
    try {
      await setWanted(on);
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className={styles.toggle}>
      <label className={styles.label}>
        <input
          type="checkbox"
          checked={enabled}
          disabled={support === "unsupported" || asking}
          aria-describedby={hintId}
          onChange={handleChange}
        />
        Browser notifications for tasks due today or tomorrow
      </label>
      <p id={hintId} className={styles.hint} data-tone={support === "denied" ? "warning" : undefined}>
        {hint}
      </p>
    </div>
  );
}
