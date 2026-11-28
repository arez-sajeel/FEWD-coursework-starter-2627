import { useRef, useState } from "react";

const hasKeys = (object) => Object.keys(object).length > 0;

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Keeps only the server's field messages for fields this form actually has.
const fieldErrorsFrom = (details, fields) => {
  const errors = {};
  if (details && typeof details === "object") {
    for (const field of fields) {
      if (typeof details[field] === "string") errors[field] = capitalise(details[field]);
    }
  }
  return errors;
};

// Shared form behaviour: controlled values, client-side validation before sending,
// field-level and form-level errors, a submitting flag, focus on the first invalid field,
// and isDirty (any value differs from the one the form started with).
//
// validate(values)   -> { field: message } (empty object when valid)
// onSubmit(values)   -> promise; a rejection is shown as errors
// mapError(error)    -> optional { field: message } for errors without server `details`
//                       (e.g. 409 "Username is already taken" belongs to the username field)
export function useForm({ initialValues, validate, onSubmit, mapError }) {
  // The first initialValues are kept for the dirty check, even if the caller re-renders
  // with a new object.
  const [startValues] = useState(initialValues);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const fieldElements = useRef({});
  const fieldNames = Object.keys(startValues);
  const isDirty = fieldNames.some((name) => values[name] !== startValues[name]);

  const focusFirstError = (fieldErrors) => {
    const first = fieldNames.find((name) => fieldErrors[name]);
    if (first) fieldElements.current[first]?.focus();
  };

  // Callback ref for each input, so the hook can move focus to it.
  const fieldRef = (name) => (element) => {
    fieldElements.current[name] = element;
  };

  // Editing a field clears its error, so the message never describes an old value.
  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setFormError("");
    const clientErrors = validate(values);
    setErrors(clientErrors);
    if (hasKeys(clientErrors)) {
      focusFirstError(clientErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      const serverErrors = {
        ...fieldErrorsFrom(err.details, fieldNames),
        ...(mapError?.(err) ?? {}),
      };
      if (hasKeys(serverErrors)) {
        setErrors(serverErrors);
        focusFirstError(serverErrors);
      } else {
        setFormError(err.message || "Something went wrong. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return { values, errors, formError, submitting, isDirty, handleChange, handleSubmit, fieldRef };
}
