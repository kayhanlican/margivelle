import { useState } from "react";
import {
  BookOpen,
  CalendarClock,
  CalendarX,
  ClipboardList,
  HeartHandshake,
  History,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";

import { EmptyState } from "../../components/Feedback.jsx";
import { dateParts, formatLongDate, localDateKey } from "../../dates.js";
import { meetsOn, weekdayOf } from "../../schedule.js";
import { StudentCard } from "./StudentCards.jsx";
import { needLabel, needsSupport } from "./students.js";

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

// onEdit is optional: without it only the delete button shows.
export function ItemActions({ name, onEdit, onDelete }) {
  return (
    <div className="item-actions">
      {onEdit && (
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
      )}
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

// Plans grouped into days, in the order given.
function groupByDay(plans) {
  const days = [];
  for (const plan of plans) {
    const last = days[days.length - 1];
    if (last?.date === plan.lesson_date) last.plans.push(plan);
    else days.push({ date: plan.lesson_date, plans: [plan] });
  }
  return days;
}

function PlanEntry({ plan, canEdit, onEdit, onDelete }) {
  return (
    <article className="entry" data-cy="content-card">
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
  );
}

function PlanDays({ plans, ...actions }) {
  return (
    <ol className="plan-days">
      {groupByDay(plans).map(({ date, plans: dayPlans }) => {
        const parts = dateParts(date);
        return (
          <li className="plan-day" key={date} data-cy="plan-day">
            <div className="plan-date">
              <span className="plan-date-weekday">{parts.weekday}</span>
              <span className="plan-date-day">{parts.day}</span>
              <span className="plan-date-month">
                {parts.month} {parts.year}
              </span>
            </div>
            <div className="plan-entries">
              {dayPlans.map((plan) => (
                <PlanEntry key={plan.lesson_plan_id} plan={plan} {...actions} />
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// Today's plan first, always: either the plan, or a clear "none for today"
// so a substitute knows they are in the right place.  Below it, the other
// plans split into Coming up (soonest first) and Past (latest first), with
// a large switch between the two.
export function LessonPlanList({
  plans,
  classroom,
  canEdit,
  onAdd,
  onEdit,
  onDelete,
}) {
  const today = localDateKey();
  const todays = plans.filter((plan) => plan.lesson_date === today);
  const upcoming = plans.filter((plan) => plan.lesson_date > today);
  const past = plans.filter((plan) => plan.lesson_date < today).reverse();
  const [view, setView] = useState("upcoming");
  const actions = { canEdit, onEdit, onDelete };
  const todayLabel = formatLongDate(today);
  const next = upcoming[0];
  const teacherName = classroom.teacher_name;
  const meetsToday = meetsOn(classroom, today);

  return (
    <>
      {/* The tab already says "Lesson plans"; the page leads with today. */}
      <SectionHeader
        title="Today"
        description={todayLabel}
        action={
          canEdit && <AddButton label="Add lesson plan" onClick={onAdd} />
        }
      />

      <section
        className={
          todays.length > 0 ? "plan-today" : "plan-today plan-today--none"
        }
        aria-label="Today's lesson plan"
        data-cy="plan-today"
      >
        {todays.length > 0 ? (
          <div className="plan-entries">
            {todays.map((plan) => (
              <PlanEntry key={plan.lesson_plan_id} plan={plan} {...actions} />
            ))}
          </div>
        ) : (
          <div className="plan-today-empty">
            <CalendarX size={20} aria-hidden="true" />
            <div>
              <p className="plan-today-title">
                {meetsToday
                  ? "No lesson plan for today"
                  : `${classroom.name} doesn't meet on ${weekdayOf(today).long}s`}
              </p>
              <p className="muted">
                {!meetsToday
                  ? "There's no plan for today."
                  : canEdit
                    ? "You haven't added a plan for today."
                    : `${teacherName} hasn't added a plan for today. Check the classroom notes, or ask the front office.`}
                {next && (
                  <>
                    {" "}
                    The next plan is for{" "}
                    <strong>{formatLongDate(next.lesson_date)}</strong>.
                  </>
                )}
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={onAdd}
              >
                <Plus size={15} /> Add today&apos;s plan
              </button>
            )}
          </div>
        )}
      </section>

      <div
        className="plan-switch"
        role="radiogroup"
        aria-label="Which lesson plans"
      >
        {[
          {
            value: "upcoming",
            label: "Coming up",
            hint: "After today",
            icon: CalendarClock,
            count: upcoming.length,
          },
          {
            value: "past",
            label: "Past",
            hint: "Before today",
            icon: History,
            count: past.length,
          },
        ].map(({ value, label, hint, icon: Icon, count }) => (
          <button
            type="button"
            key={value}
            role="radio"
            aria-checked={view === value}
            className="plan-switch-option"
            onClick={() => setView(value)}
            data-cy={`option-${value}`}
          >
            <Icon size={20} aria-hidden="true" />
            <span className="plan-switch-text">
              <span className="plan-switch-label">
                {label} ({count})
              </span>
              <span className="plan-switch-hint">{hint}</span>
            </span>
          </button>
        ))}
      </div>

      {view === "upcoming" &&
        (upcoming.length > 0 ? (
          <PlanDays plans={upcoming} {...actions} />
        ) : (
          <EmptyState icon={BookOpen} title="No plans after today">
            {canEdit
              ? "Add plans for the days a substitute might cover."
              : "The teacher hasn't added plans for coming days."}{" "}
            {past.length > 0 && (
              <button
                type="button"
                className="link-button"
                onClick={() => setView("past")}
              >
                See past plans
              </button>
            )}
          </EmptyState>
        ))}
      {view === "past" &&
        (past.length > 0 ? (
          <PlanDays plans={past} {...actions} />
        ) : (
          <EmptyState icon={BookOpen} title="No past plans">
            Plans move here after their day.
          </EmptyState>
        ))}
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

// A student's support needs as tags.
export function NeedTags({ needs }) {
  if (needs.length === 0) return null;
  return (
    <span className="tag-list need-tags">
      {needs.map((need) => (
        <span className="tag tag--amber" key={need}>
          {needLabel(need)}
        </span>
      ))}
    </span>
  );
}

// The roster as cards; onOpen(student) shows a student's details.
export function StudentRoster({ students, canEdit, onAdd, onOpen }) {
  const [query, setQuery] = useState("");
  const [supportOnly, setSupportOnly] = useState(false);
  const search = query.trim().toLowerCase();
  const supportCount = students.filter(needsSupport).length;
  const shown = students.filter(
    (student) =>
      student.fullname.toLowerCase().includes(search) &&
      (!supportOnly || needsSupport(student)),
  );

  const count = `${students.length} ${students.length === 1 ? "student" : "students"} in this class`;
  const description =
    supportCount > 0
      ? `${count}; ${supportCount} ${supportCount === 1 ? "needs" : "need"} support.`
      : `${count}.`;

  return (
    <>
      <SectionHeader
        title="Roster"
        description={description}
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
          <div className="roster-tools">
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
            {supportCount > 0 && (
              <button
                type="button"
                className="chip"
                aria-pressed={supportOnly}
                onClick={() => setSupportOnly((value) => !value)}
                data-cy="support-filter"
              >
                <HeartHandshake size={14} aria-hidden="true" /> Needs support (
                {supportCount})
              </button>
            )}
          </div>
          {shown.length === 0 ? (
            <p className="muted roster-none">
              No student matches{query ? ` “${query}”` : ""}.
            </p>
          ) : (
            <ul className="student-grid">
              {shown.map((student, index) => (
                <StudentCard
                  key={student.student_id}
                  student={student}
                  number={index + 1}
                  onOpen={onOpen}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
