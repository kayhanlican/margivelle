"""REST API for teachers joining a school.

A teacher without a school sends one request at a time; that school's
administrators approve or reject it.  Approval sets the teacher's school.
Every rule here is enforced on the server:

- only teachers without a school may request, one pending request at a time;
- administrators see and decide only requests for their own school;
- a request is decided once, even if two administrators click together.

Emails are sent after the change is saved; a delivery failure is logged and
never undoes or loses the request.
"""

import flask

import substitute_handoff
from substitute_handoff.api.accounts import avatar_url
from substitute_handoff.api.auth import require_login, require_role
from substitute_handoff.api.common import (
    clean_optional_text,
    clean_positive_int,
    read_json,
    to_api_datetime,
)

MESSAGE_MAX_LENGTH = 500


def select_requests(connection, request_id=None, teacher_id=None, school_id=None):
    """Return requests matching every filter that is not None, newest first."""
    return connection.execute(
        """
        SELECT
            school_access_requests.*,
            schools.name AS school_name,
            teachers.fullname AS teacher_name,
            teachers.email AS teacher_email,
            teachers.avatar_filename,
            teachers.show_photo
        FROM school_access_requests
        JOIN schools ON schools.school_id = school_access_requests.school_id
        JOIN users AS teachers
            ON teachers.user_id = school_access_requests.teacher_id
        WHERE (? IS NULL OR school_access_requests.request_id = ?)
            AND (? IS NULL OR school_access_requests.teacher_id = ?)
            AND (? IS NULL OR school_access_requests.school_id = ?)
        ORDER BY school_access_requests.created_at DESC,
            school_access_requests.request_id DESC
        """,
        (request_id, request_id, teacher_id, teacher_id, school_id, school_id),
    ).fetchall()


def request_json(row, for_admin):
    """Return the API object for one request.

    Administrators see who asked; teachers see the school and the outcome.
    Neither sees which administrator decided or their email address.
    """
    result = {
        "request_id": row["request_id"],
        "school": {"school_id": row["school_id"], "name": row["school_name"]},
        "message": row["message"],
        "status": row["status"],
        "created_at": to_api_datetime(row["created_at"]),
        "decided_at": to_api_datetime(row["decided_at"]),
        "decision_reason": row["decision_reason"],
    }
    if for_admin:
        result["teacher"] = {
            "fullname": row["teacher_name"],
            "email": row["teacher_email"],
            "avatar_url": avatar_url(row["avatar_filename"])
            if row["show_photo"]
            else None,
        }
    return result


def get_request_for_admin(connection, admin, request_id):
    """Return a request to the admin's school, or abort 404."""
    rows = select_requests(
        connection, request_id=request_id, school_id=admin["school_id"]
    )
    if not rows:
        flask.abort(404, description="Request not found.")
    return rows[0]


# ---------------------------------------------------------------------------
# Notifications
# ---------------------------------------------------------------------------


def notify_admins(connection, request_row):
    """Email every administrator of the school who wants these emails."""
    admins = connection.execute(
        """
        SELECT email FROM users
        WHERE role = 'admin' AND school_id = ? AND notify_new_requests = 1
        """,
        (request_row["school_id"],),
    ).fetchall()
    message = request_row["message"] or "(no message)"
    body = "\n".join(
        [
            f"{request_row['teacher_name']} ({request_row['teacher_email']}) "
            f"asked to join {request_row['school_name']} on Substitute Handoff.",
            "",
            f"Submitted: {to_api_datetime(request_row['created_at'])}",
            f"Message: {message}",
            "",
            "Review it here: " + substitute_handoff.mail.app_link("/requests"),
            "",
            "You can turn these emails off in Settings > Notifications.",
        ]
    )
    for admin in admins:
        substitute_handoff.mail.notify(
            admin["email"],
            f"New teacher access request: {request_row['teacher_name']}",
            body,
        )


def notify_teacher(connection, request_row):
    """Email the teacher the decision, if they want these emails."""
    wants = connection.execute(
        "SELECT notify_request_updates FROM users WHERE user_id = ?",
        (request_row["teacher_id"],),
    ).fetchone()["notify_request_updates"]
    if not wants:
        return
    school = request_row["school_name"]
    if request_row["status"] == "approved":
        subject = f"You now have access to {school}"
        lines = [
            f"Your request to join {school} on Substitute Handoff was approved.",
            "You can now create classes and access codes.",
        ]
    else:
        subject = f"Your request to join {school} was not approved"
        lines = [
            f"Your request to join {school} on Substitute Handoff was not approved."
        ]
        if request_row["decision_reason"]:
            lines += ["", f"Reason: {request_row['decision_reason']}"]
        lines += ["", "You can send a new request at any time."]
    lines += [
        "",
        substitute_handoff.mail.app_link("/dashboard"),
        "",
        "You can turn these emails off in Settings > Notifications.",
    ]
    substitute_handoff.mail.notify(
        request_row["teacher_email"], subject, "\n".join(lines)
    )


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@substitute_handoff.app.route("/api/v1/schools", methods=["GET"])
def list_schools():
    """Return the school directory (names and places only)."""
    require_login()
    connection = substitute_handoff.model.get_db()
    schools = connection.execute(
        "SELECT school_id, name, city, state FROM schools ORDER BY name"
    ).fetchall()
    return flask.jsonify(schools), 200


@substitute_handoff.app.route("/api/v1/school-requests", methods=["GET"])
def list_school_requests():
    """Teachers: their own requests.  Admins: requests to their school."""
    user = require_login()
    require_role(user, "teacher", "admin")
    connection = substitute_handoff.model.get_db()
    if user["role"] == "teacher":
        rows = select_requests(connection, teacher_id=user["user_id"])
    else:
        rows = select_requests(connection, school_id=user["school_id"])
    for_admin = user["role"] == "admin"
    return flask.jsonify([request_json(row, for_admin) for row in rows]), 200


@substitute_handoff.app.route("/api/v1/school-requests", methods=["POST"])
def create_school_request():
    """Ask to join a school (teachers without a school only)."""
    user = require_login()
    require_role(user, "teacher")
    if user["school_id"] is not None:
        flask.abort(409, description="You already belong to a school.")
    data = read_json(("school_id", "message"), ("school_id",))
    school_id = clean_positive_int(data["school_id"], "school_id")
    message = clean_optional_text(data.get("message"), "message", MESSAGE_MAX_LENGTH)

    connection = substitute_handoff.model.get_db()
    school = connection.execute(
        "SELECT school_id FROM schools WHERE school_id = ?", (school_id,)
    ).fetchone()
    if school is None:
        flask.abort(404, description="School not found.")

    # One statement, so two quick submissions cannot both be inserted.
    with connection:
        cursor = connection.execute(
            """
            INSERT INTO school_access_requests (teacher_id, school_id, message)
            SELECT ?, ?, ?
            WHERE NOT EXISTS (
                SELECT 1 FROM school_access_requests
                WHERE teacher_id = ? AND status = 'pending'
            )
            """,
            (user["user_id"], school_id, message, user["user_id"]),
        )
    if cursor.rowcount == 0:
        flask.abort(409, description="You already have a pending request.")

    row = select_requests(connection, request_id=cursor.lastrowid)[0]
    notify_admins(connection, row)
    return flask.jsonify(request_json(row, for_admin=False)), 201


def decide(request_id, status, reason=None):
    """Approve or reject a pending request to the admin's own school."""
    admin = require_login()
    require_role(admin, "admin")
    connection = substitute_handoff.model.get_db()
    row = get_request_for_admin(connection, admin, request_id)

    with connection:
        cursor = connection.execute(
            """
            UPDATE school_access_requests
            SET status = ?, decided_at = CURRENT_TIMESTAMP, decided_by = ?,
                decision_reason = ?
            WHERE request_id = ? AND school_id = ? AND status = 'pending'
            """,
            (status, admin["user_id"], reason, request_id, admin["school_id"]),
        )
        if cursor.rowcount == 0:
            flask.abort(409, description="This request was already decided.")
        if status == "approved":
            joined = connection.execute(
                """
                UPDATE users SET school_id = ?
                WHERE user_id = ? AND role = 'teacher' AND school_id IS NULL
                """,
                (admin["school_id"], row["teacher_id"]),
            )
            if joined.rowcount == 0:
                flask.abort(409, description="This teacher already has a school.")

    row = get_request_for_admin(connection, admin, request_id)
    notify_teacher(connection, row)
    return flask.jsonify(request_json(row, for_admin=True)), 200


@substitute_handoff.app.route(
    "/api/v1/school-requests/<int:request_id>/approve", methods=["POST"]
)
def approve_school_request(request_id):
    """Approve a request: the teacher joins the admin's school."""
    return decide(request_id, "approved")


@substitute_handoff.app.route(
    "/api/v1/school-requests/<int:request_id>/reject", methods=["POST"]
)
def reject_school_request(request_id):
    """Reject a request, optionally with a reason the teacher will see."""
    reason = None
    if flask.request.get_data():
        data = read_json(("reason",))
        reason = clean_optional_text(data.get("reason"), "reason", MESSAGE_MAX_LENGTH)
    return decide(request_id, "rejected", reason)
