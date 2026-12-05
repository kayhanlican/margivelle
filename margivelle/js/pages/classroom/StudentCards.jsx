import { Pencil, Trash2 } from "lucide-react";

import Dialog from "../../components/Dialog.jsx";
import { hueFor, initials, needIcon, needLabel } from "./students.js";

// The roster as cards, and the dialog a card opens.  Every card has the same
// shape: a count number, the student's monogram and name, and an icon for
// each support need (icons are kept for support needs only), and the first
// two lines of the student's note.  Only the regular note shows; support
// details stay in the dialog, with the teacher's edit and remove actions.
// Cards are all one size: the name and note each have fixed room.

export function Monogram({ fullname, size = "md" }) {
  return (
    <span
      className={`monogram monogram--${size}`}
      style={{ "--hue": hueFor(fullname) }}
      aria-hidden="true"
    >
      {initials(fullname)}
    </span>
  );
}

function NeedIcons({ needs }) {
  return (
    <span className="need-icons">
      {needs.map((need) => {
        const Icon = needIcon(need);
        return (
          <span className="need-icon" key={need} title={needLabel(need)}>
            <Icon size={14} aria-hidden="true" />
          </span>
        );
      })}
    </span>
  );
}

// The small number is the card's place in the list, so the teacher can count.
export function StudentCard({ student, number, onOpen }) {
  const needs = student.support_needs.map(needLabel).join(", ");
  const hasNote = Boolean(student.note);
  const label = [student.fullname, needs && `needs: ${needs}`]
    .filter(Boolean)
    .join(", ");
  return (
    <li>
      <button
        type="button"
        className="student-card"
        onClick={() => onOpen(student)}
        aria-label={`${label}. Show details`}
        data-cy="student-card"
      >
        <span className="student-card-count" aria-hidden="true">
          {number}
        </span>
        <Monogram fullname={student.fullname} />
        <span className="student-card-text">
          <span className="student-card-name">{student.fullname}</span>
          {student.support_needs.length > 0 && (
            <NeedIcons needs={student.support_needs} />
          )}
        </span>
        <span
          className={
            hasNote
              ? "student-card-note"
              : "student-card-note student-card-note--none"
          }
          data-cy="student-card-note"
        >
          {hasNote ? student.note : "No note"}
        </span>
      </button>
    </li>
  );
}

// Where the student sits, in every chart the viewer can see.
function seatsOf(student, charts) {
  const seats = [];
  for (const chart of charts) {
    const seat = chart.assignments.find(
      (assignment) => assignment.student_id === student.student_id,
    );
    if (seat) {
      seats.push(
        `Row ${seat.row}, seat ${seat.column}${charts.length > 1 ? ` (${chart.name})` : ""}`,
      );
    }
  }
  return seats;
}

export function StudentDialog({
  student,
  charts,
  canEdit,
  onEdit,
  onDelete,
  onClose,
}) {
  const seats = charts ? seatsOf(student, charts) : [];
  const meta = seats.join(" · ") || undefined;

  return (
    <Dialog
      title={student.fullname}
      description={meta}
      onClose={onClose}
      footer={
        <>
          {canEdit && (
            <button
              type="button"
              className="btn btn--ghost student-dialog-remove"
              onClick={onDelete}
              data-cy="student-remove"
            >
              <Trash2 size={15} /> Remove
            </button>
          )}
          <span className="student-dialog-spacer" />
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
          {canEdit && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={onEdit}
              data-cy="student-edit"
            >
              <Pencil size={15} /> Edit
            </button>
          )}
        </>
      }
    >
      <div className="student-dialog" data-cy="student-dialog">
        <div className="student-dialog-hero">
          <Monogram fullname={student.fullname} size="lg" />
          {student.note ? (
            <p className="prose">{student.note}</p>
          ) : (
            <p className="muted">
              {canEdit
                ? "No notes yet. Use Edit to add some."
                : "The teacher hasn't added notes for this student."}
            </p>
          )}
        </div>

        {(student.support_needs.length > 0 || student.support_note) && (
          <section className="student-dialog-part">
            <h3 className="report-part-label">Support</h3>
            {student.support_needs.length > 0 && (
              <ul className="need-list">
                {student.support_needs.map((need) => {
                  const Icon = needIcon(need);
                  return (
                    <li key={need}>
                      <span className="need-icon need-icon--lg">
                        <Icon size={16} aria-hidden="true" />
                      </span>
                      {needLabel(need)}
                    </li>
                  );
                })}
              </ul>
            )}
            {student.support_note && (
              <p className="prose">{student.support_note}</p>
            )}
          </section>
        )}
      </div>
    </Dialog>
  );
}
