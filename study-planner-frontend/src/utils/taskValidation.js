// Client-side rules for the task form. They mirror server/validation/taskValidation.js
// (same limits, same date rules) so most mistakes are caught before a request is sent, with
// friendlier messages. The server still validates everything; taskValidation.contract.test.js
// runs the same cases through both and fails if the two ever disagree.
import { isRealDate, todayString } from "./dates";

export const STATUSES = ["not-started", "underway", "completed"];
export const PRIORITIES = ["low", "medium", "high"];

export const LIMITS = {
  title: 100,
  module: 100,
  description: 1000,
  notes: 2000,
  hours: 1000,
  tags: 10,
  tagLength: 30,
};

export const DEFAULT_MODULE = "General";

export const FIELD_LABELS = {
  title: "Title",
  module: "Module",
  description: "Description",
  deadline: "Deadline",
  startDate: "Start date",
  priority: "Priority",
  status: "Status",
  estimatedHours: "Estimated hours",
  actualHours: "Actual hours",
  tags: "Tags",
  notes: "Notes",
};

const TEXT_FIELDS = ["title", "module", "description", "notes"];

// Blank means 0 (the server's default). Otherwise the same conversion JSON would carry:
// Number(), so "abc" or "1,5" become NaN and are rejected below.
export const parseHours = (text = "") => (text.trim() === "" ? 0 : Number(text.trim()));

// "react, hooks," -> ["react", "hooks"]. Empty entries (from a stray comma) are dropped
// rather than reported, since they are almost always a typo.
export const parseTags = (text = "") =>
  text
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

// The form works with strings only (that is what inputs give back). Status and actual hours
// are only part of the edit form.
export const taskToFormValues = (task = null) => {
  const values = {
    title: task?.title ?? "",
    module: task?.module ?? "",
    description: task?.description ?? "",
    deadline: task?.deadline ?? "",
    startDate: task?.startDate ?? "",
    priority: task?.priority ?? "medium",
    estimatedHours: task ? String(task.estimatedHours ?? 0) : "",
    tags: (task?.tags ?? []).join(", "),
    notes: task?.notes ?? "",
  };
  if (task) {
    values.status = task.status ?? "not-started";
    values.actualHours = String(task.actualHours ?? 0);
  }
  return values;
};

const hoursError = (text) => {
  const hours = parseHours(text);
  if (!Number.isFinite(hours) || hours < 0 || hours > LIMITS.hours) {
    return `Enter a number of hours from 0 to ${LIMITS.hours}`;
  }
  return null;
};

// Returns { field: message }, empty when the form is valid.
// `existing` is the stored task when editing: a deadline only has to be today or later when
// it is new or has been changed, so an overdue task can still have its other fields edited.
export const validateTaskForm = (values, { existing = null, today = todayString() } = {}) => {
  const errors = {};

  for (const field of TEXT_FIELDS) {
    const text = (values[field] ?? "").trim();
    if (text.length > LIMITS[field]) {
      errors[field] = `${FIELD_LABELS[field]} must be at most ${LIMITS[field]} characters`;
    }
  }
  if (!errors.title && (values.title ?? "").trim() === "") errors.title = "Enter a title";

  const deadline = values.deadline ?? "";
  const deadlineChanged = !existing || deadline !== existing.deadline;
  if (deadline === "") errors.deadline = "Choose a deadline";
  else if (!isRealDate(deadline)) errors.deadline = "Enter a real date";
  else if (deadlineChanged && deadline < today) errors.deadline = "Deadline cannot be in the past";

  // As on the server, start vs deadline is only compared once both dates are valid.
  const startDate = values.startDate ?? "";
  if (startDate !== "" && !isRealDate(startDate)) {
    errors.startDate = "Enter a real date";
  } else if (startDate !== "" && !errors.deadline && startDate > deadline) {
    errors.startDate = "Start date cannot be after the deadline";
  }

  if (!PRIORITIES.includes(values.priority)) errors.priority = "Choose a priority";
  if (values.status !== undefined && !STATUSES.includes(values.status)) {
    errors.status = "Choose a status";
  }

  for (const field of ["estimatedHours", "actualHours"]) {
    if (values[field] === undefined) continue;
    const message = hoursError(values[field]);
    if (message) errors[field] = message;
  }

  const tags = parseTags(values.tags);
  if (tags.length > LIMITS.tags) {
    errors.tags = `Use at most ${LIMITS.tags} tags`;
  } else if (tags.some((tag) => tag.length > LIMITS.tagLength)) {
    errors.tags = `Each tag must be at most ${LIMITS.tagLength} characters`;
  }

  return errors;
};

// Turns valid form values into the request body. A blank module becomes the server's default
// and a blank start date becomes null (which also clears a stored one when editing).
export const toTaskPayload = (values) => {
  const payload = {
    title: values.title.trim(),
    module: values.module.trim() || DEFAULT_MODULE,
    description: values.description.trim(),
    deadline: values.deadline,
    startDate: values.startDate || null,
    priority: values.priority,
    estimatedHours: parseHours(values.estimatedHours),
    tags: parseTags(values.tags),
    notes: values.notes.trim(),
  };
  if (values.status !== undefined) payload.status = values.status;
  if (values.actualHours !== undefined) payload.actualHours = parseHours(values.actualHours);
  return payload;
};

// The fields of `after` whose values differ from `before` (arrays such as tags compared by
// value). The edit form sends only these, so saving never overwrites a field the user did not
// touch with the value it had when the form was opened.
export const changedFields = (before, after) =>
  Object.fromEntries(
    Object.entries(after).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(before[field]))
  );

// The server's messages start with the field's code name ("startDate cannot be after the
// deadline"); this swaps in the label the user sees ("Start date cannot be ...").
export const serverFieldMessage = (field, message) => {
  const label = FIELD_LABELS[field];
  if (label && message.startsWith(`${field} `)) return `${label}${message.slice(field.length)}`;
  return message.charAt(0).toUpperCase() + message.slice(1);
};
