import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";
import { TASK_QUERY_KEYS, parseTaskQuery, toTaskQuery } from "../utils/taskQuery";

// The task criteria (search, filters, sort) kept in the URL's query string, for any task
// view. Returns [criteria, setCriteria]. setCriteria(next) adds a history entry, so Back
// undoes it; setCriteria(next, { replace: true }) changes the current entry instead.
// The URL is only parsed here, never rewritten, so a bookmarked link is left as it is
// until the user changes something. Parameters that are not criteria (the calendar's
// ?month) are kept as they are.
export function useTaskCriteria() {
  const [searchParams, setSearchParams] = useSearchParams();
  const criteria = useMemo(() => parseTaskQuery(searchParams), [searchParams]);

  const setCriteria = useCallback(
    (next, { replace = false } = {}) =>
      setSearchParams(
        (current) => {
          const params = toTaskQuery(next);
          for (const [key, value] of current) {
            if (!TASK_QUERY_KEYS.includes(key)) params.append(key, value);
          }
          return params;
        },
        { replace }
      ),
    [setSearchParams]
  );

  return [criteria, setCriteria];
}
