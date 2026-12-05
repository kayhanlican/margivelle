import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ChevronRight, KeyRound, Plus, School } from "lucide-react";

import { apiRequest, useApiData } from "../api.js";
import { EmptyState, LoadingRows, Notice } from "../components/Feedback.jsx";
import ItemEditor from "../components/ItemEditor.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { formatToday, formatWindow, greeting } from "../dates.js";
import ClassSchedule from "../components/ClassSchedule.jsx";
import WeekSchedule from "../components/WeekSchedule.jsx";
import { Status, classNames, isCurrent } from "./access/accessCodes.js";

const sum = (items, field) =>
  items.reduce((total, item) => total + item[field], 0);

export default function TeacherDashboard({ user }) {
  const navigate = useNavigate();
  const classesApi = useApiData("/api/v1/classes");
  const codesApi = useApiData("/api/v1/access-codes");
  const [creating, setCreating] = useState(false);

  const classes = classesApi.data ?? [];
  const codes = codesApi.data ?? [];
  const currentCodes = codes.filter(isCurrent);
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
    <>
      <PageHeader
        eyebrow={formatToday()}
        title={`${greeting()}, ${user.fullname.split(" ")[0]}`}
        description="Keep each class ready for whoever walks in next."
        actions={
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setCreating(true)}
            data-cy="create-class"
          >
            <Plus size={16} /> New class
          </button>
        }
      />

      {(classesApi.error || codesApi.error) && (
        <Notice tone="error">{classesApi.error || codesApi.error}</Notice>
      )}

      <dl className="figures">
        <div className="figure">
          <dt>Classes</dt>
          <dd>{show(classes.length)}</dd>
        </div>
        <div className="figure">
          <dt>Students</dt>
          <dd>{show(sum(classes, "student_count"))}</dd>
        </div>
        <div className="figure">
          <dt>Lesson plans</dt>
          <dd>{show(sum(classes, "lesson_plan_count"))}</dd>
        </div>
        <div className="figure">
          <dt>Substitutes with access</dt>
          <dd>
            {show(codes.filter((code) => code.status === "active").length)}
          </dd>
        </div>
      </dl>

      <section className="section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Your classes</h2>
            <p className="section-description">
              Open a class to edit its plans, notes, roster, and seating, and to
              read what substitutes reported.
            </p>
          </div>
        </div>
        {loading && <LoadingRows />}
        {!loading && classes.length === 0 && (
          <EmptyState
            icon={School}
            title="No classes yet"
            action={
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setCreating(true)}
              >
                <Plus size={16} /> New class
              </button>
            }
          >
            Add your first class to start a logbook a substitute can use.
          </EmptyState>
        )}
        {classes.length > 0 && (
          <ul className="ledger register">
            {classes.map((classroom) => (
              <li key={classroom.class_uuid}>
                <Link
                  className="ledger-link register-row"
                  to={`/classes/${classroom.class_uuid}`}
                  data-cy="class-card"
                >
                  <span className="register-main">
                    <span className="register-name">{classroom.name}</span>
                    <span className="register-sub">
                      <span>{classroom.room || "No room"}</span>
                      <ClassSchedule classroom={classroom} />
                      {classroom.unread_report_count > 0 && (
                        <span className="tag tag--accent" data-cy="new-reports">
                          {classroom.unread_report_count === 1
                            ? "New substitute report"
                            : `${classroom.unread_report_count} new substitute reports`}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="register-stat">
                    <strong>{classroom.student_count}</strong> students
                  </span>
                  <span className="register-stat">
                    <strong>{classroom.lesson_plan_count}</strong> plans
                  </span>
                  <ChevronRight className="ledger-chevron" size={18} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {classes.length > 0 && (
        <section className="section" data-cy="schedule">
          <div className="section-header">
            <div>
              <h2 className="section-title">Schedule</h2>
              <p className="section-description">
                Your week, Monday to Friday. Open a class from here too.
              </p>
            </div>
          </div>
          <WeekSchedule classes={classes} />
        </section>
      )}

      <section className="section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Substitute access</h2>
            <p className="section-description">
              Codes that can still give a substitute access.
            </p>
          </div>
          <div className="button-row">
            <Link className="btn btn--secondary" to="/access-codes?new=1">
              <KeyRound size={15} /> New access code
            </Link>
            <Link
              className="btn btn--ghost"
              to="/access-codes"
              data-cy="manage-access-codes"
            >
              Manage access <ArrowRight size={15} />
            </Link>
          </div>
        </div>
        {codesApi.data === null && <LoadingRows rows={2} />}
        {codesApi.data !== null && currentCodes.length === 0 && (
          <EmptyState icon={KeyRound} title="No current access codes">
            When you need a substitute, create a code for the classes they cover
            and choose what they can see.
          </EmptyState>
        )}
        {currentCodes.length > 0 && (
          <ul className="ledger">
            {currentCodes.slice(0, 4).map((code) => (
              <li key={code.access_code_id} className="code-summary">
                <span className="code code-summary-code">{code.code}</span>
                <Status status={code.status} />
                <span className="code-summary-classes">{classNames(code)}</span>
                <span className="muted code-summary-window">
                  {formatWindow(code.starts_at, code.ends_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {currentCodes.length > 4 && (
          <p className="section-footnote">
            <Link to="/access-codes">
              See all {currentCodes.length} current codes
            </Link>
          </p>
        )}
      </section>

      {creating && (
        <ItemEditor
          kind="classroom"
          item={null}
          onClose={() => setCreating(false)}
          onSave={createClass}
        />
      )}
    </>
  );
}
