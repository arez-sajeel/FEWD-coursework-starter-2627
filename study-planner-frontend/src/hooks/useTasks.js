import { useContext } from "react";
import { TasksContext } from "../context/TasksContext";

// The logged-in user's tasks and the actions that change them:
// { tasks, status, isLoading, error, reload, create, update, changeStatus, reschedule, logTime, remove },
// plus the completion prompt's { hoursPromptId, closeHoursPrompt, recordHours }.
// The provider loads the list when it mounts, so every view shares one copy.
export function useTasks() {
  const context = useContext(TasksContext);
  if (!context) throw new Error("useTasks must be used inside <TasksProvider>");
  return context;
}
