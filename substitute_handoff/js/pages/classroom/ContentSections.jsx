import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";

import { formatDate } from "../../dates.js";

// The list views of a classroom's content.  canEdit shows the add, edit, and
// delete buttons; the parent opens the editors (onAdd, onEdit, onDelete).

export function SectionHeading({
  title,
  description,
  canEdit,
  addLabel,
  onAdd,
}) {
  return (
    <div className="classroom-section-heading classroom-heading-with-actions">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {canEdit && (
        <button
          type="button"
          className="classroom-primary-button"
          onClick={onAdd}
          data-cy="add-item"
        >
          <Plus size={17} /> {addLabel}
        </button>
      )}
    </div>
  );
}

export function ItemActions({ onEdit, onDelete }) {
  return (
    <div className="classroom-inline-actions">
      <button
        type="button"
        className="classroom-action-button"
        onClick={onEdit}
      >
        <Pencil size={15} /> Edit
      </button>
      <button
        type="button"
        className="classroom-danger-button"
        onClick={onDelete}
      >
        <Trash2 size={15} /> Delete
      </button>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="classroom-empty">
      <Icon size={32} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

export function NotShared() {
  return (
    <EmptyState
      icon={Lock}
      title="Not shared by the teacher"
      text="The teacher did not share this information with your access code."
    />
  );
}

function ContentCard({ icon: Icon, item, date, canEdit, onEdit, onDelete }) {
  return (
    <article className="classroom-content-card" data-cy="content-card">
      <div className="classroom-card-top">
        <div className="classroom-card-icon">
          <Icon size={22} />
        </div>
        {date && (
          <span className="classroom-date">
            <CalendarDays size={16} /> {formatDate(date)}
          </span>
        )}
      </div>
      <h3>{item.title}</h3>
      <p className="classroom-card-body">{item.content}</p>
      {canEdit && (
        <ItemActions
          onEdit={() => onEdit(item)}
          onDelete={() => onDelete(item)}
        />
      )}
    </article>
  );
}

export function LessonPlanList({ plans, canEdit, onAdd, onEdit, onDelete }) {
  return (
    <>
      <SectionHeading
        title="Lesson Plans"
        description="Daily lessons, instructions, and classroom activities."
        canEdit={canEdit}
        addLabel="Add Lesson Plan"
        onAdd={onAdd}
      />
      {plans.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No lesson plans yet"
          text="Lesson plans will appear here when added by the teacher."
        />
      ) : (
        <div className="classroom-content-list">
          {plans.map((plan) => (
            <ContentCard
              key={plan.lesson_plan_id}
              icon={BookOpen}
              item={plan}
              date={plan.lesson_date}
              canEdit={canEdit}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </>
  );
}

export function NoteList({ notes, canEdit, onAdd, onEdit, onDelete }) {
  return (
    <>
      <SectionHeading
        title="Classroom Notes"
        description="Important instructions and classroom expectations."
        canEdit={canEdit}
        addLabel="Add Note"
        onAdd={onAdd}
      />
      {notes.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No classroom notes yet"
          text="Notes will appear here when added by the teacher."
        />
      ) : (
        <div className="classroom-content-list">
          {notes.map((note) => (
            <ContentCard
              key={note.note_id}
              icon={ClipboardList}
              item={note}
              canEdit={canEdit}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </>
  );
}

export function StudentRoster({ students, canEdit, onAdd, onEdit, onDelete }) {
  return (
    <>
      <SectionHeading
        title="Student Roster"
        description={`${students.length} students in this classroom.`}
        canEdit={canEdit}
        addLabel="Add Student"
        onAdd={onAdd}
      />
      {students.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No students yet"
          text="Students will appear here when added to the class."
        />
      ) : (
        <div className="classroom-roster">
          {students.map((student, index) => (
            <div className="classroom-student-row" key={student.student_id}>
              <div className="classroom-student-avatar">
                <Users size={19} />
              </div>
              <div className="classroom-student-info">
                <strong>{student.fullname}</strong>
                <span>Student</span>
              </div>
              {canEdit && (
                <ItemActions
                  onEdit={() => onEdit(student)}
                  onDelete={() => onDelete(student)}
                />
              )}
              <span className="classroom-student-number">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
