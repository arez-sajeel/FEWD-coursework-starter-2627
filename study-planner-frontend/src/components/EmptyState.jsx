import { Icon } from "./Icon";
import styles from "./EmptyState.module.css";

// A calm placeholder card for a view with nothing to show yet.
export function EmptyState({ icon, title, children, action }) {
  return (
    <section className={styles.empty}>
      <span className={styles.iconWrap}>
        <Icon name={icon} size={24} />
      </span>
      <h2 className={styles.title}>{title}</h2>
      {children && <div className={styles.text}>{children}</div>}
      {action}
    </section>
  );
}
