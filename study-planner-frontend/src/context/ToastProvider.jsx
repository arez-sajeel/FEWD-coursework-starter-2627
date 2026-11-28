import { useCallback, useMemo, useRef, useState } from "react";
import { ToastContext } from "./ToastContext";
import { ToastRegion } from "../components/ToastRegion";

// Older notifications are dropped beyond this, so a burst of errors cannot fill the screen.
const MAX_TOASTS = 4;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((type, message) => {
    const id = nextId.current++;
    setToasts((current) => [...current, { id, type, message }].slice(-MAX_TOASTS));
    return id;
  }, []);

  const value = useMemo(
    () => ({
      success: (message) => show("success", message),
      error: (message) => show("error", message),
      dismiss,
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastRegion toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}
