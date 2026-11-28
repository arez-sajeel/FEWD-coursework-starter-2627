import { badRequest, validationError } from "../errors.js";
import { requireJsonObject } from "./body.js";
import { isRealDate, todayString } from "./dates.js";

export const STATUSES = ["not-started", "underway", "completed"];
export const PRIORITIES = ["low", "medium", "high"];

const MAX_LENGTH = { title: 100, module: 100, description: 1000, notes: 2000 };
const MAX_HOURS = 1000;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;

const DEFAULTS = {
  module: "General",
  description: "",
  notes: "",
  priority: "medium",
  status: "not-started",
  estimatedHours: 0,
  actualHours: 0,
  tags: [],
  startDate: null,
};

// Each checker returns [cleanValue] on success or an error message string.
const checkText = (field, { required = false } = {}) => (value) => {
  if (typeof value !== "string") return `${field} must be a string`;
  const trimmed = value.trim();
  if (required && trimmed === "") return `${field} is required`;
  if (trimmed.length > MAX_LENGTH[field]) {
    return `${field} must be at most ${MAX_LENGTH[field]} characters`;
  }
  return [trimmed];
};

const checkEnum = (field, allowed) => (value) =>
  allowed.includes(value) ? [value] : `${field} must be one of: ${allowed.join(", ")}`;

const checkHours = (field) => (value) => {
  if (typeof value !== "number" || !Number.isFinite(value)) return `${field} must be a number`;
  if (value < 0 || value > MAX_HOURS) return `${field} must be between 0 and ${MAX_HOURS}`;
  return [value];
};

const checkTags = (value) => {
  if (!Array.isArray(value)) return "tags must be an array of strings";
  if (value.length > MAX_TAGS) return `tags can have at most ${MAX_TAGS} items`;
  const tags = [];
  for (const tag of value) {
    if (typeof tag !== "string") return "tags must be an array of strings";
    const trimmed = tag.trim();
    if (trimmed === "" || trimmed.length > MAX_TAG_LENGTH) {
      return `each tag must be 1 to ${MAX_TAG_LENGTH} characters`;
    }
    tags.push(trimmed);
  }
  return [tags];
};

const checkDate = (field, { nullable = false } = {}) => (value) => {
  if (nullable && value === null) return [null];
  if (!isRealDate(value)) return `${field} must be a real date in YYYY-MM-DD format`;
  return [value];
};

// The allowlist: only these fields can ever be written to a task.
const FIELD_CHECKS = {
  title: checkText("title", { required: true }),
  module: checkText("module"),
  description: checkText("description"),
  notes: checkText("notes"),
  priority: checkEnum("priority", PRIORITIES),
  status: checkEnum("status", STATUSES),
  estimatedHours: checkHours("estimatedHours"),
  actualHours: checkHours("actualHours"),
  tags: checkTags,
  deadline: checkDate("deadline"),
  startDate: checkDate("startDate", { nullable: true }),
};

// Validates a create (no `existing`) or an update (`existing` = the stored task).
// Returns only the allowlisted, cleaned fields; unknown fields are dropped.
// On update, only the fields that were sent are returned, but the cross-field date
// rules are checked against the merged result of stored and incoming values.
export const validateTask = (body, { existing = null, today = todayString() } = {}) => {
  requireJsonObject(body);
  const errors = {};
  const value = {};

  for (const [field, check] of Object.entries(FIELD_CHECKS)) {
    // Presence check, not truthiness: "" and 0 are validated, not skipped.
    if (body[field] === undefined) continue;
    const result = check(body[field]);
    if (typeof result === "string") errors[field] = result;
    else value[field] = result[0];
  }

  if (!existing) {
    if (body.title === undefined) errors.title = "title is required";
    if (body.deadline === undefined) errors.deadline = "deadline is required";
  }

  // A deadline may not be set in the past. On update this only applies when the
  // deadline changes, so an overdue task can still have its other fields edited.
  const deadlineChanged = value.deadline !== undefined && value.deadline !== existing?.deadline;
  if (!errors.deadline && deadlineChanged && value.deadline < today) {
    errors.deadline = "deadline cannot be in the past";
  }

  const finalDeadline = value.deadline ?? existing?.deadline;
  const finalStart = value.startDate !== undefined ? value.startDate : existing?.startDate;
  if (!errors.deadline && !errors.startDate && finalStart && finalDeadline && finalStart > finalDeadline) {
    errors.startDate = "startDate cannot be after the deadline";
  }

  if (Object.keys(errors).length > 0) throw validationError(errors);

  // An update with no recognised fields (e.g. {} or only unknown keys) is a client error.
  // express.json() also turns an empty JSON-typed body into {}, so this covers that case.
  if (existing && Object.keys(value).length === 0) {
    throw badRequest(`Request must include at least one of: ${Object.keys(FIELD_CHECKS).join(", ")}`);
  }

  return existing ? value : { ...DEFAULTS, ...value };
};

export const validateStatus = (body) => {
  requireJsonObject(body);
  const result = FIELD_CHECKS.status(body.status);
  if (typeof result === "string") throw validationError({ status: result });
  return result[0];
};

// Query-string filters for GET /api/tasks. Only plain strings are accepted, so
// ?status[$ne]=x or repeated parameters (which arrive as objects/arrays) are rejected.
const FILTER_CHECKS = {
  module: checkText("module"),
  status: FIELD_CHECKS.status,
  priority: FIELD_CHECKS.priority,
};

export const validateFilters = (query) => {
  const errors = {};
  const filters = {};

  for (const [field, check] of Object.entries(FILTER_CHECKS)) {
    const raw = query[field];
    if (raw === undefined || raw === "") continue;
    const result = typeof raw === "string" ? check(raw) : `${field} must be a single value`;
    if (typeof result === "string") errors[field] = result;
    else filters[field] = result[0];
  }

  if (Object.keys(errors).length > 0) throw validationError(errors);
  return filters;
};
