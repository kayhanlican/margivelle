import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Clock,
  DoorClosed,
  HeartHandshake,
  Eye,
  LayoutGrid,
  MessageSquareText,
  MoreHorizontal,
  Pencil,
  School,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";

import { apiRequest, useApiData } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import {
  EmptyState,
  LoadingRows,
  PageState,
} from "../../components/Feedback.jsx";
import ItemEditor from "../../components/ItemEditor.jsx";
import Menu from "../../components/Menu.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import SignedIn from "../../components/SignedIn.jsx";
import { formatDate, localDateKey } from "../../dates.js";
import { TodaysMeeting, WeekTable } from "../../components/ClassSchedule.jsx";
import { periodsLabel } from "../../schedule.js";
import {
  LessonPlanList,
  NeedTags,
  NoteList,
  NotShared,
  StudentRoster,
} from "./ContentSections.jsx";
import { needsSupport } from "./students.js";
import { ReportList, reportName } from "./Reports.jsx";
import { StudentDialog } from "./StudentCards.jsx";
import SeatingChartEditor from "./SeatingChartEditor.jsx";
import SeatingChartSection from "./SeatingChartSection.jsx";

// One entry per kind of item inside a class: its API path, id field, the
// detail key that holds its list, and how to name one item in a dialog.
const KINDS = {
  lesson: {
    path: "lesson-plans",
    idKey: "lesson_plan_id",
    listKey: "lesson_plans",
    label: "lesson plan",
    nameOf: (item) => item.title,
  },
  note: {
    path: "notes",
    idKey: "note_id",
    listKey: "notes",
    label: "classroom note",
    nameOf: (item) => item.title,
  },
  student: {
    path: "students",
    idKey: "student_id",
    listKey: "students",
    label: "student",
    nameOf: (item) => item.fullname,
  },
  chart: {
    path: "seating-charts",
    idKey: "seating_chart_id",
    listKey: "seating_charts",
    label: "seating chart",
    nameOf: (item) => item.name,
  },
  report: {
    path: "reports",
    idKey: "report_id",
    listKey: "reports",
    label: "report",
    nameOf: reportName,
  },
};

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "lesson", label: "Lesson plans" },
  { id: "note", label: "Notes" },
  { id: "student", label: "Roster" },
  { id: "chart", label: "Seating" },
  { id: "report", label: "Reports" },
];

export default function ClassroomPage() {
  return <SignedIn>{(user) => <Classroom user={user} />}</SignedIn>;
}

function Classroom({ user }) {
  const navigate = useNavigate();
  const { classUuid } = useParams();
  const baseUrl = `/api/v1/classes/${classUuid}`;
  const { data, error, reload } = useApiData(baseUrl);

  const [tab, setTab] = useState("overview");
  const [selectedChartId, setSelectedChartId] = useState(null);
  // editing: {kind, item}; item is null when adding.  kind "classroom"
  // edits the class itself.
  const [editing, setEditing] = useState(null);
  // deleting: {kind, item}; kind "classroom" deletes the class.
  const [deleting, setDeleting] = useState(null);
  // The student whose details are open (from a card or a seat).
  const [viewingId, setViewingId] = useState(null);

  const backLabel = user.role === "teacher" ? "Classes" : "Classrooms";

  if (error && !data) {
    return (
      <PageState
        icon={DoorClosed}
        title="This class isn't available"
        action={
          <Link className="btn btn--secondary" to="/dashboard">
            Back to {backLabel.toLowerCase()}
          </Link>
        }
      >
        It may have been deleted, or your access may have ended.
      </PageState>
    );
  }
  if (!data) return <LoadingRows rows={5} />;

  const classroom = data.class;
  const canEdit = data.can_edit;
  // The teacher reads substitute reports; a substitute writes them.
  const isTeacher = canEdit;
  const unreadReports = isTeacher
    ? data.reports.filter((report) => !report.read)
    : [];
  const listOf = (kind) => data[KINDS[kind].listKey];
  const viewing = data.students?.find(
    (student) => student.student_id === viewingId,
  );
  const isShared = (kind) => listOf(kind) !== undefined;
  const visibleTabs = TABS.filter(
    ({ id }) => id === "overview" || isShared(id),
  );

  // Opening the reports marks them read for the teacher.  The list keeps
  // its "New" marks until the next load, so they can still be told apart.
  function openTab(id) {
    setTab(id);
    if (id === "report" && unreadReports.length > 0) {
      apiRequest(`${baseUrl}/reports/read`, { method: "POST" }).catch(() => {});
    }
  }

  function itemUrl(kind, item) {
    const { path, idKey } = KINDS[kind];
    return item ? `${baseUrl}/${path}/${item[idKey]}` : `${baseUrl}/${path}`;
  }

  async function save(payload) {
    const { kind, item } = editing;
    const url = kind === "classroom" ? baseUrl : itemUrl(kind, item);
    const method = kind === "classroom" || item ? "PATCH" : "POST";
    const saved = await apiRequest(url, { method, body: payload });
    if (kind === "chart") setSelectedChartId(saved.seating_chart_id);
    // A substitute sees the report they just sent.
    if (kind === "report") setTab("report");
    setEditing(null);
    reload();
  }

  async function confirmDelete() {
    const { kind, item } = deleting;
    if (kind === "classroom") {
      await apiRequest(baseUrl, { method: "DELETE" });
      navigate("/dashboard");
      return;
    }
    await apiRequest(itemUrl(kind, item), { method: "DELETE" });
    setDeleting(null);
    reload();
  }

  // Props shared by every content list.
  const listProps = (kind) => ({
    canEdit,
    onAdd: () => setEditing({ kind, item: null }),
    onEdit: (item) => setEditing({ kind, item }),
    onDelete: (item) => setDeleting({ kind, item }),
  });

  const eyebrow = [periodsLabel(classroom.meetings), classroom.room]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <PageHeader
        back={{ to: "/dashboard", label: backLabel }}
        eyebrow={eyebrow || "Class"}
        title={<span data-cy="class-name">{classroom.name}</span>}
        meta={
          <>
            <span>
              <UserRound size={14} /> {classroom.teacher_name}
            </span>
            <span>
              <School size={14} /> {classroom.school_name}
            </span>
            <span data-cy="class-schedule">
              <Clock size={14} /> <TodaysMeeting classroom={classroom} />
            </span>
            {!canEdit && (
              <span className="tag tag--accent">
                <Eye size={12} /> Read-only access
              </span>
            )}
          </>
        }
        actions={
          canEdit && (
            <>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() =>
                  setEditing({ kind: "classroom", item: classroom })
                }
              >
                <Pencil size={15} /> Edit details
              </button>
              <Menu
                label="More class actions"
                buttonClass="btn btn--secondary btn--icon"
                buttonContent={<MoreHorizontal size={17} />}
              >
                {(close) => (
                  <button
                    type="button"
                    className="menu-item menu-item--danger"
                    onClick={() => {
                      close();
                      setDeleting({ kind: "classroom", item: classroom });
                    }}
                  >
                    <Trash2 size={15} /> Delete class
                  </button>
                )}
              </Menu>
            </>
          )
        }
      />

      <div className="tabs" role="tablist" aria-label="Class sections">
        {visibleTabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls="class-panel"
            className="tab"
            onClick={() => openTab(id)}
            data-cy={`tab-${id}`}
          >
            {label}
            {id !== "overview" && (
              <span className="tab-count">{listOf(id).length}</span>
            )}
          </button>
        ))}
      </div>

      <div
        id="class-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="tab-panel"
      >
        {tab === "overview" && (
          <Overview
            classroom={classroom}
            data={data}
            isShared={isShared}
            onOpen={openTab}
            isTeacher={isTeacher}
            unreadReports={unreadReports}
            onWriteReport={() => setEditing({ kind: "report", item: null })}
          />
        )}
        {tab === "lesson" &&
          (isShared("lesson") ? (
            <LessonPlanList
              plans={data.lesson_plans}
              classroom={classroom}
              {...listProps("lesson")}
            />
          ) : (
            <NotShared />
          ))}
        {tab === "note" &&
          (isShared("note") ? (
            <NoteList notes={data.notes} {...listProps("note")} />
          ) : (
            <NotShared />
          ))}
        {tab === "student" &&
          (isShared("student") ? (
            <StudentRoster
              students={data.students}
              {...listProps("student")}
              onOpen={(student) => setViewingId(student.student_id)}
            />
          ) : (
            <NotShared />
          ))}
        {tab === "report" && (
          <ReportList
            reports={data.reports}
            isTeacher={isTeacher}
            teacherName={classroom.teacher_name}
            {...listProps("report")}
          />
        )}
        {tab === "chart" &&
          (isShared("chart") ? (
            <SeatingChartSection
              charts={data.seating_charts}
              students={data.students ?? []}
              onOpenStudent={setViewingId}
              selectedChartId={selectedChartId}
              onSelect={setSelectedChartId}
              {...listProps("chart")}
            />
          ) : (
            <NotShared />
          ))}
      </div>

      {viewing && (
        <StudentDialog
          student={viewing}
          charts={data.seating_charts}
          canEdit={canEdit}
          onClose={() => setViewingId(null)}
          onEdit={() => {
            setViewingId(null);
            setEditing({ kind: "student", item: viewing });
          }}
          onDelete={() => {
            setViewingId(null);
            setDeleting({ kind: "student", item: viewing });
          }}
        />
      )}
      {editing?.kind === "chart" && (
        <SeatingChartEditor
          chart={editing.item}
          students={data.students ?? []}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      )}
      {editing && editing.kind !== "chart" && (
        <ItemEditor
          kind={editing.kind}
          item={editing.item}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={
            deleting.kind === "classroom"
              ? `Delete ${classroom.name}?`
              : `Delete this ${KINDS[deleting.kind].label}?`
          }
          message={
            deleting.kind === "classroom"
              ? "Its lesson plans, notes, roster, and seating charts are deleted too, and access codes stop covering it. This can't be undone."
              : `“${KINDS[deleting.kind].nameOf(deleting.item)}” will be deleted. This can't be undone.`
          }
          confirmLabel={
            deleting.kind === "classroom" ? "Delete class" : "Delete"
          }
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </>
  );
}

// The lesson plan for today, or the next one, or the most recent one.
function featuredPlan(plans) {
  const today = localDateKey();
  const todays = plans.find((plan) => plan.lesson_date === today);
  if (todays) return { plan: todays, label: "Today" };
  const next = plans.find((plan) => plan.lesson_date > today);
  if (next) return { plan: next, label: "Next" };
  if (plans.length > 0) {
    return { plan: plans[plans.length - 1], label: "Most recent" };
  }
  return null;
}

const OVERVIEW_ROWS = [
  { id: "lesson", label: "Lesson plans", icon: BookOpen },
  { id: "note", label: "Classroom notes", icon: ClipboardList },
  { id: "student", label: "Students", icon: Users },
  { id: "chart", label: "Seating charts", icon: LayoutGrid },
  { id: "report", label: "Substitute reports", icon: MessageSquareText },
];

// What a substitute needs first: the day's plan, key notes, a way to report
// back, and what else is available.  The teacher sees new reports first.
function Overview({
  classroom,
  data,
  isShared,
  onOpen,
  isTeacher,
  unreadReports,
  onWriteReport,
}) {
  const featured = isShared("lesson") ? featuredPlan(data.lesson_plans) : null;
  const notes = data.notes ?? [];
  const supported = (data.students ?? []).filter(needsSupport);

  return (
    <div className="overview">
      <div className="overview-main">
        {isTeacher && unreadReports.length > 0 && (
          <section className="overview-block" aria-label="New reports">
            <span className="eyebrow">New from your substitute</span>
            <ul className="overview-notes" data-cy="new-reports">
              {unreadReports.slice(0, 2).map((report) => (
                <li key={report.report_id}>
                  <h3 className="entry-title">
                    {formatDate(report.report_date)} · {report.author_name}
                  </h3>
                  <p className="prose clamp">{report.summary}</p>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="link-button"
              onClick={() => onOpen("report")}
              data-cy="read-reports"
            >
              Read{" "}
              {unreadReports.length === 1
                ? "the report"
                : `all ${unreadReports.length} new reports`}{" "}
              <ArrowRight size={14} />
            </button>
          </section>
        )}
        {!isTeacher && (
          <section className="report-callout" aria-label="Report back">
            <p>
              <strong>End of class?</strong> Tell {data.class.teacher_name} how
              it went.
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={onWriteReport}
              data-cy="write-report"
            >
              <MessageSquareText size={16} /> Write report
            </button>
          </section>
        )}
        {supported.length > 0 && (
          <section
            className="overview-block support-block"
            aria-label="Students who need support"
            data-cy="support-overview"
          >
            <span className="eyebrow">
              <HeartHandshake size={14} aria-hidden="true" /> Students who need
              support
            </span>
            <ul className="support-list">
              {supported.map((student) => (
                <li key={student.student_id}>
                  <div className="support-list-head">
                    <h3 className="entry-title">{student.fullname}</h3>
                    <NeedTags needs={student.support_needs} />
                  </div>
                  {student.support_note && (
                    <p className="prose">{student.support_note}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="overview-block" aria-label="Lesson plan">
          <span className="eyebrow">Lesson plan</span>
          {!isShared("lesson") && (
            <p className="muted">Lesson plans weren&apos;t shared with you.</p>
          )}
          {isShared("lesson") && !featured && (
            <EmptyState icon={BookOpen} title="No lesson plans yet" />
          )}
          {featured && featured.label !== "Today" && (
            <p className="muted" data-cy="no-plan-today">
              No lesson plan for today. Here is the{" "}
              {featured.label === "Next" ? "next" : "most recent"} one.
            </p>
          )}
          {featured && (
            <article className="feature" data-cy="featured-plan">
              <div className="feature-meta">
                <span
                  className={
                    featured.label === "Today" ? "tag tag--accent" : "tag"
                  }
                >
                  {featured.label}
                </span>
                <span className="muted">
                  {formatDate(featured.plan.lesson_date)}
                </span>
              </div>
              <h2 className="feature-title">{featured.plan.title}</h2>
              <p className="prose">{featured.plan.content}</p>
              <button
                type="button"
                className="link-button"
                onClick={() => onOpen("lesson")}
              >
                All lesson plans <ArrowRight size={14} />
              </button>
            </article>
          )}
        </section>

        {isShared("note") && notes.length > 0 && (
          <section className="overview-block" aria-label="Notes">
            <span className="eyebrow">From the teacher&apos;s notes</span>
            <ul className="overview-notes">
              {notes.slice(0, 3).map((note) => (
                <li key={note.note_id}>
                  <h3 className="entry-title">{note.title}</h3>
                  <p className="prose clamp">{note.content}</p>
                </li>
              ))}
            </ul>
            {notes.length > 3 && (
              <button
                type="button"
                className="link-button"
                onClick={() => onOpen("note")}
              >
                All {notes.length} notes <ArrowRight size={14} />
              </button>
            )}
          </section>
        )}
      </div>

      <aside className="overview-side" aria-label="In this class">
        <span className="eyebrow">In this class</span>
        <ul className="ledger overview-index">
          {OVERVIEW_ROWS.map(({ id, label, icon: Icon }) => (
            <li key={id}>
              {isShared(id) ? (
                <button
                  type="button"
                  className="ledger-link overview-index-row"
                  onClick={() => onOpen(id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{label}</span>
                  <span className="overview-index-count">
                    {data[KINDS[id].listKey].length}
                  </span>
                </button>
              ) : (
                <span className="overview-index-row overview-index-row--off">
                  <Icon size={16} aria-hidden="true" />
                  <span>{label}</span>
                  <span className="overview-index-count">Not shared</span>
                </span>
              )}
            </li>
          ))}
        </ul>
        {classroom.meetings.length > 0 && (
          <>
            <span className="eyebrow overview-side-title">When it meets</span>
            <WeekTable classroom={classroom} />
          </>
        )}
      </aside>
    </div>
  );
}
