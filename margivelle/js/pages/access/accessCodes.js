import { periodsLabel } from "../../schedule.js";

// Access-code statuses, as computed by the server.
const STATUS_LABELS = {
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

// Final states are shown as ink stamps (see motifs.css).
const STAMPED = new Set(["revoked", "expired"]);

export function Status({ status, label }) {
  const stamp = STAMPED.has(status) ? " status--stamp" : "";
  return (
    <span className={`status status--${status}${stamp}`}>
      {label ?? STATUS_LABELS[status]}
    </span>
  );
}

// A class as it appears among several: the periods tell apart sections of
// the same course ("Mathematics 7 · Period 1").  Matches class_label() in
// margivelle/api/access_codes.py.
export function classLabel(classroom) {
  const periods = periodsLabel(classroom.meetings);
  return periods ? `${classroom.name} · ${periods}` : classroom.name;
}

export function classList(classes) {
  return classes.map(classLabel).join(", ");
}

// The classes a code covers.
export function classNames(code) {
  return classList(code.classes) || "No classes (deleted)";
}
