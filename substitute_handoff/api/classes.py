"""Class API endpoints."""

import flask

import substitute_handoff
from substitute_handoff.api.helpers import get_current_session


def get_class_access(user_id, role):
    """Return SQL condition for classes the user can view."""
    if role in ("teacher", "substitute"):
        return (
            """
            EXISTS (
                SELECT 1
                FROM class_members AS cm
                WHERE cm.class_id = c.class_id
                  AND cm.user_id = ?
                  AND cm.access_role = ?
                  AND cm.revoked_at IS NULL
                  AND (
                      cm.starts_at IS NULL
                      OR cm.starts_at <= CURRENT_TIMESTAMP
                  )
                  AND (
                      cm.expires_at IS NULL
                      OR cm.expires_at > CURRENT_TIMESTAMP
                  )
                  AND (
                      cm.access_code_id IS NULL
                      OR EXISTS (
                          SELECT 1
                          FROM access_codes AS ac
                          WHERE ac.access_code_id = cm.access_code_id
                            AND ac.revoked_at IS NULL
                      )
                  )
            )
            """,
            (user_id, role),
        )

    if role == "admin":
        return (
            """
            EXISTS (
                SELECT 1
                FROM admins AS a
                WHERE a.school_id = c.school_id
                  AND a.user_id = ?
            )
            """,
            (user_id,),
        )

    return ("0", ())


@substitute_handoff.app.route(
    "/api/v1/classes",
    methods=["GET"],
)
def get_classes():
    """Return accessible classes and dashboard statistics."""
    session = get_current_session()

    if session is None:
        return flask.jsonify({"message": "Unauthorized"}), 401

    connection = substitute_handoff.model.get_db()

    user = connection.execute(
        """
        SELECT role
        FROM users
        WHERE user_id = ?
        """,
        (session["user_id"],),
    ).fetchone()

    if user is None:
        return flask.jsonify({"message": "Unauthorized"}), 401

    access_sql, access_params = get_class_access(
        session["user_id"],
        user["role"],
    )

    classes = connection.execute(
        f"""
        SELECT
            c.class_id,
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

    stats = {
        "lesson_plan_count": 0,
        "active_access_code_count": 0,
    }

    if user["role"] == "teacher":
        lesson_plan_result = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM lesson_plans AS lp
            JOIN classes AS c
                ON lp.class_id = c.class_id
            JOIN teachers AS t
                ON c.teacher_id = t.teacher_id
            WHERE t.user_id = ?
            """,
            (session["user_id"],),
        ).fetchone()

        access_code_result = connection.execute(
            """
            SELECT COUNT(*) AS count
            FROM access_codes AS ac
            JOIN teachers AS t
                ON ac.teacher_id = t.teacher_id
            WHERE t.user_id = ?
              AND ac.revoked_at IS NULL
              AND ac.access_ends_at > CURRENT_TIMESTAMP
            """,
            (session["user_id"],),
        ).fetchone()

        stats["lesson_plan_count"] = lesson_plan_result["count"]
        stats["active_access_code_count"] = access_code_result["count"]

    return flask.jsonify(
        {
            "classes": [dict(class_row) for class_row in classes],
            "stats": stats,
        }
    ), 200


@substitute_handoff.app.route(
    "/api/v1/classes/<int:class_id>",
    methods=["GET"],
)
def get_class(class_id):
    """Return one authorized class and its classroom information."""
    session = get_current_session()

    if session is None:
        return flask.jsonify({"message": "Unauthorized"}), 401

    connection = substitute_handoff.model.get_db()

    user = connection.execute(
        """
        SELECT role
        FROM users
        WHERE user_id = ?
        """,
        (session["user_id"],),
    ).fetchone()

    if user is None:
        return flask.jsonify({"message": "Unauthorized"}), 401

    access_sql, access_params = get_class_access(
        session["user_id"],
        user["role"],
    )

    class_row = connection.execute(
        f"""
        SELECT
            c.class_id,
            c.name,
            c.period,
            c.room,
            s.name AS school_name
        FROM classes AS c
        JOIN schools AS s
            ON c.school_id = s.school_id
        WHERE c.class_id = ?
          AND {access_sql}
        """,
        (class_id, *access_params),
    ).fetchone()

    if class_row is None:
        return flask.jsonify({"message": "Class not found"}), 404

    students = connection.execute(
        """
        SELECT
            s.student_id,
            s.fullname
        FROM students AS s
        JOIN class_enrollments AS e
            ON s.student_id = e.student_id
        WHERE e.class_id = ?
        ORDER BY s.fullname
        """,
        (class_id,),
    ).fetchall()

    lesson_plans = connection.execute(
        """
        SELECT
            lesson_plan_id,
            title,
            content,
            lesson_date
        FROM lesson_plans
        WHERE class_id = ?
        ORDER BY lesson_date, lesson_plan_id
        """,
        (class_id,),
    ).fetchall()

    notes = connection.execute(
        """
        SELECT
            note_id,
            title,
            content
        FROM classroom_notes
        WHERE class_id = ?
        ORDER BY note_id
        """,
        (class_id,),
    ).fetchall()

    return flask.jsonify(
        {
            "class": dict(class_row),
            "students": [dict(student) for student in students],
            "lesson_plans": [dict(plan) for plan in lesson_plans],
            "notes": [dict(note) for note in notes],
        }
    ), 200
