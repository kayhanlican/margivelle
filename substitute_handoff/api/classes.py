"""API endpoints for listing, creating, and deleting classes and dashboard statistics."""

import sqlite3
import uuid

import flask

import substitute_handoff
from substitute_handoff.api.helpers import get_current_session


def error_response(message, status):
    """Return a JSON error response."""
    return flask.jsonify({"message": message}), status


def get_authenticated_user(connection):
    """Return the signed-in user's database record, if any."""
    session = get_current_session()
    if session is None:
        return None

    return connection.execute(
        """
        SELECT user_id, role, school_id
        FROM users
        WHERE user_id = ?
        """,
        (session["user_id"],),
    ).fetchone()


def get_class_access(user_id, role):
    """Return the SQL condition and parameters for accessible classes."""
    if role == "teacher":
        return ("c.teacher_id = ?", (user_id,))

    if role == "substitute":
        return (
            """
            EXISTS (
                SELECT 1
                FROM class_members AS cm
                JOIN access_codes AS ac
                    ON ac.access_code_id = cm.access_code_id
                WHERE cm.class_id = c.class_id
                    AND cm.user_id = ?
                    AND cm.access_role = 'substitute'
                    AND cm.revoked_at IS NULL
                    AND cm.starts_at <= CURRENT_TIMESTAMP
                    AND cm.expires_at > CURRENT_TIMESTAMP
                    AND ac.revoked_at IS NULL
                    AND ac.redeemed_by = cm.user_id
                    AND ac.access_starts_at <= CURRENT_TIMESTAMP
                    AND ac.access_ends_at > CURRENT_TIMESTAMP
            )
            """,
            (user_id,),
        )

    if role == "admin":
        return (
            """
            EXISTS (
                SELECT 1
                FROM users AS u
                WHERE u.user_id = ?
                    AND u.role = 'admin'
                    AND u.school_id = c.school_id
            )
            """,
            (user_id,),
        )

    return ("0", ())


def get_dashboard_stats(connection, user_id, role, access_sql, access_params):
    """Return lesson-plan and active-access-code counts for a dashboard."""
    stats = {
        "lesson_plan_count": 0,
        "active_access_code_count": 0,
    }

    if role == "teacher":
        lesson_plan_result = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM lesson_plans AS lp
            JOIN classes AS c
                ON lp.class_id = c.class_id
            WHERE c.teacher_id = ?
            """,
            (user_id,),
        ).fetchone()

        access_code_result = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM access_codes AS ac
            WHERE ac.teacher_id = ?
                AND ac.revoked_at IS NULL
                AND ac.access_starts_at <= CURRENT_TIMESTAMP
                AND ac.access_ends_at > CURRENT_TIMESTAMP
            """,
            (user_id,),
        ).fetchone()

        stats["lesson_plan_count"] = lesson_plan_result["count"]
        stats["active_access_code_count"] = access_code_result["count"]

    elif role == "substitute":
        lesson_plan_result = connection.execute(
            f"""
            SELECT COUNT(*) AS count
            FROM lesson_plans AS lp
            JOIN classes AS c
                ON lp.class_id = c.class_id
            WHERE {access_sql}
            """,
            access_params,
        ).fetchone()

        stats["lesson_plan_count"] = lesson_plan_result["count"]

    return stats


def get_teacher_substitute_access(connection, teacher_user_id):
    """Return redeemed, unexpired substitute grants for a teacher's classes.

    The same validity checks used by substitute classroom access apply here.
    Grants that start in the future are included as upcoming; unredeemed
    codes, expired grants, and revoked grants are excluded.
    """
    rows = connection.execute(
        """
        SELECT
            cm.class_id,
            cm.membership_id,
            cm.user_id AS substitute_user_id,
            u.fullname AS substitute_name,
            MAX(cm.starts_at, ac.access_starts_at) AS starts_at,
            MIN(cm.expires_at, ac.access_ends_at) AS expires_at,
            CASE
                WHEN cm.starts_at <= CURRENT_TIMESTAMP
                    AND ac.access_starts_at <= CURRENT_TIMESTAMP
                THEN 'active'
                ELSE 'upcoming'
            END AS status
        FROM class_members AS cm
        JOIN classes AS c ON c.class_id = cm.class_id
        JOIN users AS u ON u.user_id = cm.user_id
        JOIN access_codes AS ac ON ac.access_code_id = cm.access_code_id
        WHERE c.teacher_id = ?
            AND cm.access_role = 'substitute'
            AND u.role = 'substitute'
            AND cm.revoked_at IS NULL
            AND ac.revoked_at IS NULL
            AND ac.redeemed_by = cm.user_id
            AND cm.starts_at IS NOT NULL
            AND cm.expires_at > CURRENT_TIMESTAMP
            AND ac.access_ends_at > CURRENT_TIMESTAMP
        ORDER BY
            cm.class_id,
            CASE
                WHEN cm.starts_at <= CURRENT_TIMESTAMP
                    AND ac.access_starts_at <= CURRENT_TIMESTAMP
                THEN 0 ELSE 1 END,
            expires_at,
            u.fullname
        """,
        (teacher_user_id,),
    ).fetchall()

    access_by_class = {}
    for row in rows:
        grant = dict(row)
        class_id = grant.pop("class_id")
        access_by_class.setdefault(class_id, []).append(grant)
    return access_by_class


def validate_new_class(data):
    """Validate the class name, period, and room from a creation request."""
    if not isinstance(data, dict):
        return None, "Invalid JSON body."

    if set(data) - {"name", "period", "room"}:
        return None, "Unknown class fields provided."

    name = data.get("name")
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 200:
        return None, "name must be a nonempty string of at most 200 characters."

    period = data.get("period")
    if period is not None and (
        isinstance(period, bool) or not isinstance(period, int) or not 1 <= period <= 20
    ):
        return None, "period must be an integer from 1 to 20 or null."

    room = data.get("room")
    if room is not None and (not isinstance(room, str) or len(room.strip()) > 100):
        return None, "room must be a string of at most 100 characters or null."
    if isinstance(room, str):
        room = room.strip() or None

    return {"name": name.strip(), "period": period, "room": room}, None


@substitute_handoff.app.route("/api/v1/classes", methods=["GET"])
def get_classes():
    """Return accessible classes and dashboard statistics."""
    connection = substitute_handoff.model.get_db()
    user = get_authenticated_user(connection)
    if user is None:
        return error_response("Unauthorized", 401)

    user_id = user["user_id"]
    role = user["role"]
    access_sql, access_params = get_class_access(user_id, role)

    classes = connection.execute(
        f"""
        SELECT
            c.class_id,
            c.class_uuid,
            c.name,
            c.period,
            c.room,
            s.name AS school_name,
            COUNT(DISTINCT e.student_id) AS student_count
        FROM classes AS c
        JOIN schools AS s
            ON c.school_id = s.school_id
        LEFT JOIN class_enrollments AS e
            ON c.class_id = e.class_id
        WHERE {access_sql}
        GROUP BY c.class_id
        ORDER BY c.period, c.name
        """,
        access_params,
    ).fetchall()

    stats = get_dashboard_stats(
        connection,
        user_id,
        role,
        access_sql,
        access_params,
    )

    access_by_class = (
        get_teacher_substitute_access(connection, user_id) if role == "teacher" else {}
    )
    class_list = []
    for class_row in classes:
        classroom = dict(class_row)
        if role == "teacher":
            classroom["substitute_access"] = access_by_class.get(
                classroom["class_id"], []
            )
        class_list.append(classroom)

    return flask.jsonify(
        {
            "classes": class_list,
            "stats": stats,
        }
    ), 200


@substitute_handoff.app.route("/api/v1/classes", methods=["POST"])
def create_class():
    """Create a class and a permanent membership for its teacher."""
    connection = substitute_handoff.model.get_db()
    user = get_authenticated_user(connection)
    if user is None:
        return error_response("Unauthorized", 401)
    if user["role"] != "teacher":
        return error_response("Only teachers can create classes.", 403)
    if user["school_id"] is None:
        return error_response("Your account must belong to a school.", 400)

    data, message = validate_new_class(flask.request.get_json(silent=True))
    if message:
        return error_response(message, 400)

    class_uuid = str(uuid.uuid4())
    try:
        with connection:
            cursor = connection.execute(
                """
                INSERT INTO classes
                    (class_uuid, teacher_id, school_id, name, period, room)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    class_uuid,
                    user["user_id"],
                    user["school_id"],
                    data["name"],
                    data["period"],
                    data["room"],
                ),
            )
            class_id = cursor.lastrowid
            connection.execute(
                """
                INSERT INTO class_members (class_id, user_id, access_role)
                VALUES (?, ?, 'teacher')
                """,
                (class_id, user["user_id"]),
            )
    except sqlite3.IntegrityError:
        return error_response("Unable to create class.", 409)

    return flask.jsonify(
        {
            "class_id": class_id,
            "class_uuid": class_uuid,
            "name": data["name"],
            "period": data["period"],
            "room": data["room"],
        }
    ), 201


@substitute_handoff.app.route("/api/v1/classes/<uuid:class_uuid>", methods=["DELETE"])
def delete_class(class_uuid):
    """Delete a teacher-owned class and its dependent classroom resources."""
    connection = substitute_handoff.model.get_db()
    user = get_authenticated_user(connection)
    if user is None:
        return error_response("Unauthorized", 401)
    if user["role"] != "teacher":
        return error_response("Only teachers can delete classes.", 403)

    classroom = connection.execute(
        """
        SELECT class_id
        FROM classes
        WHERE class_uuid = ? AND teacher_id = ?
        """,
        (str(class_uuid), user["user_id"]),
    ).fetchone()
    if classroom is None:
        return error_response("Class not found.", 404)

    try:
        with connection:
            connection.execute(
                "DELETE FROM classes WHERE class_id = ? AND teacher_id = ?",
                (classroom["class_id"], user["user_id"]),
            )
    except sqlite3.IntegrityError:
        return error_response("Unable to delete class.", 409)

    return flask.jsonify({"message": "Class deleted successfully."}), 200
