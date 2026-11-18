// Access-code statuses, as computed by the server.
export const STATUS_LABELS = {
  unused: "Not used yet",
  scheduled: "Scheduled",
  active: "Active",
  expired: "Expired",
  revoked: "Revoked",
};

// Current codes can still give access; past codes never will again.
const CURRENT_STATUSES = ["unused", "scheduled", "active"];

export function isCurrent(code) {
  return CURRENT_STATUSES.includes(code.status);
}

export function Status({ status, label }) {
  return (
    <span className={`status status--${status}`}>
      {label ?? STATUS_LABELS[status]}
    </span>
  );
}

// Names of the classes a code covers.
export function classNames(code) {
  return (
    code.classes.map((classroom) => classroom.name).join(", ") ||
    "No classes (deleted)"
  );
}
