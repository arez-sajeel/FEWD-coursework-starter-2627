import { useId } from "react";
import styles from "./DashboardCard.module.css";

// One titled panel on the dashboard. The heading names the section for screen readers, and
// `headingRef` lets the page move focus to it (tabIndex -1 keeps it out of the Tab order).
export function DashboardCard({ title, description, headingRef, className, children }) {
  const headingId = useId();

  return (
    <section className={`${styles.card} ${className ?? ""}`} aria-labelledby={headingId}>
      <header className={styles.header}>
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className={styles.title}>
          {title}
        </h2>
        {description && <p className={styles.description}>{description}</p>}
      </header>
      {children}
    </section>
  );
}
