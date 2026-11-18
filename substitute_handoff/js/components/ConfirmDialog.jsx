import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";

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

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !busy) onCancel();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onCancel]);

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
    <div className="classroom-modal-backdrop" role="presentation">
      <section
        className="classroom-modal classroom-confirm-modal"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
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
          >
            <Trash2 size={16} />
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
