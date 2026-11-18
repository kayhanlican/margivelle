import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Open overlays, oldest first.  Only the topmost one answers Escape and Tab,
// so a dialog opened over another (such as the log-in dialog over an
// editor) never closes the one underneath.
const openOverlays = [];

// Full-screen layer for every dialog.  Rendered on <body> so no page layout
// can affect it.  Moves focus into the dialog, keeps Tab inside it, closes on
// Escape, locks page scrolling, and returns focus to the opener on close.
// busy blocks closing while a request is running.
export function Overlay({
  onClose,
  busy = false,
  role = "dialog",
  labelledBy,
  className = "",
  dismissOnBackdrop = false,
  children,
}) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);

  useEffect(() => {
    closeRef.current = onClose;
    busyRef.current = busy;
  }, [onClose, busy]);

  useEffect(() => {
    const opener = document.activeElement;
    const panel = panelRef.current;
    const token = {};
    openOverlays.push(token);
    document.body.classList.add("has-dialog");

    const preferred =
      panel.querySelector("[data-autofocus]") ??
      [...panel.querySelectorAll(FOCUSABLE)].find(
        (element) => !element.hasAttribute("data-dialog-close"),
      );
    (preferred ?? panel).focus();

    function handleKeyDown(event) {
      if (openOverlays[openOverlays.length - 1] !== token) return;
      if (event.key === "Escape" && !busyRef.current) {
        event.stopPropagation();
        closeRef.current();
      }
      if (event.key !== "Tab") return;
      const items = [...panel.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      openOverlays.splice(openOverlays.indexOf(token), 1);
      if (openOverlays.length === 0) {
        document.body.classList.remove("has-dialog");
      }
      opener?.focus?.();
    };
  }, []);

  function handleBackdrop(event) {
    if (dismissOnBackdrop && event.target === event.currentTarget && !busy) {
      onClose();
    }
  }

  return createPortal(
    // The backdrop is not focusable; Escape is the keyboard way to close.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="dialog-backdrop" onMouseDown={handleBackdrop}>
      <section
        ref={panelRef}
        className={`dialog ${className}`}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        data-cy="dialog"
      >
        {children}
      </section>
    </div>,
    document.body,
  );
}

// Dialog with a title, optional description, scrolling body, and a footer
// for actions.  Put a <form> around body and footer by passing onSubmit.
export default function Dialog({
  title,
  description,
  onClose,
  busy = false,
  size = "",
  onSubmit,
  footer,
  children,
}) {
  const titleId = useId();
  const Body = onSubmit ? "form" : "div";

  return (
    <Overlay
      onClose={onClose}
      busy={busy}
      labelledBy={titleId}
      className={size ? `dialog--${size}` : ""}
    >
      <header className="dialog-header">
        <div>
          <h2 className="dialog-title" id={titleId}>
            {title}
          </h2>
          {description && <p className="dialog-description">{description}</p>}
        </div>
        <button
          type="button"
          className="btn btn--ghost btn--icon btn--sm"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
          data-dialog-close
        >
          <X size={18} />
        </button>
      </header>
      <Body onSubmit={onSubmit} style={{ display: "contents" }}>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-footer">{footer}</footer>}
      </Body>
    </Overlay>
  );
}
