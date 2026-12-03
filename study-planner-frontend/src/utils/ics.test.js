import { describe, expect, it } from "vitest";
import { buildCalendar, escapeText, foldLine, formatDateValue, formatUtcStamp, icsFilename } from "./ics";

const bytes = (text) => new TextEncoder().encode(text).length;
// Undoes folding (RFC 5545 3.1): a CRLF followed by one space is removed.
const unfold = (text) => text.replace(/\r\n /g, "");
const physicalLines = (text) => text.split("\r\n");

const NOW = new Date(Date.UTC(2026, 11, 2, 10, 15, 0));

const task = (overrides) => ({
  _id: "t1",
  title: "Essay",
  module: "English",
  description: "",
  deadline: "2026-12-05",
  priority: "high",
  status: "not-started",
  ...overrides,
});

describe("escapeText", () => {
  it.each([
    ["a,b", "a\\,b"],
    ["a;b", "a\\;b"],
    ["a\\b", "a\\\\b"],
    ["line 1\nline 2", "line 1\\nline 2"],
    ["line 1\r\nline 2", "line 1\\nline 2"],
    ["line 1\rline 2", "line 1\\nline 2"],
  ])("escapes %j", (input, expected) => {
    expect(escapeText(input)).toBe(expected);
  });

  it("escapes backslashes first, so later escapes are not doubled", () => {
    expect(escapeText("\\,\\;\n")).toBe("\\\\\\,\\\\\\;\\n");
  });

  it("removes control characters but keeps tabs", () => {
    expect(escapeText("a\u0000b\u0007c\td\u007f")).toBe("abc\td");
  });

  it("treats missing values as empty", () => {
    expect(escapeText(undefined)).toBe("");
  });
});

describe("foldLine", () => {
  it("leaves a line of exactly 75 octets alone", () => {
    const line = "x".repeat(75);
    expect(foldLine(line)).toBe(line);
  });

  it("folds a 76-octet line, starting the continuation with a space", () => {
    expect(foldLine("x".repeat(76))).toBe(`${"x".repeat(75)}\r\n x`);
  });

  it("keeps every physical line within 75 octets, including the leading space", () => {
    const folded = foldLine(`SUMMARY:${"y".repeat(300)}`);
    for (const line of physicalLines(folded)) expect(bytes(line)).toBeLessThanOrEqual(75);
    expect(unfold(folded)).toBe(`SUMMARY:${"y".repeat(300)}`);
  });

  it.each([
    ["é (2 bytes)", "é"],
    ["中 (3 bytes)", "中"],
    ["an emoji (4 bytes, a surrogate pair)", "\u{1F4DA}"],
  ])("never splits %s across a fold", (_, char) => {
    // 74 ASCII octets, so the multi-byte character would straddle the 75-octet boundary.
    const line = `${"a".repeat(74)}${char.repeat(40)}`;
    const folded = foldLine(line);
    const lines = physicalLines(folded);

    expect(lines[0]).toBe("a".repeat(74));
    for (const physical of lines) {
      expect(bytes(physical)).toBeLessThanOrEqual(75);
      // A split character would decode to the replacement character.
      expect(new TextDecoder().decode(new TextEncoder().encode(physical))).not.toContain("�");
      expect(physical).not.toMatch(/[\uD800-\uDBFF]$/);
    }
    expect(unfold(folded)).toBe(line);
  });
});

describe("date values", () => {
  it("writes a DATE without separators", () => {
    expect(formatDateValue("2026-12-05")).toBe("20261205");
  });

  it("writes DTSTAMP in UTC, even during British Summer Time", () => {
    // 10:15 in London on 1 July is 09:15 UTC.
    expect(formatUtcStamp(new Date(2026, 6, 1, 10, 15, 30))).toBe("20260701T091530Z");
    expect(formatUtcStamp(NOW)).toBe("20261202T101500Z");
  });
});

describe("buildCalendar", () => {
  const ics = buildCalendar([task()], { now: NOW });
  const lines = physicalLines(unfold(ics));

  it("uses CRLF line endings throughout, including after the last line", () => {
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("writes the calendar headers", () => {
    expect(lines.slice(0, 6)).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Study Planner//Coursework tasks//EN",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALNAME:Study Planner",
    ]);
  });

  it("writes an all-day event on the deadline with an exclusive end and a reminder the day before", () => {
    expect(lines).toEqual(
      expect.arrayContaining([
        "BEGIN:VEVENT",
        "UID:t1@study-planner",
        "DTSTAMP:20261202T101500Z",
        "DTSTART;VALUE=DATE:20261205",
        "DTEND;VALUE=DATE:20261206",
        "SUMMARY:Essay",
        "DESCRIPTION:Module: English\\nPriority: High\\nStatus: Not started",
        "TRANSP:TRANSPARENT",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:Due tomorrow: Essay",
        "TRIGGER:-PT15H",
        "END:VALARM",
        "END:VEVENT",
      ])
    );
  });

  it.each([
    ["2026-12-31", "20270101"],
    ["2026-11-30", "20261201"],
    ["2028-02-28", "20280229"],
  ])("ends an event due %s on %s", (deadline, end) => {
    const text = unfold(buildCalendar([task({ deadline })], { now: NOW }));
    expect(text).toContain(`DTEND;VALUE=DATE:${end}`);
  });

  it("gives the same task the same UID in every export", () => {
    const later = buildCalendar([task({ title: "Renamed" })], { now: new Date() });
    expect(later).toContain("UID:t1@study-planner");
  });

  it("marks completed tasks and gives them no reminder", () => {
    const text = unfold(buildCalendar([task({ status: "completed" })], { now: NOW }));
    expect(text).toContain("SUMMARY:Essay (completed)");
    expect(text).not.toContain("BEGIN:VALARM");
  });

  it("escapes text and folds long, multi-byte descriptions", () => {
    const description = `Read chapters 1, 2; then summarise.\nCafé notes ${"中".repeat(40)}`;
    const text = buildCalendar([task({ title: "A, B; C\\D", description })], { now: NOW });

    for (const line of physicalLines(text)) expect(bytes(line)).toBeLessThanOrEqual(75);
    const unfolded = unfold(text);
    expect(unfolded).toContain("SUMMARY:A\\, B\\; C\\\\D");
    expect(unfolded).toContain(`\\n\\nRead chapters 1\\, 2\\; then summarise.\\nCafé notes ${"中".repeat(40)}`);
  });

  it("writes one event per task and skips tasks without a real deadline", () => {
    const text = buildCalendar(
      [task(), task({ _id: "t2", deadline: "2026-02-31" }), task({ _id: "t3", deadline: "2027-01-10" })],
      { now: NOW }
    );
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(text).not.toContain("UID:t2@");
  });

  it("is a valid empty calendar with no tasks", () => {
    expect(buildCalendar([], { now: NOW })).toBe(
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Study Planner//Coursework tasks//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "X-WR-CALNAME:Study Planner",
        "END:VCALENDAR",
        "",
      ].join("\r\n")
    );
  });
});

describe("icsFilename", () => {
  it("names each kind of export", () => {
    expect(icsFilename("all")).toBe("study-planner-tasks.ics");
    expect(icsFilename("view")).toBe("study-planner-view.ics");
    expect(icsFilename("task", { title: "Lab report: Week 3 (Café)" })).toBe("study-planner-lab-report-week-3-cafe.ics");
  });

  it("falls back to 'task' for a title with no usable characters", () => {
    expect(icsFilename("task", { title: "中文" })).toBe("study-planner-task.ics");
  });
});
