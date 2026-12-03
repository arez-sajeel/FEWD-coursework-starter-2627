// Builds an iCalendar (.ics) file from tasks, following RFC 5545, so Google Calendar, Outlook
// and Apple Calendar can import it. Each task becomes an all-day event on its deadline with a
// reminder the morning before. Pure: the caller passes `now` for the DTSTAMP.
import { addDays, isRealDate } from "./dates";
import { PRIORITY_LABELS, STATUS_LABELS } from "./taskDisplay";

const CRLF = "\r\n";
// RFC 5545 3.1: lines SHOULD NOT be longer than 75 octets, excluding the line break.
const MAX_LINE_OCTETS = 75;

// UTF-8 length of one code point.
const utf8Length = (codePoint) => {
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  if (codePoint < 0x10000) return 3;
  return 4;
};

// Control characters are not allowed in TEXT values (RFC 5545 3.3.11), except tab.
const isAllowedChar = (char) => {
  const code = char.codePointAt(0);
  return code === 0x09 || (code >= 0x20 && code !== 0x7f);
};

// TEXT escaping (RFC 5545 3.3.11). Backslashes first, so the escapes added after them are
// not escaped again. Any line break becomes the two characters "\n".
export const escapeText = (value) =>
  Array.from(
    String(value ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r\n|\r|\n/g, "\\n")
  )
    .filter(isAllowedChar)
    .join("");

// Folds a content line (RFC 5545 3.1): at most 75 octets per physical line, continuation
// lines start with one space (which counts towards their 75). It walks the line by code point,
// so a multi-byte UTF-8 character or an emoji's surrogate pair is never split.
export const foldLine = (line) => {
  const parts = [];
  let current = "";
  let octets = 0;
  let limit = MAX_LINE_OCTETS;
  for (const char of line) {
    const size = utf8Length(char.codePointAt(0));
    if (octets + size > limit) {
      parts.push(current);
      current = "";
      octets = 0;
      limit = MAX_LINE_OCTETS - 1;
    }
    current += char;
    octets += size;
  }
  parts.push(current);
  return parts.join(`${CRLF} `);
};

// "2026-12-05" -> "20261205" (a DATE value).
export const formatDateValue = (dateString) => dateString.replaceAll("-", "");

// A UTC DATE-TIME, e.g. "20261202T101500Z". DTSTAMP must be in UTC.
export const formatUtcStamp = (date) => date.toISOString().replace(/\.\d{3}Z$/, "Z").replace(/[-:]/g, "");

const describeTask = (task) => {
  const lines = [
    `Module: ${task.module ?? ""}`,
    `Priority: ${PRIORITY_LABELS[task.priority] ?? task.priority ?? ""}`,
    `Status: ${STATUS_LABELS[task.status] ?? task.status ?? ""}`,
  ];
  if (task.description) lines.push("", task.description);
  return lines.join("\n");
};

// The lines of one VEVENT. An all-day event's DTEND is exclusive: the day after the deadline.
// The UID is built from the task's id, so exporting the same task again gives the same UID and
// calendar apps that support it update the event instead of adding a second one.
const eventLines = (task, stamp) => {
  const completed = task.status === "completed";
  const title = completed ? `${task.title} (completed)` : task.title;
  const lines = [
    "BEGIN:VEVENT",
    `UID:${escapeText(`${task._id}@study-planner`)}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${formatDateValue(task.deadline)}`,
    `DTEND;VALUE=DATE:${formatDateValue(addDays(task.deadline, 1))}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(describeTask(task))}`,
    "TRANSP:TRANSPARENT",
  ];
  if (!completed) {
    // 15 hours before the start of the deadline day: 09:00 the day before.
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(`Due tomorrow: ${task.title}`)}`,
      "TRIGGER:-PT15H",
      "END:VALARM"
    );
  }
  lines.push("END:VEVENT");
  return lines;
};

// The whole .ics file as a string. Tasks without a real deadline are skipped. Every line,
// including the last, ends in CRLF.
export const buildCalendar = (tasks, { now = new Date(), name = "Study Planner" } = {}) => {
  const stamp = formatUtcStamp(now);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Study Planner//Coursework tasks//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(name)}`,
    ...tasks.filter((task) => isRealDate(task.deadline)).flatMap((task) => eventLines(task, stamp)),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join(CRLF) + CRLF;
};

// A file-name-safe version of a title: "Lab report: Week 3" -> "lab-report-week-3".
const slug = (text) =>
  String(text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");

// scope: "all" | "view" | "task" (with `task`).
export const icsFilename = (scope, task) => {
  if (scope === "task") return `study-planner-${slug(task?.title) || "task"}.ics`;
  return scope === "view" ? "study-planner-view.ics" : "study-planner-tasks.ics";
};
