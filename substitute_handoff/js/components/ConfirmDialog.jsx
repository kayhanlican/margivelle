import { useId, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";

import { Overlay } from "./Dialog.jsx";

// Asks before an important action (tone "danger" for destructive ones,
// "primary" for others such as approving).  children add form fields.  onConfirm() returns a promise; while it
// runs the dialog cannot be closed, and its error message is shown inline.
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  tone = "danger",
  onCancel,
  onConfirm,
  children,
}) {
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleConfirm() {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Overlay
      onClose={onCancel}
      busy={busy}
      role="alertdialog"
      labelledBy={titleId}
      className="dialog--narrow"
      dismissOnBackdrop
    >
      <div className="confirm">
        <div
          className={`confirm-mark confirm-mark--${tone}`}
          aria-hidden="true"
        >
          {tone === "danger" ? (
            <AlertTriangle size={20} />
          ) : (
            <Check size={20} />
          )}
        </div>
        <h2 className="dialog-title" id={titleId}>
          {title}
        </h2>
        <p className="confirm-message">{message}</p>
        {children}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <footer className="dialog-footer">
        <button
          type="button"
          className="btn btn--secondary"
          onClick={onCancel}
          disabled={busy}
          data-autofocus
        >
          Cancel
        </button>
        <button
          type="button"
          className={tone === "danger" ? "btn btn--danger" : "btn btn--primary"}
          onClick={handleConfirm}
          disabled={busy}
          data-cy="confirm"
        >
          {busy ? "Working…" : confirmLabel}
        </button>
      </footer>
    </Overlay>
  );
}
