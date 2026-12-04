import { useDelayedFlag } from "../hooks/useDelayedFlag";
import styles from "./SlowRequestNotice.module.css";

export const SLOW_REQUEST_DELAY_MS = 5000;

export const SLOW_REQUEST_MESSAGE =
  "Still working… The server may be starting up after a quiet period, which can take up to a minute.";

// Explains a long wait while `active` (a request is in progress). The hosted API sleeps when
// it has had no traffic for a while and takes about a minute to wake, which otherwise looks
// like a frozen page. The status region is always rendered and only filled in when the wait
// is long, so screen readers announce the text when it appears.
export function SlowRequestNotice({ active }) {
  const slow = useDelayedFlag(active, SLOW_REQUEST_DELAY_MS);

  return (
    <p role="status" className={styles.notice}>
      {slow ? SLOW_REQUEST_MESSAGE : null}
    </p>
  );
}
