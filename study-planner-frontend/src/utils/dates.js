// Date helpers for "YYYY-MM-DD" strings, the format the API stores. The first four mirror
// server/validation/dates.js so the client and server agree on what a real date is and
// what "today" means (the contract test in taskValidation.contract.test.js checks this).

// Every date the app shows is written the UK way ("Tue 1 Dec"), whatever the browser's language.
export const LOCALE = "en-GB";

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const dateParts = (dateString) => dateString.split("-").map(Number);

// True only for a real calendar date written as YYYY-MM-DD. new Date("2026-02-31") rolls
// over to 3 March, so the parts are rebuilt with Date.UTC and compared.
export const isRealDate = (value) => {
  if (typeof value !== "string") return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;

  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

const pad = (n) => String(n).padStart(2, "0");

// Local getters, not toISOString(): that is UTC, which is still "yesterday" just after
// midnight in British Summer Time.
export const toDateString = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayString = () => toDateString(new Date());

// Date.UTC rolls day overflow into the next month or year (32 December is 1 January), and
// UTC never changes its clocks, so every step is exactly one calendar day.
export const fromUtc = (date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

export const addDays = (dateString, days) => {
  const [year, month, day] = dateParts(dateString);
  return fromUtc(new Date(Date.UTC(year, month - 1, day + days)));
};

// Whole days from `from` to `to` (negative when `to` is earlier). Both are turned into UTC
// midnights, so a 23- or 25-hour day at a clock change cannot cause an off-by-one.
export const daysBetween = (from, to) => {
  const [fy, fm, fd] = dateParts(from);
  const [ty, tm, td] = dateParts(to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / MS_PER_DAY);
};

// "Tue 1 Dec", or "Mon, 4 Jan 2027" outside the current year. The Date is built from local
// parts so the calendar day shown is exactly the stored one.
export const formatDate = (dateString, { today = todayString() } = {}) => {
  const [year, month, day] = dateParts(dateString);
  const sameYear = year === dateParts(today)[0];
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(new Date(year, month - 1, day));
};
