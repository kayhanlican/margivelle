import { useEffect, useRef, useState } from "react";

// Button that opens a small floating panel.  The panel closes on outside
// click, Escape, or when an item calls close().  children(close) renders the
// items.
export default function Menu({ label, buttonClass, buttonContent, children }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handlePointer(event) {
      if (!menuRef.current.contains(event.target)) setOpen(false);
    }
    function handleKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div className="menu" ref={menuRef}>
      <button
        type="button"
        className={buttonClass}
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {buttonContent}
      </button>
      {open && (
        <div className="menu-panel">{children(() => setOpen(false))}</div>
      )}
    </div>
  );
}
