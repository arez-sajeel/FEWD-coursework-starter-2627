import { useId } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import styles from "./ConfirmDialog.module.css";

// Asks the user to confirm something that cannot be undone. role="alertdialog" tells
// assistive technology it needs an answer; the message is its description. The cancel
// button gets focus first, so pressing Enter straight away is the safe choice.
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  returnFocusRef,
}) {
  const messageId = useId();

  return (
    <Dialog
      title={title}
      size="alert"
      role="alertdialog"
      aria-describedby={messageId}
      showClose={false}
      onRequestClose={onCancel}
      onClose={onCancel}
      returnFocusRef={returnFocusRef}
    >
      <div id={messageId} className={styles.message}>
        {children}
      </div>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel} data-autofocus>
          {cancelLabel}
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
