import { useId, useState } from "react";
import { Alert } from "./Alert";
import { Button } from "./Button";
import { ConfirmDialog } from "./ConfirmDialog";
import { Dialog } from "./Dialog";
import { TextField } from "./TextField";
import { useForm } from "../hooks/useForm";
import { useToday } from "../hooks/useToday";
import { isRealDate } from "../utils/dates";
import { PRIORITY_LABELS, STATUS_LABELS } from "../utils/taskDisplay";
import {
  LIMITS,
  PRIORITIES,
  STATUSES,
  changedFields,
  serverFieldMessage,
  taskToFormValues,
  toTaskPayload,
  validateTaskForm,
} from "../utils/taskValidation";
import styles from "./TaskForm.module.css";

const later = (a, b) => (a > b ? a : b);

const sameTask = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Creates a task (no `task`) or edits one. `onSubmit(payload)` saves it and resolves once
// the server accepted it; a rejection carrying the server's field `details` is shown on
// the matching fields. `onClose` closes the form without saving.
// `defaultValues` prefills a new task (e.g. { deadline } from a calendar day); a prefilled
// value is where the form starts, so it does not count as an unsaved change. A new task with a
// prefilled status (a board column's "Add task") also gets the Status and Actual hours fields.
//
// The form keeps its own copy of the values, so fresh data arriving from another tab or device
// never changes what the user is typing. Editing sends only the fields the user changed, so
// fields changed elsewhere in the meantime are kept, and a notice says when that has happened.
export function TaskForm({ task = null, defaultValues, moduleOptions = [], onSubmit, onClose, returnFocusRef }) {
  const isEdit = task !== null;
  const withStatus = isEdit || defaultValues?.status !== undefined;
  const today = useToday();
  const moduleListId = useId();
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  // The task as it was when the form opened.
  const [startTask] = useState(task);

  const { values, errors, formError, submitting, isDirty, handleChange, handleSubmit, fieldRef } = useForm({
    initialValues: task
      ? taskToFormValues(task)
      : { ...taskToFormValues(), ...(withStatus && { actualHours: "" }), ...defaultValues },
    validate: (formValues) => validateTaskForm(formValues, { existing: task }),
    mapError: (err) => {
      const fieldErrors = {};
      for (const [field, message] of Object.entries(err.details ?? {})) {
        if (field in values && typeof message === "string") {
          fieldErrors[field] = serverFieldMessage(field, message);
        }
      }
      return fieldErrors;
    },
    onSubmit: async (formValues) => {
      if (isEdit && !isDirty) {
        onClose();
        return;
      }
      const payload = toTaskPayload(formValues);
      if (!isEdit) {
        await onSubmit(payload);
        return;
      }
      // Edits that make no real difference (such as spaces the server would trim) send nothing.
      const changes = changedFields(toTaskPayload(taskToFormValues(startTask)), payload);
      if (Object.keys(changes).length === 0) onClose();
      else await onSubmit(changes);
    },
  });

  // Not while saving: this form's own save changes the task too.
  const changedElsewhere = isEdit && !submitting && !sameTask(task, startTask);

  // Unsaved changes are never lost silently: closing a changed form asks first.
  const requestClose = () => {
    if (isDirty) setConfirmingDiscard(true);
    else onClose();
  };

  // The date pickers grey out choices the rules would reject. An overdue task being edited
  // keeps its stored deadline selectable, so the current value is not shown as out of range.
  const earliestDeadline = isEdit && task.deadline < today ? task.deadline : today;
  const deadlineMin = isRealDate(values.startDate) ? later(earliestDeadline, values.startDate) : earliestDeadline;
  const startMax = isRealDate(values.deadline) ? values.deadline : undefined;

  const field = (name) => ({
    name,
    value: values[name],
    onChange: handleChange,
    error: errors[name],
    ref: fieldRef(name),
  });

  const priorityField = (
    <TextField label="Priority" as="select" {...field("priority")}>
      {PRIORITIES.map((priority) => (
        <option key={priority} value={priority}>
          {PRIORITY_LABELS[priority]}
        </option>
      ))}
    </TextField>
  );

  // A text input, not type="number": a number input reports text it cannot parse as "",
  // which would silently count as 0 instead of showing an error.
  const hoursField = (name, label, hint) => (
    <TextField label={label} hint={hint} inputMode="decimal" autoComplete="off" {...field(name)} />
  );

  return (
    <>
      <Dialog
        title={isEdit ? "Edit task" : "New task"}
        onRequestClose={requestClose}
        onClose={onClose}
        returnFocusRef={returnFocusRef}
      >
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.fields}>
            {formError && <Alert focusOnShow>{formError}</Alert>}
            {changedElsewhere && (
              <Alert tone="info">
                This task was changed in another tab or on another device while you were editing. Saving will only
                update the fields you changed here.
              </Alert>
            )}

            <TextField label="Title" autoComplete="off" data-autofocus {...field("title")} />

            <TextField
              label="Module"
              hint="Pick one you have used before or type a new one"
              list={moduleListId}
              autoComplete="off"
              {...field("module")}
            />
            <datalist id={moduleListId}>
              {moduleOptions.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>

            <TextField label="Description" as="textarea" rows={3} {...field("description")} />

            <div className={styles.row}>
              <TextField label="Deadline" type="date" min={deadlineMin} {...field("deadline")} />
              <TextField label="Start date (optional)" type="date" max={startMax} {...field("startDate")} />
            </div>

            {withStatus ? (
              <>
                <div className={styles.row}>
                  <TextField label="Status" as="select" {...field("status")}>
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </option>
                    ))}
                  </TextField>
                  {priorityField}
                </div>
                <div className={styles.row}>
                  {hoursField("estimatedHours", "Estimated hours", "For example 2.5")}
                  {hoursField("actualHours", "Actual hours", "Time spent so far")}
                </div>
              </>
            ) : (
              <div className={styles.row}>
                {priorityField}
                {hoursField("estimatedHours", "Estimated hours", "For example 2.5")}
              </div>
            )}

            <TextField
              label="Tags"
              hint={`Separate with commas, up to ${LIMITS.tags}`}
              autoComplete="off"
              {...field("tags")}
            />

            <TextField label="Notes" as="textarea" rows={3} {...field("notes")} />
          </div>

          <div className={styles.actions}>
            <Button variant="secondary" onClick={requestClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {isEdit ? (submitting ? "Saving…" : "Save changes") : submitting ? "Creating…" : "Create task"}
            </Button>
          </div>
        </form>
      </Dialog>

      {confirmingDiscard && (
        <ConfirmDialog
          title="Discard changes?"
          confirmLabel="Discard"
          cancelLabel="Keep editing"
          onConfirm={onClose}
          onCancel={() => setConfirmingDiscard(false)}
        >
          <p>{isEdit ? "Your changes to this task have not been saved." : "This new task has not been saved."}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
