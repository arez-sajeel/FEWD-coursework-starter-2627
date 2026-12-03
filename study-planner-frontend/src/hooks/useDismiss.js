import { useEffect } from "react";

// Closes an open popup (a disclosure panel) when the user presses Escape, which also returns
// focus to its button, or presses anywhere outside `rootRef`.
export function useDismiss({ open, onDismiss, rootRef, buttonRef }) {
  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) onDismiss();
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onDismiss();
        buttonRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onDismiss, rootRef, buttonRef]);
}
