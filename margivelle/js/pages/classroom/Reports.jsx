import { MessageSquareText } from "lucide-react";

import { EmptyState } from "../../components/Feedback.jsx";
import { formatDate, formatDateTime } from "../../dates.js";
import { AddButton, ItemActions, SectionHeader } from "./ContentSections.jsx";

// Substitute reports: what a substitute tells the teacher about a class
// they covered.  The teacher reads every report and can delete them; a
// substitute writes reports and sees, edits, and deletes their own (see
// reports.py).

const REPORT_PARTS = [
  { key: "covered", label: "What was covered" },
  { key: "student_notes", label: "Students to know about" },
  { key: "follow_up", label: "To follow up", flag: true },
];

export function reportName(report) {
  return `report for ${formatDate(report.report_date)}`;
}

function ReportCard({ report, isTeacher, onEdit, onDelete }) {
  const isNew = isTeacher && !report.read;
  return (
    <article
      className={isNew ? "entry report report--new" : "entry report"}
      data-cy="report-card"
    >
      <header className="entry-header">
        <div className="report-heading">
          <span className="report-meta">
            {isNew && <span className="tag tag--accent">New</span>}
            <span>
              {isTeacher ? `From ${report.author_name}` : "Your report"}
            </span>
            <span className="muted">
              Sent {formatDateTime(report.created_at)}
            </span>
          </span>
          <h3 className="entry-title">{formatDate(report.report_date)}</h3>
        </div>
        {(isTeacher || report.mine) && (
          <ItemActions
            name={reportName(report)}
            onEdit={report.mine ? () => onEdit(report) : undefined}
            onDelete={() => onDelete(report)}
          />
        )}
      </header>
      <p className="prose">{report.summary}</p>
      {REPORT_PARTS.filter(({ key }) => report[key]).map(
        ({ key, label, flag }) => (
          <section
            key={key}
            className={flag ? "report-part report-part--flag" : "report-part"}
          >
            <h4 className="report-part-label">{label}</h4>
            <p className="prose">{report[key]}</p>
          </section>
        ),
      )}
    </article>
  );
}

export function ReportList({
  reports,
  isTeacher,
  teacherName,
  onAdd,
  onEdit,
  onDelete,
}) {
  const description = isTeacher
    ? "What substitutes tell you about the classes they covered."
    : `Tell ${teacherName} how class went. Only they can read your reports.`;
  return (
    <>
      <SectionHeader
        title={isTeacher ? "Substitute reports" : "Your reports"}
        description={description}
        action={
          !isTeacher && <AddButton label="Write report" onClick={onAdd} />
        }
      />
      {reports.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title={isTeacher ? "No reports yet" : "No reports written yet"}
        >
          {isTeacher
            ? "When a substitute covers this class, their end-of-class report appears here, and you get an email."
            : "At the end of class, write what happened: what you covered, who was absent, and anything to follow up."}
        </EmptyState>
      ) : (
        <div className="report-list">
          {reports.map((report) => (
            <ReportCard
              key={report.report_id}
              report={report}
              isTeacher={isTeacher}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </>
  );
}
