const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// True only for a real calendar date written as YYYY-MM-DD.
// new Date("2026-02-31") silently rolls over to 3 March, so the parts are rebuilt with
// Date.UTC and compared: a rolled-over date comes back with a different month or day.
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

// Formats a Date as YYYY-MM-DD in the server's local time zone.
export const toDateString = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayString = () => toDateString(new Date());

export const addDays = (dateString, days) => {
  const [year, month, day] = dateString.split("-").map(Number);
  return toDateString(new Date(year, month - 1, day + days));
};
