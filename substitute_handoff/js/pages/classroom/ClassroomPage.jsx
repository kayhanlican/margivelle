import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ClipboardList,
  Clock3,
  GraduationCap,
  LayoutGrid,
  MapPin,
  Pencil,
  RefreshCw,
  School,
  ShieldCheck,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";

import { apiRequest, useApiData } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import ItemEditor from "../../components/ItemEditor.jsx";
import {
  LessonPlanList,
  NoteList,
  NotShared,
  StudentRoster,
} from "./ContentSections.jsx";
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
};

const TABS = [
  { id: "overview", label: "Overview", icon: School },
  { id: "lesson", label: "Lesson Plans", icon: BookOpen },
  { id: "note", label: "Classroom Notes", icon: ClipboardList },
  { id: "student", label: "Students", title: "Student Roster", icon: Users },
  { id: "chart", label: "Seating Charts", icon: LayoutGrid },
];

const OVERVIEW_TEXT = {
  lesson: "Review upcoming lessons, activities, and instructions.",
  note: "Read classroom routines, expectations, and important information.",
  student: "Find the students in this classroom.",
  chart: "See where students sit and review classroom arrangements.",
};

export default function ClassroomPage() {
  const navigate = useNavigate();
  const { classUuid } = useParams();
  const baseUrl = `/api/v1/classes/${classUuid}`;
  const { data, error, reload } = useApiData(baseUrl);

  const [activeTab, setActiveTab] = useState("overview");
  const [selectedChartId, setSelectedChartId] = useState(null);
  // editing: {kind, item}; item is null when adding.  kind "classroom" edits
  // the class itself.
  const [editing, setEditing] = useState(null);
  // deleting: {kind, item}; kind "classroom" deletes the class.
  const [deleting, setDeleting] = useState(null);

  if (!data) {
    return (
      <div className="classroom-page">
        <div className="classroom-loading">
          {error ? (
            <School size={36} />
          ) : (
            <RefreshCw size={30} className="classroom-spin" />
          )}
          <h2>{error ? "Unable to open classroom" : "Loading classroom..."}</h2>
          {error && <p>{error}</p>}
          {error && (
            <button
              type="button"
              className="classroom-primary-button"
              onClick={() => navigate("/dashboard")}
            >
              <ArrowLeft size={18} /> Back to Dashboard
            </button>
          )}
        </div>
      </div>
    );
  }

  const classroom = data.class;
  const canEdit = data.can_edit;
  const listOf = (kind) => data[KINDS[kind].listKey];
  const isShared = (kind) => listOf(kind) !== undefined;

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

  return (
    <div className="classroom-page">
      <header className="classroom-header">
        <div className="classroom-header-inner">
          <button
            type="button"
            className="classroom-back"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft size={19} /> Back to Dashboard
          </button>
          <div className="classroom-brand">
            <GraduationCap size={25} /> <span>Substitute Handoff</span>
          </div>
        </div>
      </header>

      <main className="classroom-main">
        <section className="classroom-hero">
          <div className="classroom-hero-content">
            <span className="classroom-eyebrow">CLASSROOM WORKSPACE</span>
            <h1 data-cy="class-name">{classroom.name}</h1>
            <div className="classroom-hero-meta">
              <span>
                <School size={17} /> {classroom.school_name}
              </span>
              <span>
                <UserRound size={17} /> {classroom.teacher_name}
              </span>
              <span>
                <Clock3 size={17} /> Period {classroom.period ?? "—"}
              </span>
              <span>
                <MapPin size={17} /> {classroom.room || "Room not assigned"}
              </span>
            </div>
          </div>
          <div className="classroom-hero-actions">
            <div className="classroom-permission-badge">
              <ShieldCheck size={17} />
              {canEdit ? "Teacher Access" : "Read-Only Access"}
            </div>
            {canEdit && (
              <>
                <button
                  type="button"
                  className="classroom-action-button"
                  onClick={() =>
                    setEditing({ kind: "classroom", item: classroom })
                  }
                >
                  <Pencil size={17} /> Edit Class
                </button>
                <button
                  type="button"
                  className="classroom-danger-button"
                  onClick={() =>
                    setDeleting({ kind: "classroom", item: classroom })
                  }
                >
                  <Trash2 size={17} /> Delete Class
                </button>
              </>
            )}
            <button
              type="button"
              className="classroom-refresh-button"
              onClick={reload}
            >
              <RefreshCw size={17} /> Refresh
            </button>
          </div>
        </section>

        <section className="classroom-stats">
          {TABS.slice(1).map(({ id, label, icon: Icon }) => (
            <div className="classroom-stat-card" key={id}>
              <div className="classroom-stat-icon">
                <Icon size={23} />
              </div>
              <span>{label}</span>
              <strong>{isShared(id) ? listOf(id).length : "—"}</strong>
            </div>
          ))}
        </section>

        <nav className="classroom-tabs" aria-label="Classroom sections">
          {TABS.filter((tab) => tab.id === "overview" || isShared(tab.id)).map(
            ({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={
                  activeTab === id
                    ? "classroom-tab classroom-tab-active"
                    : "classroom-tab"
                }
                onClick={() => setActiveTab(id)}
                aria-current={activeTab === id ? "page" : undefined}
                data-cy={`tab-${id}`}
              >
                <Icon size={18} /> {label}
              </button>
            ),
          )}
        </nav>

        <section className="classroom-content">
          {activeTab === "overview" && (
            <>
              <div className="classroom-section-heading">
                <h2>Classroom Overview</h2>
                <p>Everything you need to know about this classroom.</p>
              </div>
              <div className="classroom-overview-grid">
                {TABS.slice(1).map(({ id, label, title, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className="classroom-overview-card"
                    onClick={() => setActiveTab(id)}
                    disabled={!isShared(id)}
                  >
                    <Icon size={27} />
                    <h3>{title ?? label}</h3>
                    <p>{OVERVIEW_TEXT[id]}</p>
                    <span>
                      {isShared(id) ? (
                        <>
                          View {listOf(id).length} <ArrowRight size={17} />
                        </>
                      ) : (
                        "Not shared by the teacher"
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {activeTab === "lesson" &&
            (isShared("lesson") ? (
              <LessonPlanList
                plans={data.lesson_plans}
                {...listProps("lesson")}
              />
            ) : (
              <NotShared />
            ))}
          {activeTab === "note" &&
            (isShared("note") ? (
              <NoteList notes={data.notes} {...listProps("note")} />
            ) : (
              <NotShared />
            ))}
          {activeTab === "student" &&
            (isShared("student") ? (
              <StudentRoster
                students={data.students}
                {...listProps("student")}
              />
            ) : (
              <NotShared />
            ))}
          {activeTab === "chart" &&
            (isShared("chart") ? (
              <SeatingChartSection
                charts={data.seating_charts}
                selectedChartId={selectedChartId}
                onSelect={setSelectedChartId}
                {...listProps("chart")}
              />
            ) : (
              <NotShared />
            ))}
        </section>
      </main>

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
              ? "Delete this class?"
              : `Delete ${KINDS[deleting.kind].label}?`
          }
          message={
            deleting.kind === "classroom"
              ? `“${classroom.name}” and all of its lesson plans, notes, students, and seating charts will be deleted. This cannot be undone.`
              : `Are you sure you want to delete “${KINDS[deleting.kind].nameOf(deleting.item)}”? This action cannot be undone.`
          }
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
