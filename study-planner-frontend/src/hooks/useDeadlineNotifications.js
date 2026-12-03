import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "./useAuth";
import { useTasks } from "./useTasks";
import { useToday } from "./useToday";
import { taskLink } from "./useOpenTaskFromUrl";
import { preferenceStorageKey, useUserPreference } from "./useUserPreference";
import {
  notificationSupport,
  requestNotificationPermission,
  showNotification,
  subscribeNotificationSupport,
} from "../services/notifications";
import { PRIORITY_LABELS } from "../utils/taskDisplay";
import { markNotified, parseNotifiedLog, tasksToNotify } from "../utils/reminders";

export const NOTIFICATIONS_PREFERENCE = "deadlineNotifications";

const parseBoolean = (value) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return null;
};

const readLog = (key) => {
  try {
    return parseNotifiedLog(localStorage.getItem(key));
  } catch {
    return {};
  }
};

const writeLog = (key, log) => {
  try {
    localStorage.setItem(key, JSON.stringify(log));
  } catch {
    // Storage blocked: a reload may notify again today, which is the lesser problem.
  }
};

// Optional browser notifications for tasks due today or tomorrow. Mounted once, in the app
// shell, so they work on every page. Each task is notified at most once a day: the days are
// kept per user in localStorage (shared by all tabs), and the notification's tag stops two
// tabs showing it twice. Completed tasks are never notified.
//
// Returns what the opt-in control needs:
//   support    "unsupported" | "default" | "granted" | "denied"
//   enabled    the user wants notifications and the browser allows them
//   setWanted  turns them on (asking for permission first if needed) or off
export function useDeadlineNotifications() {
  const { tasks, status } = useTasks();
  const { username } = useAuth();
  const today = useToday();
  const navigate = useNavigate();
  const [wanted, setWantedPreference] = useUserPreference(NOTIFICATIONS_PREFERENCE, parseBoolean, false);
  const support = useSyncExternalStore(subscribeNotificationSupport, notificationSupport, () => "unsupported");
  const enabled = wanted && support === "granted";

  useEffect(() => {
    if (!enabled || status !== "ready") return;
    const logKey = preferenceStorageKey("notified", username);
    const log = readLog(logKey);
    const shown = [];
    for (const task of tasksToNotify(tasks, today, log)) {
      const when = task.deadline === today ? "today" : "tomorrow";
      const ok = showNotification({
        title: `Due ${when}: ${task.title}`,
        body: `${task.module} · ${PRIORITY_LABELS[task.priority] ?? task.priority} priority`,
        tag: `deadline-${task._id}-${today}`,
        onClick: () => {
          window.focus();
          navigate(taskLink(task._id));
        },
      });
      // Not shown (the browser turned out not to support it): stop, and do not record it.
      if (!ok) break;
      shown.push(task._id);
    }
    if (shown.length > 0) writeLog(logKey, markNotified(log, shown, today));
  }, [enabled, status, tasks, today, username, navigate]);

  // Permission is only ever requested here, from the user turning the option on.
  const setWanted = useCallback(
    async (on) => {
      if (!on) {
        setWantedPreference(false);
        return "off";
      }
      const result = support === "default" ? await requestNotificationPermission() : support;
      setWantedPreference(result === "granted");
      return result;
    },
    [support, setWantedPreference]
  );

  return { support, enabled, setWanted };
}
