import { useCallback, useState } from "react";

// The M key with no modifier: the shortcut that starts move mode on a focused task.
export const isMoveShortcut = (event) =>
  event.key.toLowerCase() === "m" && !event.ctrlKey && !event.metaKey && !event.altKey;

// Move mode: moving one task without dragging (keyboard, touch and screen readers), shared by
// the calendar (to another day) and the board (to another column). The page decides where
// the task may go, which target is chosen and what a drop does; this hook keeps which task is
// moving, the control to return focus to, and the message for a visually hidden status region.
//
// movingTask    the task being moved, or null (also null if it disappears meanwhile)
// announcement  the latest message
// start(task, returnFocus, message)
// finish(message?)  leaves move mode after a drop
// cancel()      leaves move mode, says so and focuses the control that started it. Returns
//               false when that control has gone, so the page can focus something else.
// announce(message)
export function useMoveMode(tasks) {
  // { taskId, returnFocus } while move mode is on.
  const [moving, setMoving] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  const movingTask = moving ? (tasks.find((task) => task._id === moving.taskId) ?? null) : null;

  const start = useCallback((task, returnFocus, message) => {
    setMoving({ taskId: task._id, returnFocus });
    setAnnouncement(message);
  }, []);

  const finish = useCallback((message = "") => {
    setMoving(null);
    setAnnouncement(message);
  }, []);

  const cancel = () => {
    const returnFocus = moving?.returnFocus;
    setMoving(null);
    setAnnouncement("Move cancelled.");
    if (!returnFocus?.isConnected) return false;
    returnFocus.focus();
    return true;
  };

  return { movingTask, announcement, announce: setAnnouncement, start, finish, cancel };
}
