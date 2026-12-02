import { useId, useState } from "react";
import { Icon } from "./Icon";
import { LOCALE, dateParts, formatDate } from "../utils/dates";
import { formatHours } from "../utils/hours";
import { CAPACITY_STEP, MAX_CAPACITY, MIN_CAPACITY, parseCapacity } from "../utils/workload";
import styles from "./WorkloadChart.module.css";

const weekdayInitial = new Intl.DateTimeFormat(LOCALE, { weekday: "narrow", timeZone: "UTC" });
const dayLabel = (date) => {
  const [year, month, day] = dateParts(date);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return { initial: weekdayInitial.format(utc), day };
};

const taskList = (items) =>
  items.length === 0 ? "None" : items.map((item) => `${item.title} (${formatHours(item.hours)})`).join(", ");

// The 14-day workload as a column chart in plain HTML and CSS: one column per day, its
// height a percentage of the tallest day (or the capacity, if higher). The bars are hidden
// from screen readers; the caption sums the chart up in words and the table under "Show as
// a table" has every value. An overloaded day is marked four ways (colour, hatching, a
// warning icon and its hours written above it), so colour is never the only signal. The
// number above a bar has no unit so it fits a narrow phone column; the capacity line's
// label gives the unit.
export function WorkloadChart({ forecast, description, today, capacity, onCapacityChange }) {
  const inputId = useId();
  const hintId = useId();
  const [capacityText, setCapacityText] = useState(String(capacity));

  // Headroom above the tallest bar for its label.
  const scaleMax = Math.max(capacity, ...forecast.days.map((day) => day.hours)) * 1.15;
  const percent = (hours) => `${(hours / scaleMax) * 100}%`;

  const changeCapacity = (event) => {
    setCapacityText(event.target.value);
    onCapacityChange(event.target.value);
  };

  // An invalid entry is left as it was typed until the field loses focus, then shows the
  // value actually in use again.
  const resetIfInvalid = () => {
    if (parseCapacity(capacityText) === null) setCapacityText(String(capacity));
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.capacity}>
        <label htmlFor={inputId} className={styles.capacityLabel}>
          Daily capacity (hours)
        </label>
        <input
          id={inputId}
          type="number"
          inputMode="decimal"
          min={MIN_CAPACITY}
          max={MAX_CAPACITY}
          step={CAPACITY_STEP}
          value={capacityText}
          onChange={changeCapacity}
          onBlur={resetIfInvalid}
          aria-describedby={hintId}
          className={styles.capacityInput}
        />
        <p id={hintId} className={styles.hint}>
          How much you plan to study a day, {MIN_CAPACITY} to {MAX_CAPACITY}. Saved in this browser.
        </p>
      </div>

      <figure className={styles.figure}>
        <figcaption className={styles.caption}>
          {description.summary}
        </figcaption>

        <div className={styles.chart} aria-hidden="true">
          <div className={styles.plot}>
            <div className={styles.capacityLine} style={{ bottom: percent(capacity) }}>
              <span className={styles.capacityTag}>{formatHours(capacity)} a day</span>
            </div>
            {forecast.days.map((day, index) => (
              <div
                key={day.date}
                className={styles.column}
                data-edge={index < 3 ? "start" : index >= forecast.days.length - 3 ? "end" : undefined}
                data-overloaded={day.overloaded || undefined}
                data-today={day.date === today || undefined}
              >
                {day.overloaded && (
                  <span className={styles.value}>
                    <Icon name="alert" size={12} />
                    {Number(day.hours.toFixed(1))}
                  </span>
                )}
                {day.hours > 0 && <span className={styles.bar} style={{ height: percent(day.hours) }} />}
                <span className={styles.tooltip}>
                  {formatDate(day.date, { today })}: {formatHours(day.hours)}
                  {day.overloaded && ", over capacity"}
                </span>
              </div>
            ))}
          </div>
          <div className={styles.axis}>
            {forecast.days.map((day) => {
              const { initial, day: dayNumber } = dayLabel(day.date);
              return (
                <span key={day.date} className={styles.tick} data-today={day.date === today || undefined}>
                  <span>{initial}</span>
                  <span>{dayNumber}</span>
                </span>
              );
            })}
          </div>
        </div>
      </figure>

      {description.notes.length > 0 && (
        <ul className={styles.notes}>
          {description.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}

      <details className={styles.details}>
        <summary>Show as a table</summary>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption className="visually-hidden">Planned work for each of the next {forecast.days.length} days</caption>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Planned work</th>
                <th scope="col">Over capacity</th>
                <th scope="col">Tasks</th>
              </tr>
            </thead>
            <tbody>
              {forecast.days.map((day) => (
                <tr key={day.date} data-overloaded={day.overloaded || undefined}>
                  <th scope="row">
                    {day.date === today ? "Today, " : ""}
                    {formatDate(day.date, { today })}
                  </th>
                  <td>{formatHours(day.hours)}</td>
                  <td>{day.overloaded ? "Yes" : "No"}</td>
                  <td>{taskList(day.items)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
