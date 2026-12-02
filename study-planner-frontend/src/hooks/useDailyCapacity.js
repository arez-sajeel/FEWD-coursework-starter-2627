import { preferenceStorageKey, useUserPreference } from "./useUserPreference";
import { DEFAULT_CAPACITY, parseCapacity } from "../utils/workload";

export const capacityStorageKey = (username) => preferenceStorageKey("dailyCapacity", username);

// How many hours a day the logged-in user plans to study, for the workload forecast.
// Returns [capacity, setCapacity]; see useUserPreference for how it is stored.
export function useDailyCapacity() {
  return useUserPreference("dailyCapacity", parseCapacity, DEFAULT_CAPACITY);
}
