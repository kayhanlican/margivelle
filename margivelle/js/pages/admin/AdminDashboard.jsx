import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Inbox, School, Search } from "lucide-react";

import { useApiData } from "../../api.js";
import { EmptyState, LoadingRows, Notice } from "../../components/Feedback.jsx";
import Avatar from "../../components/Avatar.jsx";
import PageHeader from "../../components/PageHeader.jsx";
import { formatDateTime } from "../../dates.js";
import { periodsLabel } from "../../schedule.js";

// Administrators see their school and a read-only class directory (no
// rosters, lesson plans, notes, or access codes).
export default function AdminDashboard({ user }) {
  const classesApi = useApiData("/api/v1/classes");
  const [query, setQuery] = useState("");

  const classes = classesApi.data ?? [];
  const loading = classesApi.data === null;
  const search = query.trim().toLowerCase();
  const shown = classes.filter((classroom) =>
    [classroom.name, classroom.teacher_name, classroom.room ?? ""].some(
      (text) => text.toLowerCase().includes(search),
    ),
  );
  const teachers = new Set(classes.map((classroom) => classroom.teacher_name));
  const students = classes.reduce(
    (total, classroom) => total + classroom.student_count,
    0,
  );
  const school = user.school;
  const show = (value) => (loading ? "—" : value);

  return (
    <>
      <PageHeader
        eyebrow="School administration"
        title={school.name}
        meta={
          <span>
            {[
              school.address,
              school.city,
              [school.state, school.zip_code].filter(Boolean).join(" "),
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
        }
      />

      {classesApi.error && <Notice tone="error">{classesApi.error}</Notice>}

      <dl className="figures">
        <div className="figure">
          <dt>Classes</dt>
          <dd>{show(classes.length)}</dd>
        </div>
        <div className="figure">
          <dt>Teachers</dt>
          <dd>{show(teachers.size)}</dd>
        </div>
        <div className="figure">
          <dt>Students</dt>
          <dd>{show(students)}</dd>
        </div>
      </dl>

      <PendingRequests />

      <section className="section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Class directory</h2>
            <p className="section-description">
              Every class taught at your school. Class contents stay private to
              each teacher.
            </p>
          </div>
          <div className="input-with-icon directory-search">
            <Search size={15} aria-hidden="true" />
            <label className="visually-hidden" htmlFor="directory-search">
              Search classes
            </label>
            <input
              id="directory-search"
              className="input"
              type="search"
              placeholder="Search by class, teacher, or room"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>

        {loading && <LoadingRows rows={4} />}
        {!loading && classes.length === 0 && (
          <EmptyState icon={School} title="No classes yet">
            Classes appear here when teachers at your school create them.
          </EmptyState>
        )}
        {!loading && classes.length > 0 && shown.length === 0 && (
          <EmptyState icon={Search} title="No matching classes">
            Try a different class name, teacher, or room.
          </EmptyState>
        )}
        {shown.length > 0 && (
          <div className="table-scroll">
            <table className="table" data-cy="class-directory">
              <thead>
                <tr>
                  <th scope="col">Class</th>
                  <th scope="col">Teacher</th>
                  <th scope="col">Periods</th>
                  <th scope="col">Room</th>
                  <th scope="col" className="numeric">
                    Students
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((classroom) => (
                  <tr key={classroom.class_uuid}>
                    <td className="table-primary">{classroom.name}</td>
                    <td>{classroom.teacher_name}</td>
                    <td>
                      {periodsLabel(classroom.meetings).replace(
                        /^Periods? /,
                        "",
                      ) || "—"}
                    </td>
                    <td>{classroom.room || "—"}</td>
                    <td className="numeric">{classroom.student_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

// Compact summary of teachers waiting for approval; the full list is on
// /requests.
function PendingRequests() {
  const { data, error } = useApiData("/api/v1/school-requests");
  const pending = (data ?? []).filter(
    (request) => request.status === "pending",
  );

  return (
    <section className="section" aria-labelledby="pending-title">
      <div className="section-header">
        <div>
          <h2 className="section-title" id="pending-title">
            Access requests
            {pending.length > 0 && (
              <span className="count-badge" data-cy="pending-count">
                {pending.length}
              </span>
            )}
          </h2>
          <p className="section-description">
            Teachers waiting for you to confirm they work here.
          </p>
        </div>
        <Link
          className="btn btn--ghost"
          to="/requests"
          data-cy="review-requests"
        >
          All requests <ArrowRight size={15} />
        </Link>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {data === null && <LoadingRows rows={2} />}
      {data !== null && pending.length === 0 && (
        <EmptyState icon={Inbox} title="No one is waiting">
          New requests appear here, and you&apos;ll get an email.
        </EmptyState>
      )}
      {pending.length > 0 && (
        <ul className="ledger">
          {pending.slice(0, 3).map((request) => (
            <li key={request.request_id} className="pending-summary">
              <Avatar
                fullname={request.teacher.fullname}
                url={request.teacher.avatar_url}
              />
              <span className="pending-summary-who">
                <strong>{request.teacher.fullname}</strong>
                <span className="muted">{request.teacher.email}</span>
              </span>
              <span className="muted">
                Asked {formatDateTime(request.created_at)}
              </span>
              <Link className="btn btn--secondary btn--sm" to="/requests">
                Review
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
