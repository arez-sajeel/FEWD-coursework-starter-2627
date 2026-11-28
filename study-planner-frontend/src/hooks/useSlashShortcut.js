import { useEffect } from "react";

// Somewhere the user is typing, where "/" must stay an ordinary character.
const isEditable = (element) =>
  element instanceof HTMLElement &&
  (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName));

// Pressing "/" focuses (and selects) the element in `ref`, as on GitHub or YouTube. The key
// is left alone while typing in a field, with a modifier held, or while a dialog is open.
export function useSlashShortcut(ref) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.defaultPrevented || isEditable(event.target)) return;
      if (document.querySelector("dialog[open]")) return;
      const target = ref.current;
      if (!target) return;
      event.preventDefault();
      target.focus();
      target.select?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [ref]);
}
