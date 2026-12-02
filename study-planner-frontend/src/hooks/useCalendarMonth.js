import { useCallback } from "react";
import { useSearchParams } from "react-router";
import { monthOf, parseMonth } from "../utils/calendar";

// The month the calendar shows, kept in the URL as ?month=2026-12 so it survives a reload
// and Back steps through the months visited. Missing, repeated or invalid values mean the
// current month; reading the URL never rewrites it. setMonth adds a history entry and keeps
// every other parameter (the search and filters).
export function useCalendarMonth(today) {
  const [searchParams, setSearchParams] = useSearchParams();
  const values = searchParams.getAll("month");
  const month = (values.length === 1 && parseMonth(values[0])) || monthOf(today);

  const setMonth = useCallback(
    (next) => {
      if (next === month) return;
      setSearchParams((current) => {
        const params = new URLSearchParams(current);
        params.set("month", next);
        return params;
      });
    },
    [month, setSearchParams]
  );

  return [month, setMonth];
}
