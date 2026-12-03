import { useState } from "react";
import { useMediaQuery } from "./useMediaQuery";
import { useUserPreference } from "./useUserPreference";
import { parseBoolean } from "../utils/preferences";

// From this width the filter panel can sit as a column beside the results.
export const WIDE_FILTERS_QUERY = "(min-width: 75rem)";

// Calendar and Board need their width for the grid and the columns, so their panel starts
// collapsed; the task list has room for it.
const OPEN_BY_DEFAULT = { tasks: true, calendar: false, board: false };

// Whether a task view's filter panel is open, and a toggle for the Filters button.
// On wide screens the panel is a side column, and each view remembers the user's choice
// (a view preference, stored like the theme: see useUserPreference). On smaller screens it
// opens above the results, so it starts closed every time and is not remembered.
export function useFilterPanel(view) {
  const wide = useMediaQuery(WIDE_FILTERS_QUERY);
  const [wideOpen, setWideOpen] = useUserPreference(`filterPanel.${view}`, parseBoolean, OPEN_BY_DEFAULT[view] ?? true);
  const [narrowOpen, setNarrowOpen] = useState(false);

  const open = wide ? wideOpen : narrowOpen;
  const toggle = () => (wide ? setWideOpen(!wideOpen) : setNarrowOpen((isOpen) => !isOpen));
  return [open, toggle];
}
