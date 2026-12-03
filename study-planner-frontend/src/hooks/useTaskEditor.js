import { useCallback, useEffect, useState } from "react";
import { useToast } from "./useToast";
import { matchesCriteria } from "../utils/taskFilters";

export const HIDDEN_NOTE = " It is hidden by your current filters.";

// The create/edit form shared by the task views. Returns:
//   openCreate(defaultValues?)  e.g. openCreate({ deadline: "2026-12-05" }) from a calendar day,
//                               or openCreate({ status: "underway" }) from a board column
//   openEdit(task)
//   form                        null while closed, else { key, props } for <TaskForm>
// Saving shows a toast, noting when the saved task is hidden by the view's `criteria`.
// If the task being edited is deleted in another tab or on another device, the form closes and
// a toast says why (unless it was this form's own save that found it gone: the provider has
// already said so).
export function useTaskEditor({ tasks, criteria, today, create, update, moduleOptions, returnFocusRef }) {
  const toast = useToast();
  // null, { mode: "create", defaultValues }, { mode: "edit", taskId, title }
  // or { mode: "gone", title, notify } once the task being edited has been deleted
  const [editor, setEditor] = useState(null);
  const [saving, setSaving] = useState(false);

  const editingTask = editor?.mode === "edit" ? tasks.find((task) => task._id === editor.taskId) : null;
  // An edit whose task has disappeared is not shown as a create form.
  const formOpen = editor?.mode === "create" || Boolean(editingTask);

  // Updating state while rendering (rather than in an effect) closes the form in the same
  // render that notices the task has gone.
  if (editor?.mode === "edit" && !editingTask) {
    setEditor({ mode: "gone", title: editor.title, notify: !saving });
  }

  useEffect(() => {
    if (editor?.mode === "gone" && editor.notify) {
      toast.error(`"${editor.title}" was deleted in another tab or on another device, so the edit form was closed.`);
    }
  }, [editor, toast]);

  const openCreate = useCallback((defaultValues) => setEditor({ mode: "create", defaultValues }), []);
  const openEdit = useCallback((task) => setEditor({ mode: "edit", taskId: task._id, title: task.title }), []);
  const close = useCallback(() => setEditor(null), []);

  const hiddenNote = (task) => (matchesCriteria(task, criteria, today) ? "" : HIDDEN_NOTE);

  const save = async (payload) => {
    if (editingTask) {
      setSaving(true);
      let saved;
      try {
        saved = await update(editingTask._id, payload);
      } finally {
        setSaving(false);
      }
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
