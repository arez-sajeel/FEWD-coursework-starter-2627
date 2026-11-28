import { useEffect, useRef } from "react";
import { Icon } from "./Icon";
import styles from "./Alert.module.css";

const ICONS = { error: "alert", info: "info", success: "check" };

// An inline message box. role="alert" makes screen readers announce it as soon as it
// appears. With `focusOnShow`, it also takes focus whenever the message changes, which is
// used for form errors: the submit button was disabled while sending, so focus would
// otherwise be lost.
export function Alert({ tone = "error", focusOnShow = false, children }) {
  const ref = useRef(null);

  useEffect(() => {
    if (focusOnShow) ref.current?.focus();
  }, [focusOnShow, children]);

  return (
    <div ref={ref} role="alert" tabIndex={focusOnShow ? -1 : undefined} className={`${styles.alert} ${styles[tone]}`}>
      <Icon name={ICONS[tone]} size={18} className={styles.icon} />
      <div className={styles.message}>{children}</div>
    </div>
  );
}
