import { formatHours } from "../utils/hours";
import styles from "./EstimateAccuracy.module.css";

const taskCount = (count) => (count === 1 ? "1 completed task" : `${count} completed tasks`);

// The estimate-accuracy verdict, with the totals behind it as text and as two bars. The bars
// are decorative (aria-hidden): the sentence under them gives the same numbers.
export function EstimateAccuracy({ accuracy }) {
  const { enough, message, tip, estimated, actual, count } = accuracy;
  const scale = Math.max(estimated, actual) || 1;

  return (
    <div className={styles.wrap}>
      <p className={styles.message} data-enough={enough || undefined}>
        {message}
      </p>
      {tip && <p className={styles.tip}>{tip}</p>}

      {count > 0 && (
        <>
          {enough && (
            <div className={styles.bars} aria-hidden="true">
              <span className={styles.barLabel}>Estimated</span>
              <span className={styles.track}>
                <span className={styles.estimated} style={{ width: `${(estimated / scale) * 100}%` }} />
              </span>
              <span className={styles.barValue}>{formatHours(estimated)}</span>
              <span className={styles.barLabel}>Actual</span>
              <span className={styles.track}>
                <span className={styles.actual} style={{ width: `${(actual / scale) * 100}%` }} />
              </span>
              <span className={styles.barValue}>{formatHours(actual)}</span>
            </div>
          )}
          <p className={styles.figures}>
            Estimated {formatHours(estimated)}, actually took {formatHours(actual)}, across {taskCount(count)}.
          </p>
        </>
      )}
    </div>
  );
}
