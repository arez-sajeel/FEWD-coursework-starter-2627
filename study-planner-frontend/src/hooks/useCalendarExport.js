import { useCallback } from "react";
import { useToast } from "./useToast";
import { downloadFile } from "../services/download";
import { isRealDate } from "../utils/dates";
import { buildCalendar, icsFilename } from "../utils/ics";

const countLabel = (count) => (count === 1 ? "1 task" : `${count} tasks`);

// exportTasks(tasks, scope, task?) downloads `tasks` as an .ics file and confirms with a toast.
// scope: "all" | "view" | "task" (picks the file name; see icsFilename).
export function useCalendarExport() {
  const toast = useToast();
  return useCallback(
    (tasks, scope, task) => {
      const filename = icsFilename(scope, task);
      const count = tasks.filter((t) => isRealDate(t.deadline)).length;
      if (downloadFile(filename, buildCalendar(tasks), "text/calendar;charset=utf-8")) {
        toast.success(`Downloaded ${countLabel(count)} as ${filename}. Open it with your calendar app to import it.`);
      } else {
        toast.error("The calendar file could not be downloaded. Please try again.");
      }
    },
    [toast]
  );
}
