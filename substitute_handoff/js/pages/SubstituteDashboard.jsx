import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  KeyRound,
  LayoutDashboard,
  RefreshCw,
  School,
  UserRound,
} from "lucide-react";

import { apiRequest, useApiData } from "../api.js";
import { sharedLabels } from "../categories.js";
import DashboardLayout, {
  DashboardSection,
  StatCard,
} from "../components/DashboardLayout.jsx";
import { formatDateTime } from "../dates.js";
import { STATUS_LABELS } from "./access/accessCodes.js";

const NAV_ITEMS = [
  { href: "#overview", label: "Dashboard", icon: LayoutDashboard },
  { href: "#classroom-access", label: "Redeem Access Code", icon: KeyRound },
  { href: "#my-classrooms", label: "My Classrooms", icon: School },
  { href: "#access-windows", label: "Access Windows", icon: Clock3 },
];

const WINDOW_TITLES = {
  active: "Current Classroom Access",
  scheduled: "Upcoming Classroom Access",
  expired: "Past Classroom Access",
  revoked: "Revoked Classroom Access",
};

export default function SubstituteDashboard({ user }) {
  const navigate = useNavigate();
  const classesApi = useApiData("/api/v1/classes");
  const codesApi = useApiData("/api/v1/access-codes");

  const classes = classesApi.data ?? [];
  const codes = codesApi.data ?? [];
  const loading = classesApi.data === null;
  const show = (value) => (loading ? "—" : value);
  const activeCount = codes.filter((code) => code.status === "active").length;
  const scheduledCount = codes.filter(
    (code) => code.status === "scheduled",
  ).length;
  const lessonPlanCount = classes.reduce(
    (total, classroom) => total + (classroom.lesson_plan_count ?? 0),
    0,
  );

  function reload() {
    classesApi.reload();
    codesApi.reload();
  }

  return (
    <DashboardLayout
      user={user}
      roleLabel="Substitute Teacher"
      eyebrow="SUBSTITUTE WORKSPACE"
      subtitle="Everything you need for a successful day in the classroom."
      navItems={NAV_ITEMS}
    >
      {(classesApi.error || codesApi.error) && (
        <p className="dashboard-error" role="alert">
          {classesApi.error || codesApi.error}
        </p>
      )}

      <section className="dashboard-stats">
        <StatCard
          icon={School}
          label="My Classrooms"
          value={show(classes.length)}
          caption="Classrooms you can open now"
        />
        <StatCard
          icon={BookOpen}
          label="Lesson Plans"
          value={show(lessonPlanCount)}
          caption="Shared lesson plans"
        />
        <StatCard
          icon={Clock3}
          label="Active Access Windows"
          value={show(activeCount)}
          caption={`${scheduledCount} upcoming access window(s)`}
        />
      </section>

      <DashboardSection
        id="classroom-access"
        title="Classroom Access"
        description="Use a teacher-provided access code to open their classroom."
      >
        <RedeemForm onRedeemed={reload} />
      </DashboardSection>

      <DashboardSection
        id="my-classrooms"
        title="My Classrooms"
        description="Classrooms shared with you right now."
        actions={
          <button
            type="button"
            className="dashboard-small-button"
            onClick={reload}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        }
      >
        {loading && <p>Loading classrooms...</p>}
        {!loading && classes.length === 0 && (
          <div className="dashboard-empty-state">
            <div className="dashboard-empty-icon">
              <School size={29} />
            </div>
            <h3>No classrooms currently available</h3>
            <p>
              {scheduledCount > 0
                ? "You have upcoming access. Classrooms appear here when the access window begins."
                : "Enter a teacher-provided access code to receive classroom access."}
            </p>
          </div>
        )}
        {classes.length > 0 && (
          <div className="dashboard-class-grid">
            {classes.map((classroom) => (
              <button
                type="button"
                className="dashboard-class-card"
                key={classroom.class_uuid}
                onClick={() => navigate(`/classes/${classroom.class_uuid}`)}
                data-cy="class-card"
              >
                <div className="dashboard-class-card-top">
                  <School size={24} />
                  <ArrowRight size={18} />
                </div>
                <h3>{classroom.name}</h3>
                <p>
                  {classroom.teacher_name} · {classroom.school_name}
                </p>
                <div className="dashboard-class-card-meta">
                  <span>Period {classroom.period ?? "—"}</span>
                  <span>{classroom.room || "No room"}</span>
                  <span>Until {formatDateTime(classroom.access_ends_at)}</span>
                </div>
                <p className="sub-class-shared">
                  Shared: {sharedLabels(classroom.shared)}
                </p>
              </button>
            ))}
          </div>
        )}
      </DashboardSection>

      <DashboardSection
        id="access-windows"
        title="My Access Windows"
        description="Codes you have redeemed and when they give access."
      >
        {codes.length === 0 ? (
          <p>You have not redeemed any access codes yet.</p>
        ) : (
          <div className="sub-windows-list">
            {codes.map((code) => (
              <AccessWindow key={code.access_code_id} code={code} />
            ))}
          </div>
        )}
      </DashboardSection>
    </DashboardLayout>
  );
}

function RedeemForm({ onRedeemed }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const redeemed = await apiRequest("/api/v1/access-codes/redeem", {
        method: "POST",
        body: { code },
      });
      setCode("");
      setSuccess(
        redeemed.status === "active"
          ? `Access granted to ${redeemed.classes.length} classroom(s).`
          : `Code accepted. Access begins ${formatDateTime(redeemed.starts_at)}.`,
      );
      onRedeemed();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sub-access-card">
      <div className="sub-access-heading">
        <div className="sub-access-icon">
          <KeyRound size={24} />
        </div>
        <div>
          <h3>Redeem Access Code</h3>
          <p>Enter the code your teacher copied to you or emailed you.</p>
        </div>
      </div>

      <form className="sub-access-form" onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="XXXXX-XXXXX"
          aria-label="Access code"
          autoComplete="off"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          disabled={busy}
          required
          data-cy="redeem-input"
        />
        <button
          type="submit"
          disabled={busy || !code.trim()}
          data-cy="redeem-submit"
        >
          {busy ? "Checking..." : "Redeem Code"}
          <ArrowRight size={18} />
        </button>
      </form>

      {error && (
        <p className="dashboard-error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <div className="sub-success" role="status">
          <CheckCircle2 size={19} />
          <span>{success}</span>
        </div>
      )}

      <p className="sub-access-note">
        Each code can be used once. You can see a classroom only during the
        access window the teacher chose.
      </p>
    </div>
  );
}

function AccessWindow({ code }) {
  return (
    <div className="sub-window-card">
      <div className="sub-window-heading">
        <div>
          <h3>{WINDOW_TITLES[code.status]}</h3>
          <span>{code.classes.length} classroom(s)</span>
        </div>
        <span className={`sub-window-status sub-status-${code.status}`}>
          {STATUS_LABELS[code.status]}
        </span>
      </div>

      <div className="sub-window-teacher">
        <UserRound size={18} aria-hidden="true" />
        <div>
          <span>Teacher</span>
          <strong>{code.teacher_name}</strong>
        </div>
      </div>

      <div className="sub-window-dates">
        <div>
          <span>Access Starts</span>
          <strong>{formatDateTime(code.starts_at)}</strong>
        </div>
        <div>
          <span>Access Ends</span>
          <strong>{formatDateTime(code.ends_at)}</strong>
        </div>
      </div>

      <div className="sub-window-classes">
        {code.classes.map((classroom) => (
          <span key={classroom.class_uuid}>
            {classroom.name}
            {classroom.period != null ? ` · Period ${classroom.period}` : ""}
          </span>
        ))}
      </div>
      <p className="sub-window-note">Shares: {sharedLabels(code.shared)}</p>
    </div>
  );
}
