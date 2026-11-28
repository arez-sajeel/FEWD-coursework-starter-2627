import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { Icon } from "./Icon";
import styles from "./Dialog.module.css";

// The fallback is read when the dialog closes, not when it opened: the element it points
// to may have been re-rendered in the meantime.
const restoreFocus = (opener, fallbackRef) => {
  const target = opener?.isConnected ? opener : fallbackRef?.current;
  target?.focus();
};

// A modal built on the native <dialog> element. showModal() puts it in the top layer and
// makes the rest of the page inert, so focus and screen readers stay inside without any
// hand-written focus trap. Render it only while it should be open.
//
// onRequestClose  Escape, the close button or the Android back gesture. The owner decides
//                 (e.g. asks about unsaved changes) and unmounts the dialog to close it.
// onClose         The browser closed it anyway (it may ignore a repeated back gesture);
//                 the owner should drop its open state.
// returnFocusRef  Where focus goes on close if the element that opened it no longer exists.
// size            "form": a full-screen sheet on phones, a centred card from 40rem.
//                 "alert": a small centred card at every size.
// An element marked data-autofocus gets focus when it opens.
export function Dialog({
  title,
  onRequestClose,
  onClose,
  returnFocusRef,
  size = "form",
  showClose = true,
  children,
  ...dialogProps
}) {
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const closingRef = useRef(false);
  const titleId = useId();

  // Layout effect: opens before the first paint, so it never flashes closed.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    openerRef.current = document.activeElement;
    closingRef.current = false;
    dialog.showModal();
    dialog.querySelector("[data-autofocus]")?.focus();
    return () => {
      closingRef.current = true;
      dialog.close();
    };
  }, []);

  // Focus goes back once React has finished updating the page, so it can tell whether
  // the opener still exists (a deleted task's button does not).
  useEffect(() => {
    const opener = openerRef.current;
    return () => restoreFocus(opener, returnFocusRef);
  }, [returnFocusRef]);

  // Handling Escape on keydown (and preventing the default) stops the browser's own cancel,
  // which Chrome only lets a page refuse once without a click in between. stopPropagation
  // keeps an inner dialog's Escape from also reaching an outer one through React's tree.
  const handleKeyDown = (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    onRequestClose();
  };

  const handleCancel = (event) => {
    event.preventDefault();
    onRequestClose();
  };

  // The browser fires "close" later, as a separate task. In development StrictMode opens,
  // closes and reopens the dialog at once, so that late event arrives while it is open
  // again; it is ignored, as is the close from unmounting.
  const handleClose = (event) => {
    if (!closingRef.current && !event.currentTarget.open) onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      className={`${styles.dialog} ${styles[size]}`}
      aria-labelledby={titleId}
      onKeyDown={handleKeyDown}
      onCancel={handleCancel}
      onClose={handleClose}
      {...dialogProps}
    >
      <header className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {showClose && (
          <button type="button" className={styles.close} onClick={onRequestClose}>
            <Icon name="close" size={20} />
            <span className="visually-hidden">Close</span>
          </button>
        )}
      </header>
      <div className={styles.content}>{children}</div>
    </dialog>
  );
}
