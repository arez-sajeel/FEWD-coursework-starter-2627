import { Button } from "./Button";
import styles from "./CalendarHeader.module.css";

// The month's title and the buttons to change month. The title is a polite live region, so a
// screen reader hears the new month after Previous, Next or Today (or arrowing past the edge).
export function CalendarHeader({ title, titleId, onPrevious, onNext, onToday }) {
  return (
    <div className={styles.header}>
      <h2 id={titleId} className={styles.title} aria-live="polite">
        {title}
      </h2>
      <div className={styles.buttons}>
        <Button variant="secondary" icon="chevronLeft" onClick={onPrevious}>
          <span className="visually-hidden">Previous month</span>
        </Button>
        <Button variant="secondary" onClick={onToday}>
          Today
        </Button>
        <Button variant="secondary" icon="chevronRight" onClick={onNext}>
          <span className="visually-hidden">Next month</span>
        </Button>
      </div>
    </div>
  );
}
