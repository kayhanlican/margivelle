"""Access code endpoints for teacher-generated substitute permissions."""

import secrets
import sqlite3
from datetime import UTC, datetime

import flask

import substitute_handoff
from substitute_handoff.api.helpers import get_current_session


def parse_utc_datetime(value):
    """Convert a timezone-aware ISO 8601 string to a UTC datetime."""
    if not isinstance(value, str):
        return None

    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None

    if parsed.tzinfo is None:
        return None

    return parsed.astimezone(UTC)


def sqlite_datetime(value):
    """Format a UTC datetime in SQLite's CURRENT_TIMESTAMP format."""
    return value.strftime("%Y-%m-%d %H:%M:%S")


@substitute_handoff.app.route("/api/v1/access-codes", methods=["POST"])
def create_access_code():
    """Create a one-substitute code for selected teacher-owned classes."""
    session = get_current_session()

    if session is None:
        return flask.jsonify({"message": "Unauthorized"}), 401

    db = substitute_handoff.model.get_db()

    teacher = db.execute(
        """
        SELECT user_id
        FROM users
        WHERE user_id = ?
          AND role = 'teacher'
        """,
        (session["user_id"],),
    ).fetchone()

    if teacher is None:
        return flask.jsonify({"message": "Only teachers can create access codes."}), 403

    data = flask.request.get_json(silent=True)

    if not isinstance(data, dict):
        return flask.jsonify({"message": "Invalid JSON body."}), 400

    class_ids = data.get("class_ids")

    if (
        not isinstance(class_ids, list)
        or not class_ids
        or any(type(class_id) is not int or class_id <= 0 for class_id in class_ids)
    ):
        return flask.jsonify({"message": "Select at least one valid class."}), 400

    class_ids = list(dict.fromkeys(class_ids))

    start = parse_utc_datetime(data.get("access_starts_at"))
    end = parse_utc_datetime(data.get("access_ends_at"))

    if start is None or end is None:
        return flask.jsonify(
            {"message": "Valid timezone-aware start and end times are required."}
        ), 400

    if end <= start:
        return flask.jsonify({"message": "Access end must be after access start."}), 400

    if end <= datetime.now(UTC):
        return flask.jsonify({"message": "Access end must be in the future."}), 400

    placeholders = ", ".join("?" for _ in class_ids)

    try:
        db.execute("BEGIN IMMEDIATE")

        owned = db.execute(
            f"""
            SELECT class_id
            FROM classes
            WHERE teacher_id = ?
              AND class_id IN ({placeholders})
            """,
            (teacher["user_id"], *class_ids),
        ).fetchall()

        if len(owned) != len(class_ids):
            db.rollback()
            return flask.jsonify(
                {"message": "You do not own every selected class."}
            ), 403

        # The UNIQUE constraint also protects against a rare code collision.
        code = "SUB-" + secrets.token_hex(12).upper()

        cursor = db.execute(
            """
            INSERT INTO access_codes
                (teacher_id, code, access_starts_at, access_ends_at)
            VALUES (?, ?, ?, ?)
            """,
            (
                teacher["user_id"],
                code,
                sqlite_datetime(start),
                sqlite_datetime(end),
            ),
        )

        access_code_id = cursor.lastrowid

        db.executemany(
            """
            INSERT INTO access_code_classes
                (access_code_id, class_id)
            VALUES (?, ?)
            """,
            [(access_code_id, class_id) for class_id in class_ids],
        )

        db.commit()

    except sqlite3.Error:
        db.rollback()
        substitute_handoff.app.logger.exception("Unable to create access code")
        return flask.jsonify({"message": "Unable to generate access code."}), 500

    return flask.jsonify(
        {
            "access_code_id": access_code_id,
            "code": code,
            "class_ids": class_ids,
            "access_starts_at": start.isoformat(),
            "access_ends_at": end.isoformat(),
        }
    ), 201


@substitute_handoff.app.route(
    "/api/v1/access-codes/redeem",
    methods=["POST"],
)
def redeem_access_code():
    """Redeem a code once, creating time-bounded substitute memberships."""
    session = get_current_session()

    if session is None:
        return flask.jsonify({"message": "Unauthorized"}), 401

    db = substitute_handoff.model.get_db()

    substitute = db.execute(
        """
        SELECT user_id
        FROM users
        WHERE user_id = ?
          AND role = 'substitute'
        """,
        (session["user_id"],),
    ).fetchone()

    if substitute is None:
        return flask.jsonify({"message": "Only substitutes can redeem codes."}), 403

    data = flask.request.get_json(silent=True)

    if not isinstance(data, dict) or not isinstance(data.get("code"), str):
        return flask.jsonify({"message": "An access code is required."}), 400

    code = data["code"].strip().upper()

    if not code:
        return flask.jsonify({"message": "An access code is required."}), 400

    try:
        db.execute("BEGIN IMMEDIATE")

        access_code = db.execute(
            """
            SELECT
                access_code_id,
                access_starts_at,
                access_ends_at,
                redeemed_by,
                revoked_at
            FROM access_codes
            WHERE code = ?
            """,
            (code,),
        ).fetchone()

        if access_code is None:
            db.rollback()
            return flask.jsonify({"message": "Invalid access code."}), 404

        if access_code["revoked_at"] is not None:
            db.rollback()
            return flask.jsonify({"message": "This code has been revoked."}), 403

        if access_code["redeemed_by"] is not None:
            db.rollback()
            return flask.jsonify(
                {"message": "This code has already been redeemed."}
            ), 409

        if access_code["access_ends_at"] <= sqlite_datetime(datetime.now(UTC)):
            db.rollback()
            return flask.jsonify({"message": "This code has expired."}), 403

        rows = db.execute(
            """
            SELECT class_id
            FROM access_code_classes
            WHERE access_code_id = ?
            """,
            (access_code["access_code_id"],),
        ).fetchall()

        if not rows:
            db.rollback()
            return flask.jsonify({"message": "This code has no classes."}), 400

        db.executemany(
            """
            INSERT INTO class_members
                (
                    class_id,
                    user_id,
                    access_role,
                    starts_at,
                    expires_at,
                    access_code_id
                )
            VALUES (?, ?, 'substitute', ?, ?, ?)
            """,
            [
                (
                    row["class_id"],
                    substitute["user_id"],
                    access_code["access_starts_at"],
                    access_code["access_ends_at"],
                    access_code["access_code_id"],
                )
                for row in rows
            ],
        )

        db.execute(
            """
            UPDATE access_codes
            SET redeemed_by = ?,
                redeemed_at = CURRENT_TIMESTAMP
            WHERE access_code_id = ?
            """,
            (
                substitute["user_id"],
                access_code["access_code_id"],
            ),
        )

        db.commit()

    except sqlite3.Error:
        db.rollback()
        substitute_handoff.app.logger.exception("Unable to redeem access code")
        return flask.jsonify({"message": "Unable to redeem access code."}), 500

    return flask.jsonify(
        {
            "message": "Access code redeemed successfully.",
            "class_ids": [row["class_id"] for row in rows],
            "access_starts_at": access_code["access_starts_at"],
            "access_ends_at": access_code["access_ends_at"],
        }
    ), 200


@substitute_handoff.app.route(
    "/api/v1/access-codes/mine",
    methods=["GET"],
)
def get_my_access_codes():
    """Return redeemed access windows with their teacher information."""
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

    if user is None or user["role"] != "substitute":
        return flask.jsonify({"message": "Forbidden"}), 403

    # Include the teacher who created each access code.
    rows = connection.execute(
        """
        SELECT
            ac.access_code_id,
            ac.teacher_id,
            teacher.fullname AS teacher_name,
            ac.access_starts_at,
            ac.access_ends_at,
            ac.revoked_at,
            c.class_id,
            c.class_uuid,
            c.name,
            c.period,
            c.room,
            s.name AS school_name
        FROM access_codes AS ac

        JOIN users AS teacher
            ON teacher.user_id = ac.teacher_id

        LEFT JOIN access_code_classes AS acc
            ON ac.access_code_id = acc.access_code_id

        LEFT JOIN classes AS c
            ON acc.class_id = c.class_id

        LEFT JOIN schools AS s
            ON c.school_id = s.school_id

        WHERE ac.redeemed_by = ?

        ORDER BY
            ac.access_starts_at DESC,
            c.period,
            c.class_id
        """,
        (session["user_id"],),
    ).fetchall()

    windows = {}

    for row in rows:
        code_id = row["access_code_id"]

        if code_id not in windows:
            windows[code_id] = {
                "access_code_id": code_id,
                "teacher_id": row["teacher_id"],
                "teacher_name": row["teacher_name"],
                "access_starts_at": row["access_starts_at"],
                "access_ends_at": row["access_ends_at"],
                "revoked_at": row["revoked_at"],
                "classes": [],
            }

        if row["class_id"] is not None:
            windows[code_id]["classes"].append(
                {
                    "class_id": row["class_id"],
                    "class_uuid": row["class_uuid"],
                    "name": row["name"],
                    "period": row["period"],
                    "room": row["room"],
                    "school_name": row["school_name"],
                }
            )

    return flask.jsonify({"access_windows": list(windows.values())}), 200
