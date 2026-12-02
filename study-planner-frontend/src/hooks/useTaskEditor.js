import { useCallback, useState } from "react";
import { useToast } from "./useToast";
import { matchesCriteria } from "../utils/taskFilters";

export const HIDDEN_NOTE = " It is hidden by your current filters.";

// The create/edit form shared by the task views. Returns:
//   openCreate(defaultValues?)  e.g. openCreate({ deadline: "2026-12-05" }) from a calendar day,
//                               or openCreate({ status: "underway" }) from a board column
//   openEdit(task)
//   form                        null while closed, else { key, props } for <TaskForm>
// Saving shows a toast, noting when the saved task is hidden by the view's `criteria`.
export function useTaskEditor({ tasks, criteria, today, create, update, moduleOptions, returnFocusRef }) {
  const toast = useToast();
  // null, { mode: "create", defaultValues } or { mode: "edit", taskId }
  const [editor, setEditor] = useState(null);

  const editingTask = editor?.mode === "edit" ? tasks.find((task) => task._id === editor.taskId) : null;
  // An edit whose task has disappeared (deleted elsewhere) is not shown as a create form.
  const formOpen = editor?.mode === "create" || Boolean(editingTask);

  const openCreate = useCallback((defaultValues) => setEditor({ mode: "create", defaultValues }), []);
  const openEdit = useCallback((task) => setEditor({ mode: "edit", taskId: task._id }), []);
  const close = useCallback(() => setEditor(null), []);

  const hiddenNote = (task) => (matchesCriteria(task, criteria, today) ? "" : HIDDEN_NOTE);

  const save = async (payload) => {
    if (editingTask) {
      const saved = await update(editingTask._id, payload);
      toast.success(`Changes to "${saved.title}" saved.${hiddenNote(saved)}`);
    } else {
      const saved = await create(payload);
      toast.success(`Task "${saved.title}" created.${hiddenNote(saved)}`);
    }
    close();
  };

  // The key gives each task (and each prefilled date or status) a fresh form.
  const form = formOpen
    ? {
        key: editingTask?._id ?? `new-${editor.defaultValues?.status ?? ""}-${editor.defaultValues?.deadline ?? ""}`,
        props: {
          task: editingTask,
          defaultValues: editingTask ? undefined : editor.defaultValues,
          moduleOptions,
          onSubmit: save,
          onClose: close,
          returnFocusRef,
        },
      }
    : null;

  return { openCreate, openEdit, close, form };
}
