import { useEffect } from "react";
import styles from "./PageHeading.module.css";

const APP_NAME = "Study Planner";

// The page's <h1>, plus the browser tab title. tabIndex={-1} lets the layout move focus
// here after navigation without adding the heading to the Tab order.
// `children` are optional actions shown beside the heading (e.g. an "Add task" button).
export function PageHeading({ title, description, children }) {
  useEffect(() => {
    document.title = `${title} · ${APP_NAME}`;
  }, [title]);

  return (
    <header className={styles.header}>
      <div className={styles.text}>
        <h1 tabIndex={-1} className={styles.title}>
          {title}
        </h1>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </header>
  );
}
