import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { useToast } from "./useToast";

export const TASK_PARAM = "task";

// The link to one task: the Tasks page opens its edit dialog.
export const taskLink = (id) => `/tasks?${new URLSearchParams({ [TASK_PARAM]: id })}`;

// Opens the edit dialog for ?task=<id> once the tasks have loaded (even if the current filters
// hide that task), then removes the parameter so Back or a reload does not open it again.
// Used by the reminder centre's links and by clicking a browser notification.
export function useOpenTaskFromUrl({ tasks, ready, openEdit }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const taskId = searchParams.get(TASK_PARAM);

  useEffect(() => {
    if (!ready || !taskId) return;
    const task = tasks.find((t) => t._id === taskId);
    if (task) openEdit(task);
    else toast.error("That task could not be found. It may have been deleted.");
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params);
        next.delete(TASK_PARAM);
        return next;
      },
      { replace: true }
    );
  }, [ready, taskId, tasks, openEdit, toast, setSearchParams]);
}
