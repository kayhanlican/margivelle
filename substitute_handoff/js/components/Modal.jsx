import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

// Overlay shared by every dialog: a full-screen backdrop rendered at the end
// of <body> (so no parent layout can affect it), Escape to close, and focus
// on the dialog.  busy blocks closing while a request is running.
export function Overlay({ onClose, busy, className, role, label, children }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !busy) onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  return createPortal(
    <div className="classroom-modal-backdrop" role="presentation">
      <section
        className={`classroom-modal ${className}`}
        role={role}
        aria-modal="true"
        aria-label={label}
        data-cy="dialog"
      >
        {children}
      </section>
    </div>,
    document.body,
  );
}

// Dialog with a title bar and close button.
export default function Modal({
  title,
  onClose,
  busy = false,
  className = "",
  children,
}) {
  return (
    <Overlay
      onClose={onClose}
      busy={busy}
      className={className}
      role="dialog"
      label={title}
    >
      <div className="classroom-modal-header">
        <h2>{title}</h2>
        <button
          type="button"
          className="classroom-icon-button"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </Overlay>
  );
}
