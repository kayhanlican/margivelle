import { useState } from "react";
import { Trash2 } from "lucide-react";

import { Overlay } from "./Modal.jsx";

// Asks before a destructive action.  onConfirm() returns a promise; its
// error message is shown in the dialog.
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  onCancel,
  onConfirm,
}) {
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
      className="classroom-confirm-modal"
      role="alertdialog"
      label={title}
    >
      <div className="classroom-confirm-icon" aria-hidden="true">
        <Trash2 size={23} />
      </div>
      <h2>{title}</h2>
      <p>{message}</p>
      {error && (
        <p className="classroom-form-error" role="alert">
          {error}
        </p>
      )}
      <div className="classroom-confirm-actions">
        <button
          type="button"
          className="classroom-secondary-button"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </button>
        <button
          type="button"
          className="classroom-confirm-delete-button"
          onClick={handleConfirm}
          disabled={busy}
          data-cy="confirm"
        >
          <Trash2 size={16} />
          {busy ? "Working..." : confirmLabel}
        </button>
      </div>
    </Overlay>
  );
}
