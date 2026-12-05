"""REST API for substitute reports: how a class went, for its teacher.

A substitute who can view a class right now (an active access code) can
write reports for it, and edit or delete their own while that access lasts.
The class's teacher reads every report, even after the access has ended,
and can delete them.  Nobody else sees reports.  Writing a report emails
the teacher; replies to that email go to the substitute.
"""

import smtplib

import flask

import margivelle
from margivelle.api.access_codes import class_label
from margivelle.api.auth import get_viewable_class, require_login
from margivelle.api.common import (
    CONTENT_MAX_LENGTH,
    clean_date,
    clean_optional_text,
    clean_text,
    load_meetings,
    read_json,
    to_api_datetime,
)

REPORT_FIELDS = ("report_date", "summary", "covered", "student_notes", "follow_up")
REQUIRED_FIELDS = ("report_date", "summary")
OPTIONAL_TEXT_FIELDS = ("covered", "student_notes", "follow_up")

REPORT_COLUMNS = """
    report_id, author_id, author_name, report_date, summary, covered,
    student_notes, follow_up, read_at, created_at, updated_at
"""


def report_json(row, user):
    """Return a report for the API; mine tells the author it is theirs."""
    report = dict(row)
    report["mine"] = report.pop("author_id") == user["user_id"]
    report["read"] = report.pop("read_at") is not None
    report["created_at"] = to_api_datetime(report["created_at"])
    report["updated_at"] = to_api_datetime(report["updated_at"])
    return report


def list_reports(connection, class_id, user, is_teacher):
    """Return the reports this user may read for a class, newest first.

    The teacher reads all of them; a substitute reads only their own.
    """
    sql = f"SELECT {REPORT_COLUMNS} FROM class_reports WHERE class_id = ?"
    parameters = [class_id]
    if not is_teacher:
        sql += " AND author_id = ?"
        parameters.append(user["user_id"])
    sql += " ORDER BY report_date DESC, report_id DESC"
    rows = connection.execute(sql, parameters).fetchall()
    return [report_json(row, user) for row in rows]


def clean_report_fields(data):
    """Validate the report fields present in data."""
    cleaned = {}
    if "report_date" in data:
        cleaned["report_date"] = clean_date(data["report_date"], "report_date")
    if "summary" in data:
        cleaned["summary"] = clean_text(data["summary"], "summary", CONTENT_MAX_LENGTH)
    for field in OPTIONAL_TEXT_FIELDS:
        if field in data:
            cleaned[field] = clean_optional_text(data[field], field, CONTENT_MAX_LENGTH)
    return cleaned


def reports_access(class_uuid):
    """Return (user, classroom, is_teacher) for a class the user may view.

    Anyone who cannot view the class gets 404 (see get_viewable_class).
    """
    user = require_login()
    classroom, _shared = get_viewable_class(user, class_uuid)
    return user, classroom, classroom["teacher_id"] == user["user_id"]


def get_report(connection, class_id, report_id):
    """Return a report row of this class, or abort 404."""
    report = connection.execute(
        f"SELECT {REPORT_COLUMNS} FROM class_reports "
        "WHERE report_id = ? AND class_id = ?",
        (report_id, class_id),
    ).fetchone()
    if report is None:
        flask.abort(404, description="Report not found.")
    return report


def get_own_report(connection, user, classroom, report_id):
    """Return a report the user wrote for this class, or abort 404."""
    report = get_report(connection, classroom["class_id"], report_id)
    if report["author_id"] != user["user_id"]:
        flask.abort(404, description="Report not found.")
    return report


def email_teacher(connection, classroom, report):
    """Tell the class's teacher about a new report; never fails the request."""
    teacher_email = connection.execute(
        "SELECT email FROM users WHERE user_id = ?", (classroom["teacher_id"],)
    ).fetchone()["email"]
    class_id = classroom["class_id"]
    label = class_label(
        {**classroom, "meetings": load_meetings(connection, [class_id])[class_id]}
    )
    try:
        margivelle.mail.send_class_report_email(
            teacher_email, report, label, classroom["class_uuid"]
        )
    except (smtplib.SMTPException, OSError):
        margivelle.app.logger.exception(
            "Could not email report %s to %s", report["report_id"], teacher_email
        )


@margivelle.app.route("/api/v1/classes/<uuid:class_uuid>/reports", methods=["GET"])
def get_reports(class_uuid):
    """List the reports this user may read for a class."""
    user, classroom, is_teacher = reports_access(class_uuid)
    connection = margivelle.model.get_db()
    reports = list_reports(connection, classroom["class_id"], user, is_teacher)
    return flask.jsonify(reports), 200


@margivelle.app.route("/api/v1/classes/<uuid:class_uuid>/reports", methods=["POST"])
def create_report(class_uuid):
    """Write a report as a substitute covering this class."""
    user, classroom, is_teacher = reports_access(class_uuid)
    if is_teacher:
        flask.abort(
            403, description="Reports are written by the substitute covering a class."
        )
    data = clean_report_fields(read_json(REPORT_FIELDS, REQUIRED_FIELDS))
    fields = dict.fromkeys(OPTIONAL_TEXT_FIELDS) | data

    connection = margivelle.model.get_db()
    with connection:
        cursor = connection.execute(
            """
            INSERT INTO class_reports
                (class_id, author_id, author_name, report_date, summary,
                 covered, student_notes, follow_up)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                classroom["class_id"],
                user["user_id"],
                user["fullname"],
                fields["report_date"],
                fields["summary"],
                fields["covered"],
                fields["student_notes"],
                fields["follow_up"],
            ),
        )
    report = get_report(connection, classroom["class_id"], cursor.lastrowid)
    email_teacher(connection, classroom, {**report, "author_email": user["email"]})
    return flask.jsonify(report_json(report, user)), 201


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/reports/<int:report_id>", methods=["PATCH"]
)
def update_report(class_uuid, report_id):
    """Change a report its author wrote, while their access lasts."""
    user, classroom, _is_teacher = reports_access(class_uuid)
    connection = margivelle.model.get_db()
    report = dict(get_own_report(connection, user, classroom, report_id))
    report.update(clean_report_fields(read_json(REPORT_FIELDS)))
    with connection:
        connection.execute(
            """
            UPDATE class_reports
            SET report_date = ?, summary = ?, covered = ?, student_notes = ?,
                follow_up = ?, updated_at = CURRENT_TIMESTAMP
            WHERE report_id = ?
            """,
            (
                report["report_date"],
                report["summary"],
                report["covered"],
                report["student_notes"],
                report["follow_up"],
                report_id,
            ),
        )
    report = get_report(connection, classroom["class_id"], report_id)
    return flask.jsonify(report_json(report, user)), 200


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/reports/<int:report_id>", methods=["DELETE"]
)
def delete_report(class_uuid, report_id):
    """Delete a report: the class's teacher, or its author."""
    user, classroom, is_teacher = reports_access(class_uuid)
    connection = margivelle.model.get_db()
    if is_teacher:
        get_report(connection, classroom["class_id"], report_id)
    else:
        get_own_report(connection, user, classroom, report_id)
    with connection:
        connection.execute(
            "DELETE FROM class_reports WHERE report_id = ?", (report_id,)
        )
    return "", 204


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/reports/read", methods=["POST"]
)
def mark_reports_read(class_uuid):
    """Mark every report of the class read, when the teacher opens them."""
    _user, classroom, is_teacher = reports_access(class_uuid)
    if not is_teacher:
        flask.abort(403, description="Only the class's teacher marks reports read.")
    connection = margivelle.model.get_db()
    with connection:
        connection.execute(
            "UPDATE class_reports SET read_at = CURRENT_TIMESTAMP "
            "WHERE class_id = ? AND read_at IS NULL",
            (classroom["class_id"],),
        )
    return "", 204
