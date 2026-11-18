import { useState } from "react";
import {
  BookOpen,
  ClipboardList,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";

import { EmptyState } from "../../components/Feedback.jsx";
import { dateParts, localDateKey } from "../../dates.js";

// The list views of a classroom's content.  canEdit shows the add, edit, and
// delete controls; the page opens the editors (onAdd, onEdit, onDelete).

export function SectionHeader({ title, description, action }) {
  return (
    <div className="section-header">
      <div>
        <h2 className="section-title">{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function AddButton({ label, onClick }) {
  return (
    <button
      type="button"
      className="btn btn--primary"
      onClick={onClick}
      data-cy="add-item"
    >
      <Plus size={16} /> {label}
    </button>
  );
}

export function ItemActions({ name, onEdit, onDelete }) {
  return (
    <div className="item-actions">
      <button
        type="button"
        className="btn btn--ghost btn--icon btn--sm"
        onClick={onEdit}
        aria-label={`Edit ${name}`}
        title="Edit"
        data-cy="edit-item"
      >
        <Pencil size={15} />
      </button>
      <button
        type="button"
        className="btn btn--ghost btn--icon btn--sm item-actions-delete"
        onClick={onDelete}
        aria-label={`Delete ${name}`}
        title="Delete"
        data-cy="delete-item"
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export function NotShared() {
  return (
    <EmptyState icon={Lock} title="Not shared with you">
      The teacher didn&apos;t include this in your access code.
    </EmptyState>
  );
}

// Lesson plans grouped by date, oldest first, with today marked.
export function LessonPlanList({ plans, canEdit, onAdd, onEdit, onDelete }) {
  const today = localDateKey();
  const days = [];
  for (const plan of plans) {
    const last = days[days.length - 1];
    if (last?.date === plan.lesson_date) last.plans.push(plan);
    else days.push({ date: plan.lesson_date, plans: [plan] });
  }

  return (
    <>
      <SectionHeader
        title="Lesson plans"
        description="Daily lessons, activities, and instructions, by date."
        action={
          canEdit && <AddButton label="Add lesson plan" onClick={onAdd} />
        }
      />
      {plans.length === 0 ? (
        <EmptyState icon={BookOpen} title="No lesson plans yet">
          {canEdit
            ? "Add a plan for each day a substitute might cover."
            : "The teacher hasn't added any lesson plans."}
        </EmptyState>
      ) : (
        <ol className="plan-days">
          {days.map(({ date, plans: dayPlans }) => {
            const parts = dateParts(date);
            return (
              <li
                className={
                  date === today ? "plan-day plan-day--today" : "plan-day"
                }
                key={date}
              >
                <div className="plan-date">
                  <span className="plan-date-weekday">{parts.weekday}</span>
                  <span className="plan-date-day">{parts.day}</span>
                  <span className="plan-date-month">
                    {parts.month} {parts.year}
                  </span>
                  {date === today && (
                    <span className="tag tag--accent">Today</span>
                  )}
                </div>
                <div className="plan-entries">
                  {dayPlans.map((plan) => (
                    <article
                      className="entry"
                      key={plan.lesson_plan_id}
                      data-cy="content-card"
                    >
                      <header className="entry-header">
                        <h3 className="entry-title">{plan.title}</h3>
                        {canEdit && (
                          <ItemActions
                            name={plan.title}
                            onEdit={() => onEdit(plan)}
                            onDelete={() => onDelete(plan)}
                          />
                        )}
                      </header>
                      <p className="prose">{plan.content}</p>
                    </article>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

export function NoteList({ notes, canEdit, onAdd, onEdit, onDelete }) {
  return (
    <>
      <SectionHeader
        title="Classroom notes"
        description="Routines, expectations, and where to find things."
        action={canEdit && <AddButton label="Add note" onClick={onAdd} />}
      />
      {notes.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No classroom notes yet">
          {canEdit
            ? "Write down what a stranger to your room would need to know."
            : "The teacher hasn't added any notes."}
        </EmptyState>
      ) : (
        <div className="note-list">
          {notes.map((note) => (
            <article
              className="entry note"
              key={note.note_id}
              data-cy="content-card"
            >
              <header className="entry-header">
                <h3 className="entry-title">{note.title}</h3>
                {canEdit && (
                  <ItemActions
                    name={note.title}
                    onEdit={() => onEdit(note)}
                    onDelete={() => onDelete(note)}
                  />
                )}
              </header>
              <p className="prose">{note.content}</p>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

export function StudentRoster({ students, canEdit, onAdd, onEdit, onDelete }) {
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const shown = students.filter((student) =>
    student.fullname.toLowerCase().includes(search),
  );

  return (
    <>
      <SectionHeader
        title="Roster"
        description={`${students.length} ${students.length === 1 ? "student" : "students"} in this class.`}
        action={canEdit && <AddButton label="Add student" onClick={onAdd} />}
      />
      {students.length === 0 ? (
        <EmptyState icon={Users} title="No students yet">
          {canEdit
            ? "Add students to build the roster and seating charts."
            : "The teacher hasn't added any students."}
        </EmptyState>
      ) : (
        <>
          <div className="input-with-icon roster-search">
            <Search size={15} aria-hidden="true" />
            <label className="visually-hidden" htmlFor="roster-search">
              Find a student
            </label>
            <input
              id="roster-search"
              className="input"
              type="search"
              placeholder="Search students by name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {shown.length === 0 ? (
            <p className="muted roster-none">No student matches “{query}”.</p>
          ) : (
            <ol className="ledger roster">
              {shown.map((student) => (
                <li className="roster-row" key={student.student_id}>
                  <span className="roster-number mono">
                    {String(students.indexOf(student) + 1).padStart(2, "0")}
                  </span>
                  <span className="roster-name">{student.fullname}</span>
                  {canEdit && (
                    <ItemActions
                      name={student.fullname}
                      onEdit={() => onEdit(student)}
                      onDelete={() => onDelete(student)}
                    />
                  )}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </>
  );
}
