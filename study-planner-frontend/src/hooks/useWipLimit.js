import { preferenceStorageKey, useUserPreference } from "./useUserPreference";
import { DEFAULT_WIP_LIMIT, parseWipLimit } from "../utils/board";

export const wipLimitStorageKey = (username) => preferenceStorageKey("wipLimit", username);

// The board's soft limit on Underway tasks. Returns [limit, setLimit]; stored like the
// dashboard's daily capacity (see useUserPreference).
export function useWipLimit() {
  return useUserPreference("wipLimit", parseWipLimit, DEFAULT_WIP_LIMIT);
}
