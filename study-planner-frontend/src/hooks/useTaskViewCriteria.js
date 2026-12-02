import { useCallback, useDeferredValue, useMemo } from "react";
import { useTaskCriteria } from "./useTaskCriteria";
import { moduleSuggestions } from "../utils/taskDisplay";
import { restrictToModules } from "../utils/taskFilters";

// The search and filters for a task view (list, calendar), read from the URL.
//
// criteria          what the search box, filter panel and chips show; updates at once
// deferredCriteria  what the results use: a deferred copy that React re-renders in the
//                   background and abandons if the user types again
// isStale           the results are still showing the previous criteria
// modules           the user's modules (filter options and form suggestions)
//
// Modules the user does not have (an old bookmark or an edited URL) are ignored. The URL's
// criteria are deferred (not `criteria`), so the results never lag behind the module list
// when the tasks arrive, only behind the URL.
export function useTaskViewCriteria(tasks) {
  const [urlCriteria, setCriteria] = useTaskCriteria();
  const modules = useMemo(() => moduleSuggestions(tasks), [tasks]);
  const criteria = useMemo(() => restrictToModules(urlCriteria, modules), [urlCriteria, modules]);

  const deferredUrlCriteria = useDeferredValue(urlCriteria);
  const deferredCriteria = useMemo(
    () => restrictToModules(deferredUrlCriteria, modules),
    [deferredUrlCriteria, modules]
  );

  // The first letter of a new search adds one history entry; the rest of the typing replaces
  // it, so Back returns to the view as it was before searching, not one letter at a time.
  const handleSearch = useCallback(
    (q) => setCriteria({ ...criteria, q }, { replace: criteria.q !== "" }),
    [criteria, setCriteria]
  );

  return {
    criteria,
    deferredCriteria,
    setCriteria,
    handleSearch,
    modules,
    isStale: urlCriteria !== deferredUrlCriteria,
  };
}
