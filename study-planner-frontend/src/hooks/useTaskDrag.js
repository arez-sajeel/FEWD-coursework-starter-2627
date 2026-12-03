import { useCallback, useState } from "react";

// Marks our own drags, so a file or text dragged in from elsewhere is never accepted.
export const TASK_DRAG_TYPE = "application/x-study-planner-task";

// Native HTML5 drag and drop of a task onto targets (calendar days, board columns).
// It is a mouse shortcut only: every view also offers a way to move a task without dragging.
//
// dragSourceProps(task)          spread on the element the user drags
// dropTargetProps(key, options)  spread on a target; options:
//                                  check(task)  null if the task may be dropped here, else why not
//                                  onDrop(task)
// draggingTask                   the task being dragged, or null
// over                           { key, error, pointerLow } for the target under the pointer,
//                                or null; pointerLow is true while the pointer is in the
//                                target's lower half, so a message can keep clear of it
//
// While dragging, the browser keeps the dataTransfer contents secret (only its types can
// be read until the drop), so the dragged task is also held in state for check().
export function useTaskDrag() {
  const [draggingTask, setDraggingTask] = useState(null);
  const [over, setOver] = useState(null);

  const end = useCallback(() => {
    setDraggingTask(null);
    setOver(null);
  }, []);

  const dragSourceProps = (task) => ({
    draggable: true,
    onDragStart: (event) => {
      event.dataTransfer.setData(TASK_DRAG_TYPE, task._id);
      event.dataTransfer.effectAllowed = "move";
      setDraggingTask(task);
    },
    onDragEnd: end,
  });

  // Only calling preventDefault() in dragover tells the browser a drop is allowed here, so
  // a refused target shows the "not allowed" cursor and never receives a drop event.
  const dropTargetProps = (key, { check, onDrop }) => ({
    onDragOver: (event) => {
      if (!draggingTask || !event.dataTransfer.types.includes(TASK_DRAG_TYPE)) return;
      const error = check(draggingTask);
      if (!error) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }
      const box = event.currentTarget.getBoundingClientRect();
      const pointerLow = event.clientY > box.top + box.height / 2;
      setOver((current) =>
        current?.key === key && current.error === error && current.pointerLow === pointerLow
          ? current
          : { key, error, pointerLow }
      );
    },
    onDragLeave: (event) => {
      if (event.currentTarget.contains(event.relatedTarget)) return;
      setOver((current) => (current?.key === key ? null : current));
    },
    onDrop: (event) => {
      event.preventDefault();
      const task = draggingTask;
      end();
      if (task && event.dataTransfer.getData(TASK_DRAG_TYPE) === task._id && !check(task)) onDrop(task);
    },
  });

  return { draggingTask, over, dragSourceProps, dropTargetProps };
}
