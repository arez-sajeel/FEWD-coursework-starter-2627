// Reading and writing the task criteria (see taskFilters.js) as a URL query string, so a
// filtered view survives a reload, can be bookmarked and works with the back button.
//
//   ?q=lab&module=Maths&status=underway&status=completed&priority=high
//    &due=custom&from=2026-12-01&to=2026-12-15&sort=priority&completed=hide
//
// The URL can be edited by hand, so parsing never throws and never trusts it: anything
// unknown, malformed or contradictory is ignored and the default is used instead.
import { isRealDate } from "./dates";
import { DEFAULT_CRITERIA, DUE_VALUES, SORT_KEYS, normalizeCriteria } from "./taskFilters";
import { LIMITS, PRIORITIES, STATUSES } from "./taskValidation";

export const MAX_QUERY_LENGTH = 100;
export const MAX_LIST_VALUES = 20;

// The query keys the criteria own. Anything else in the URL (such as the calendar's ?month)
// belongs to the page and is left alone when the criteria change.
export const TASK_QUERY_KEYS = ["q", "module", "status", "priority", "due", "from", "to", "sort", "completed"];

// A key that should appear once. Repeated (?sort=a&sort=b) counts as not given.
const single = (params, key) => {
  const values = params.getAll(key);
  return values.length === 1 ? values[0] : "";
};

// Allow-lists are checked with includes(), never by looking the value up as an object key,
// so values such as "__proto__" or "constructor" are just unknown words.
const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

const allowedValue = (allowed) => (raw) => (allowed.includes(raw) ? raw : null);

const moduleName = (raw) => {
  const name = raw.trim();
  return name && name.length <= LIMITS.module ? name : null;
};

// A repeated key (?status=a&status=b): accepted values only, no case-insensitive
// duplicates, at most MAX_LIST_VALUES of them.
const list = (params, key, accept) => {
  const seen = new Set();
  const values = [];
  for (const raw of params.getAll(key)) {
    const value = accept(raw);
    if (value === null || seen.has(value.toLowerCase())) continue;
    seen.add(value.toLowerCase());
    values.push(value);
    if (values.length === MAX_LIST_VALUES) break;
  }
  return values;
};

// Cut by characters, not UTF-16 units, so an emoji is never split in half.
const truncate = (text, length) => [...text].slice(0, length).join("");

// A custom range only counts with due=custom. Unreal dates are dropped, and a range whose
// start is after its end is dropped as a whole (the same rule the range inputs enforce).
const customRange = (params) => {
  const from = isRealDate(single(params, "from")) ? single(params, "from") : "";
  const to = isRealDate(single(params, "to")) ? single(params, "to") : "";
  return from && to && from > to ? { from: "", to: "" } : { from, to };
};

// URLSearchParams (or a query string) -> criteria.
export const parseTaskQuery = (input) => {
  const params = input instanceof URLSearchParams ? input : new URLSearchParams(input);
  const due = oneOf(single(params, "due"), DUE_VALUES, "");
  const { from, to } = due === "custom" ? customRange(params) : { from: "", to: "" };

  return normalizeCriteria({
    q: truncate(single(params, "q"), MAX_QUERY_LENGTH),
    modules: list(params, "module", moduleName),
    statuses: list(params, "status", allowedValue(STATUSES)),
    priorities: list(params, "priority", allowedValue(PRIORITIES)),
    due,
    from,
    to,
    sort: oneOf(single(params, "sort"), SORT_KEYS, DEFAULT_CRITERIA.sort),
    hideCompleted: single(params, "completed") === "hide",
  });
};

// criteria -> URLSearchParams, in a fixed order and leaving out defaults, so an unfiltered
// view is just /tasks. The search text is kept exactly as typed (spaces included), because
// the search box shows what is in the URL.
export const toTaskQuery = (criteria) => {
  const params = new URLSearchParams();
  if (criteria.q) params.set("q", criteria.q);
  for (const name of criteria.modules) params.append("module", name);
  for (const status of criteria.statuses) params.append("status", status);
  for (const priority of criteria.priorities) params.append("priority", priority);
  if (criteria.due) params.set("due", criteria.due);
  if (criteria.due === "custom") {
    if (criteria.from) params.set("from", criteria.from);
    if (criteria.to) params.set("to", criteria.to);
  }
  if (criteria.sort !== DEFAULT_CRITERIA.sort) params.set("sort", criteria.sort);
  if (criteria.hideCompleted) params.set("completed", "hide");
  return params;
};
