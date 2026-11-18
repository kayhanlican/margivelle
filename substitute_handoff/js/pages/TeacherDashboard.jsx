import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Building2,
  FileText,
  KeyRound,
  Plus,
  School,
  Users,
} from "lucide-react";

import { apiRequest, useApiData } from "../api.js";
import DashboardLayout, {
  DashboardSection,
  StatCard,
} from "../components/DashboardLayout.jsx";
import ItemEditor from "../components/ItemEditor.jsx";
import { STATUS_LABELS } from "./access/accessCodes.js";
import { TEACHER_NAV } from "./teacherNav.js";

function sum(items, field) {
  return items.reduce((total, item) => total + item[field], 0);
}

export default function TeacherDashboard({ user }) {
  const navigate = useNavigate();
  const classesApi = useApiData("/api/v1/classes");
  const codesApi = useApiData("/api/v1/access-codes");
  const [creatingClass, setCreatingClass] = useState(false);

  const classes = classesApi.data ?? [];
  const codes = codesApi.data ?? [];
  const loading = classesApi.data === null;
  const show = (value) => (loading ? "—" : value);

  async function createClass(payload) {
    const created = await apiRequest("/api/v1/classes", {
      method: "POST",
      body: payload,
    });
    navigate(`/classes/${created.class_uuid}`);
  }

  return (
    <DashboardLayout
      user={user}
      roleLabel="Teacher"
      eyebrow="TEACHER WORKSPACE"
      subtitle="Manage your classroom and keep everything ready for substitute teachers."
      navItems={TEACHER_NAV}
      activeHref="/dashboard#overview"
    >
      {(classesApi.error || codesApi.error) && (
        <p className="dashboard-error" role="alert">
          {classesApi.error || codesApi.error}
        </p>
      )}

      <section className="dashboard-stats">
        <StatCard
          icon={School}
          label="My Classes"
          value={show(classes.length)}
          caption="Classes you manage"
        />
        <StatCard
          icon={Users}
          label="Students"
          value={show(sum(classes, "student_count"))}
          caption="Students across your classes"
        />
        <StatCard
          icon={BookOpen}
          label="Lesson Plans"
          value={show(sum(classes, "lesson_plan_count"))}
          caption="Prepared lesson plans"
        />
        <StatCard
          icon={KeyRound}
          label="Active Access Codes"
          value={show(codes.filter((code) => code.status === "active").length)}
          caption="Substitutes with access now"
        />
      </section>

      <DashboardSection
        id="my-classes"
        title="My Classes"
        description="Create and manage the classrooms you teach."
        actions={
          <button
            type="button"
            className="dashboard-primary-button"
            onClick={() => setCreatingClass(true)}
            data-cy="create-class"
          >
            <Plus size={18} />
            Create Class
          </button>
        }
      >
        {loading && <p>Loading classes...</p>}
        {!loading && classes.length === 0 && (
          <div className="dashboard-empty-state">
            <div className="dashboard-empty-icon">
              <School size={30} />
            </div>
            <h3>No classes yet</h3>
            <p>
              Create your first class to start adding students and resources.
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
                <p>{user.school?.name}</p>
                <div className="dashboard-class-card-meta">
                  <span>Period {classroom.period ?? "—"}</span>
                  <span>{classroom.room || "No room"}</span>
                  <span>{classroom.student_count} students</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </DashboardSection>

      <DashboardSection
        id="substitute-access"
        title="Substitute Access"
        description="Give substitutes temporary access to selected classes."
      >
        <div className="teacher-access-card">
          <div className="teacher-access-content">
            <div className="teacher-access-icon">
              <KeyRound size={26} />
            </div>
            <div>
              <h3>Access Codes</h3>
              <div className="teacher-access-counts">
                {["active", "scheduled", "unused"].map((status) => (
                  <span
                    key={status}
                    className={`access-status access-status-${status}`}
                  >
                    {codes.filter((code) => code.status === status).length}{" "}
                    {STATUS_LABELS[status]}
                  </span>
                ))}
              </div>
              <p>
                Generate codes, copy or email them to substitutes, and review or
                revoke current and past codes.
              </p>
              <Link
                to="/access-codes"
                className="dashboard-primary-button"
                data-cy="manage-access-codes"
              >
                <KeyRound size={18} />
                Manage Access Codes
                <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </div>
      </DashboardSection>

      <DashboardSection
        title="School & Account"
        description="Your school and personal account information."
      >
        <div className="teacher-info-grid">
          <div className="teacher-info-card" id="my-school">
            <Building2 size={24} />
            <h3>My School</h3>
            {[
              ["School Name", user.school?.name],
              ["Street Address", user.school?.address],
              ["City", user.school?.city],
              ["State", user.school?.state],
              ["ZIP Code", user.school?.zip_code],
            ].map(([label, value]) => (
              <div className="teacher-account-detail" key={label}>
                <span>{label}</span>
                <strong>{value || "Not provided"}</strong>
              </div>
            ))}
          </div>

          <div className="teacher-info-card" id="account-settings">
            <FileText size={24} />
            <h3>Account Information</h3>
            {[
              ["Name", user.fullname],
              ["Email", user.email],
              ["Role", "Teacher"],
            ].map(([label, value]) => (
              <div className="teacher-account-detail" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
        </div>
      </DashboardSection>

      {creatingClass && (
        <ItemEditor
          kind="classroom"
          item={null}
          onClose={() => setCreatingClass(false)}
          onSave={createClass}
        />
      )}
    </DashboardLayout>
  );
}
