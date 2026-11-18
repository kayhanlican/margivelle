import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";

const NOTICE_ICONS = {
  success: CheckCircle2,
  error: TriangleAlert,
  info: Info,
};

// Inline message after an action.  onDismiss adds a close button.
export function Notice({ tone = "info", children, onDismiss }) {
  const Icon = NOTICE_ICONS[tone];
  return (
    <div
      className={`notice notice--${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon size={16} aria-hidden="true" />
      <div className="notice-body">{children}</div>
      {onDismiss && (
        <button
          type="button"
          className="btn btn--ghost btn--icon btn--sm"
          onClick={onDismiss}
          aria-label="Dismiss"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="empty">
      {Icon && (
        <div className="empty-mark" aria-hidden="true">
          <Icon size={20} />
        </div>
      )}
      <h3 className="empty-title">{title}</h3>
      {children && <p className="empty-text">{children}</p>}
      {action}
    </div>
  );
}

// Placeholder rows while a list loads.
export function LoadingRows({ rows = 3 }) {
  return (
    <div className="skeleton-stack" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <span
          key={index}
          className="skeleton"
          style={{ width: `${90 - index * 15}%` }}
        />
      ))}
    </div>
  );
}

// Whole-page message for loading failures and missing pages.
export function PageState({ icon: Icon, title, children, action }) {
  return (
    <div className="page-state">
      {Icon && (
        <div className="empty-mark" aria-hidden="true">
          <Icon size={20} />
        </div>
      )}
      <h1>{title}</h1>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
