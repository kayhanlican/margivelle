"""REST API for listing, creating, reading, updating, and deleting classes."""

import uuid

import flask

import margivelle
from margivelle.api.auth import (
    ALL_SHARED,
    get_owned_class,
    get_viewable_class,
    require_login,
    require_role,
    require_school,
    substitute_access_by_class,
)
from margivelle.api.classroom import (
    list_lesson_plans,
    list_notes,
    list_students,
)
from margivelle.api.common import (
    FIRST_PERIOD_SQL,
    clean_class_fields,
    load_meetings,
    read_json,
    save_meetings,
    to_api_datetime,
    with_meetings,
)
from margivelle.api.reports import list_reports
from margivelle.api.seating import list_seating_charts

CLASS_FIELDS = ("name", "room", "meetings")


def list_teacher_classes(connection, user):
    """Return the teacher's classes with roster, plan, and new-report counts."""
    rows = connection.execute(
        f"""
        SELECT
            classes.class_uuid,
            classes.name,
            classes.class_id,
            classes.room,
            (SELECT COUNT(*) FROM students
             WHERE students.class_id = classes.class_id) AS student_count,
            (SELECT COUNT(*) FROM lesson_plans
             WHERE lesson_plans.class_id = classes.class_id) AS lesson_plan_count,
            (SELECT COUNT(*) FROM class_reports
             WHERE class_reports.class_id = classes.class_id
               AND class_reports.read_at IS NULL) AS unread_report_count
        FROM classes
        WHERE classes.teacher_id = ?
        ORDER BY {FIRST_PERIOD_SQL}, classes.name
        """,
        (user["user_id"],),
    ).fetchall()
    return with_meetings(connection, rows)


def list_substitute_classes(connection, user):
    """Return the classes a substitute can view right now and what is shared."""
    access = substitute_access_by_class(user["user_id"])
    if not access:
        return []

    placeholders = ", ".join("?" for _ in access)
    rows = connection.execute(
        f"""
        SELECT
            classes.class_id,
            classes.class_uuid,
            classes.name,
            classes.room,
            teachers.fullname AS teacher_name,
            schools.name AS school_name,
            COUNT(lesson_plans.lesson_plan_id) AS lesson_plan_count
        FROM classes
        JOIN users AS teachers ON teachers.user_id = classes.teacher_id
        JOIN schools ON schools.school_id = teachers.school_id
        LEFT JOIN lesson_plans ON lesson_plans.class_id = classes.class_id
        WHERE classes.class_id IN ({placeholders})
        GROUP BY classes.class_id
        ORDER BY {FIRST_PERIOD_SQL}, classes.name
        """,
        tuple(access),
    ).fetchall()

    classes = []
    meetings = load_meetings(connection, [row["class_id"] for row in rows])
    for row in rows:
        classroom = dict(row)
        class_id = classroom.pop("class_id")
        classroom["meetings"] = meetings[class_id]
        class_access = access[class_id]
        shared = {key: class_access[key] for key in ALL_SHARED}
        if not shared["lesson_plans"]:
            classroom["lesson_plan_count"] = None
        classroom["shared"] = shared
        classroom["access_ends_at"] = to_api_datetime(class_access["ends_at"])
        classes.append(classroom)
    return classes


def list_admin_classes(connection, user):
    """Return the directory of classes taught at the admin's school."""
    rows = connection.execute(
        f"""
        SELECT
            classes.class_uuid,
            classes.name,
            classes.class_id,
            classes.room,
            teachers.fullname AS teacher_name,
            schools.name AS school_name,
            COUNT(students.student_id) AS student_count
        FROM classes
        JOIN users AS teachers ON teachers.user_id = classes.teacher_id
        JOIN schools ON schools.school_id = teachers.school_id
        LEFT JOIN students ON students.class_id = classes.class_id
        WHERE teachers.school_id = ?
        GROUP BY classes.class_id
        ORDER BY {FIRST_PERIOD_SQL}, classes.name
        """,
        (user["school_id"],),
    ).fetchall()
    return with_meetings(connection, rows)


@margivelle.app.route("/api/v1/classes", methods=["GET"])
def list_classes():
    """Return a list of the classes this user may see.

    The fields depend on the role (see list_*_classes).
    """
    user = require_login()
    connection = margivelle.model.get_db()
    if user["role"] == "teacher":
        return flask.jsonify(list_teacher_classes(connection, user)), 200
    if user["role"] == "substitute":
        return flask.jsonify(list_substitute_classes(connection, user)), 200
    return flask.jsonify(list_admin_classes(connection, user)), 200


@margivelle.app.route("/api/v1/classes", methods=["POST"])
def create_class():
    """Create a class owned by the logged-in teacher."""
    user = require_login()
    require_role(user, "teacher")
    require_school(user)
    data = read_json(CLASS_FIELDS, ("name",))
    fields = {"room": None, "meetings": [], **clean_class_fields(data)}

    class_uuid = str(uuid.uuid4())
    connection = margivelle.model.get_db()
    with connection:
        cursor = connection.execute(
            "INSERT INTO classes (class_uuid, teacher_id, name, room) "
            "VALUES (?, ?, ?, ?)",
            (class_uuid, user["user_id"], fields["name"], fields["room"]),
        )
        save_meetings(connection, cursor.lastrowid, fields["meetings"])

    return flask.jsonify({"class_uuid": class_uuid, **fields}), 201


@margivelle.app.route("/api/v1/classes/<uuid:class_uuid>", methods=["GET"])
def get_class_detail(class_uuid):
    """Return a class with the content categories this user may see.

    A category that is not shared is omitted, so "not shared" cannot be
    confused with "empty".  Reports are always included: the teacher sees
    every report, a substitute their own (see reports.py).
    """
    user = require_login()
    classroom, shared = get_viewable_class(user, class_uuid)
    connection = margivelle.model.get_db()
    class_id = classroom["class_id"]

    detail = {
        "class": {
            "class_uuid": classroom["class_uuid"],
            "name": classroom["name"],
            "room": classroom["room"],
            "meetings": load_meetings(connection, [class_id])[class_id],
            "teacher_name": classroom["teacher_name"],
            "school_name": classroom["school_name"],
        },
        "can_edit": classroom["teacher_id"] == user["user_id"],
        "shared": shared,
    }
    detail["reports"] = list_reports(connection, class_id, user, detail["can_edit"])
    if shared["lesson_plans"]:
        detail["lesson_plans"] = list_lesson_plans(connection, class_id)
    if shared["notes"]:
        detail["notes"] = list_notes(connection, class_id)
    if shared["roster"]:
        detail["students"] = list_students(connection, class_id)
    if shared["seating_chart"]:
        detail["seating_charts"] = list_seating_charts(connection, class_id)
    return flask.jsonify(detail), 200


@margivelle.app.route("/api/v1/classes/<uuid:class_uuid>", methods=["PATCH"])
def update_class(class_uuid):
    """Change the name, room, or meetings of an owned class.

    meetings, when given, replaces every meeting of the class.
    """
    user = require_login()
    classroom = get_owned_class(user, class_uuid)
    data = clean_class_fields(read_json(CLASS_FIELDS))
    connection = margivelle.model.get_db()
    class_id = classroom["class_id"]
    fields = {
        "name": classroom["name"],
        "room": classroom["room"],
        "meetings": load_meetings(connection, [class_id])[class_id],
        **data,
    }

    with connection:
        connection.execute(
            "UPDATE classes SET name = ?, room = ? WHERE class_id = ?",
            (fields["name"], fields["room"], class_id),
        )
        if "meetings" in data:
            save_meetings(connection, class_id, fields["meetings"])

    return flask.jsonify({"class_uuid": classroom["class_uuid"], **fields}), 200


@margivelle.app.route("/api/v1/classes/<uuid:class_uuid>", methods=["DELETE"])
def delete_class(class_uuid):
    """Delete an owned class and everything in it."""
    user = require_login()
    classroom = get_owned_class(user, class_uuid)
    connection = margivelle.model.get_db()
    with connection:
        connection.execute(
            "DELETE FROM classes WHERE class_id = ?", (classroom["class_id"],)
        )
        # A code whose every class is gone shares nothing; revoke it so it
        # cannot be redeemed and shows as revoked in the teacher's list.
        connection.execute(
            """
            UPDATE access_codes SET revoked_at = CURRENT_TIMESTAMP
            WHERE teacher_id = ? AND revoked_at IS NULL
              AND NOT EXISTS (
                SELECT 1 FROM access_code_classes
                WHERE access_code_classes.access_code_id = access_codes.access_code_id
              )
            """,
            (user["user_id"],),
        )
    return "", 204
