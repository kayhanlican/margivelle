import { useEffect } from "react";
import { X } from "lucide-react";

// Dialog shell shared by every editor: backdrop, title, close button, and
// Escape to close.  busy disables closing while a request is running.
export default function Modal({
  title,
  onClose,
  busy = false,
  className = "",
  children,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !busy) onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [busy, onClose]);

  return (
    <div className="classroom-modal-backdrop" role="presentation">
      <section
        className={`classroom-modal ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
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
      </section>
    </div>
  );
}
