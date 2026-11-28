import { Link } from "react-router";
import styles from "./Brand.module.css";

// The app logo and name, linking home ("/" sends the user to the dashboard or to login).
export function Brand({ className }) {
  return (
    <Link to="/" className={`${styles.brand} ${className ?? ""}`}>
      <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
        <rect width="32" height="32" rx="9" />
        <path d="M9 11.5h14M9 16h14M9 20.5h9" />
      </svg>
      <span>Study Planner</span>
    </Link>
  );
}
