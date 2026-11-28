import { useId, useState } from "react";
import { TextField } from "./TextField";
import { isRealDate } from "../utils/dates";
import { PRIORITY_LABELS, STATUS_LABELS } from "../utils/taskDisplay";
import { DEADLINE_PRESETS, normalizeCriteria, validateDateRange } from "../utils/taskFilters";
import { PRIORITIES, STATUSES } from "../utils/taskValidation";
import styles from "./TaskFilters.module.css";

const STATUS_OPTIONS = STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }));
const PRIORITY_OPTIONS = [...PRIORITIES].reverse().map((value) => ({ value, label: PRIORITY_LABELS[value] }));
const DEADLINE_OPTIONS = [
  { value: "", label: "Any time" },
  ...DEADLINE_PRESETS,
  { value: "custom", label: "Custom range" },
];

// A <fieldset> of checkboxes; any number can be ticked.
function CheckboxGroup({ legend, options, selected, onChange }) {
  const toggle = (value, checked) =>
    onChange(checked ? [...selected, value] : selected.filter((item) => item !== value));

  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="checkbox"
              checked={selected.includes(option.value)}
              onChange={(event) => toggle(option.value, event.target.checked)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// Deadline presets as radio buttons, plus a custom From/To range. The two dates are a local
// draft: they are only applied (put in the URL) while they make a valid range, and an
// illogical one is reported on the field, as in the task form.
function DeadlineFilter({ criteria, onChange }) {
  const name = useId();
  const [draft, setDraft] = useState({ from: criteria.from, to: criteria.to });
  // When the applied range changes from outside (a chip, Clear all, Back), the draft follows.
  // This is React's "adjust state when a prop changes" pattern, done during render.
  const [applied, setApplied] = useState({ from: criteria.from, to: criteria.to });
  if (applied.from !== criteria.from || applied.to !== criteria.to) {
    setApplied({ from: criteria.from, to: criteria.to });
    setDraft({ from: criteria.from, to: criteria.to });
  }

  const errors = validateDateRange(draft);

  const choosePreset = (due) => {
    if (due === "custom") {
      const range = Object.keys(validateDateRange(draft)).length === 0 ? draft : { from: "", to: "" };
      onChange({ ...criteria, due, ...range });
    } else {
      setDraft({ from: "", to: "" });
      onChange({ ...criteria, due, from: "", to: "" });
    }
  };

  const changeDate = (event) => {
    const next = { ...draft, [event.target.name]: event.target.value };
    setDraft(next);
    if (Object.keys(validateDateRange(next)).length === 0) onChange({ ...criteria, due: "custom", ...next });
  };

  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>Deadline</legend>
      <div className={styles.options}>
        {DEADLINE_OPTIONS.map((option) => (
          <label key={option.value} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={criteria.due === option.value}
              onChange={() => choosePreset(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>

      {criteria.due === "custom" && (
        <div className={styles.range}>
          <TextField
            label="From"
            type="date"
            name="from"
            value={draft.from}
            max={isRealDate(draft.to) ? draft.to : undefined}
            onChange={changeDate}
            error={errors.from}
          />
          <TextField
            label="To"
            type="date"
            name="to"
            value={draft.to}
            min={isRealDate(draft.from) ? draft.from : undefined}
            onChange={changeDate}
            error={errors.to}
          />
        </div>
      )}
    </fieldset>
  );
}

// The filter panel: module, status, priority and deadline. Every change is applied at once.
export function TaskFilters({ criteria, modules, onChange }) {
  const moduleOptions = modules.map((name) => ({ value: name, label: name }));

  return (
    <div className={styles.filters}>
      <CheckboxGroup
        legend="Status"
        options={STATUS_OPTIONS}
        selected={criteria.statuses}
        onChange={(statuses) => onChange(normalizeCriteria({ ...criteria, statuses }))}
      />
      <CheckboxGroup
        legend="Priority"
        options={PRIORITY_OPTIONS}
        selected={criteria.priorities}
        onChange={(priorities) => onChange({ ...criteria, priorities })}
      />
      <DeadlineFilter criteria={criteria} onChange={onChange} />
      {moduleOptions.length > 0 && (
        <CheckboxGroup
          legend="Module"
          options={moduleOptions}
          selected={criteria.modules}
          onChange={(selected) => onChange({ ...criteria, modules: selected })}
        />
      )}
    </div>
  );
}
