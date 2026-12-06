"""REST API for access codes: generate, list, share by email, revoke, redeem.

An access code is the single source of truth for substitute access.  See
auth.substitute_access_by_class() for the rule that grants access.
"""

import datetime
import secrets
import smtplib
import sqlite3

import flask

import margivelle
from margivelle.api.accounts import avatar_url
from margivelle.api.auth import (
    ALL_SHARED,
    require_login,
    require_role,
    require_school,
)
from margivelle.api.common import (
    FIRST_PERIOD_SQL,
    clean_api_datetime,
    clean_bool,
    clean_email,
    db_time,
    load_meetings,
    read_json,
    to_api_datetime,
)

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_HALF_LENGTH = 5
CODE_GENERATION_ATTEMPTS = 5


def generate_code():
    """Return a random code like K7QMX-3HTRP."""
    characters = [secrets.choice(CODE_ALPHABET) for _ in range(2 * CODE_HALF_LENGTH)]
    return (
        "".join(characters[:CODE_HALF_LENGTH])
        + "-"
        + "".join(characters[CODE_HALF_LENGTH:])
    )


def normalize_code(value):
    """Uppercase, drop spaces and hyphens, then put the hyphen back."""
    compact = value.upper().replace(" ", "").replace("-", "")
    if len(compact) <= CODE_HALF_LENGTH:
        return compact
    return compact[:CODE_HALF_LENGTH] + "-" + compact[CODE_HALF_LENGTH:]


def code_status(code, now):
    """Return revoked, expired, unused, scheduled, or active."""
    if code["revoked_at"] is not None:
        return "revoked"
    if code["ends_at"] <= now:
        return "expired"
    if code["redeemed_by"] is None:
        return "unused"
    if code["starts_at"] > now:
        return "scheduled"
    return "active"


# ---------------------------------------------------------------------------
# Loading codes and building the JSON objects
# ---------------------------------------------------------------------------


def periods_label(meetings):
    """Return "Period 3", "Periods 3, 5", or "" for a class's meetings.

    Matches periodsLabel() in js/schedule.js.
    """
    periods = sorted({m["period"] for m in meetings if m["period"] is not None})
    if not periods:
        return ""
    word = "Period" if len(periods) == 1 else "Periods"
    return f"{word} {', '.join(str(period) for period in periods)}"


def class_label(classroom):
    """Return a class name with its periods, to tell sections apart.

    classroom needs its meetings.  Matches classLabel() in
    js/pages/access/accessCodes.js.
    """
    periods = periods_label(classroom["meetings"])
    return f"{classroom['name']} · {periods}" if periods else classroom["name"]


def classes_by_code(connection, code_ids):
    """Return {access_code_id: [class, ...]} for the given codes."""
    result = {code_id: [] for code_id in code_ids}
    if not code_ids:
        return result
    placeholders = ", ".join("?" for _ in code_ids)
    rows = connection.execute(
        f"""
        SELECT
            access_code_classes.access_code_id,
            classes.class_id,
            classes.class_uuid,
            classes.name,
            classes.room
        FROM access_code_classes
        JOIN classes ON classes.class_id = access_code_classes.class_id
        WHERE access_code_classes.access_code_id IN ({placeholders})
        ORDER BY {FIRST_PERIOD_SQL}, classes.name
        """,
        tuple(code_ids),
    ).fetchall()
    meetings = load_meetings(connection, {row["class_id"] for row in rows})
    for row in rows:
        row["meetings"] = meetings[row.pop("class_id")]
        result[row.pop("access_code_id")].append(row)
    return result


def access_code_json(code, classes, now, for_teacher):
    """Return the API object for one code.

    Teachers see the code string and recipient email; substitutes see the
    teacher's name instead.
    """
    result = {
        "access_code_id": code["access_code_id"],
        "classes": classes,
        "starts_at": to_api_datetime(code["starts_at"]),
        "ends_at": to_api_datetime(code["ends_at"]),
        "shared": {
            "lesson_plans": bool(code["share_lesson_plans"]),
            "notes": bool(code["share_notes"]),
            "roster": bool(code["share_roster"]),
            "seating_chart": bool(code["share_seating_chart"]),
        },
        "substitute_name": code["substitute_name"],
        "status": code_status(code, now),
        "created_at": to_api_datetime(code["created_at"]),
        "redeemed_at": to_api_datetime(code["redeemed_at"]),
        "revoked_at": to_api_datetime(code["revoked_at"]),
    }
    if for_teacher:
        result["code"] = code["code"]
        result["recipient_email"] = code["recipient_email"]
        result["substitute_avatar_url"] = (
            avatar_url(code["substitute_avatar"])
            if code["substitute_show_photo"]
            else None
        )
    else:
        result["teacher_name"] = code["teacher_name"]
    return result


def codes_json(connection, codes, for_teacher):
    """Return the API objects for a list of code rows."""
    now = db_time()
    classes = classes_by_code(connection, [code["access_code_id"] for code in codes])
    return [
        access_code_json(code, classes[code["access_code_id"]], now, for_teacher)
        for code in codes
    ]


def get_teacher_code(connection, user, access_code_id):
    """Return one code generated by this teacher, or abort 404."""
    code = connection.execute(
        """
        SELECT
            access_codes.*,
            teachers.fullname AS teacher_name,
            substitutes.fullname AS substitute_name,
            substitutes.avatar_filename AS substitute_avatar,
            substitutes.show_photo AS substitute_show_photo
        FROM access_codes
        JOIN users AS teachers ON teachers.user_id = access_codes.teacher_id
        LEFT JOIN users AS substitutes
            ON substitutes.user_id = access_codes.redeemed_by
        WHERE access_codes.access_code_id = ? AND access_codes.teacher_id = ?
        """,
        (access_code_id, user["user_id"]),
    ).fetchone()
    if code is None:
        flask.abort(404, description="Access code not found.")
    return code


def get_redeemed_code(connection, user, access_code_id):
    """Return one code redeemed by this substitute."""
    return connection.execute(
        """
        SELECT
            access_codes.*,
            teachers.fullname AS teacher_name,
            substitutes.fullname AS substitute_name,
            substitutes.avatar_filename AS substitute_avatar,
            substitutes.show_photo AS substitute_show_photo
        FROM access_codes
        JOIN users AS teachers ON teachers.user_id = access_codes.teacher_id
        JOIN users AS substitutes ON substitutes.user_id = access_codes.redeemed_by
        WHERE access_codes.access_code_id = ? AND access_codes.redeemed_by = ?
        """,
        (access_code_id, user["user_id"]),
    ).fetchone()


# ---------------------------------------------------------------------------
# Teacher routes
# ---------------------------------------------------------------------------


def clean_shared(value):
    """Validate the four share flags: at least one, seating needs roster."""
    if not isinstance(value, dict) or set(value) != set(ALL_SHARED):
        flask.abort(
            400,
            description=(
                "shared must have exactly lesson_plans, notes, roster, "
                "and seating_chart."
            ),
        )
    shared = {key: clean_bool(value[key], f"shared.{key}") for key in ALL_SHARED}
    if not any(shared.values()):
        flask.abort(400, description="Share at least one category.")
    if shared["seating_chart"] and not shared["roster"]:
        flask.abort(
            400, description="Sharing the seating chart requires sharing the roster."
        )
    return shared


def owned_class_ids(connection, user, class_uuids):
    """Return the class ids for class_uuids, all owned by the teacher, or abort."""
    if not isinstance(class_uuids, list) or not class_uuids:
        flask.abort(400, description="Select at least one class.")
    if not all(isinstance(value, str) for value in class_uuids):
        flask.abort(400, description="class_uuids must be a list of strings.")
    class_uuids = list(dict.fromkeys(class_uuids))
    placeholders = ", ".join("?" for _ in class_uuids)
    rows = connection.execute(
        f"""
        SELECT class_id FROM classes
        WHERE teacher_id = ? AND class_uuid IN ({placeholders})
        """,
        (user["user_id"], *class_uuids),
    ).fetchall()
    if len(rows) != len(class_uuids):
        flask.abort(403, description="You do not own every selected class.")
    return [row["class_id"] for row in rows]


@margivelle.app.route("/api/v1/access-codes", methods=["POST"])
def create_access_code():
    """Generate a code for selected classes, categories, and time window."""
    user = require_login()
    require_role(user, "teacher")
    require_school(user)
    fields = ("class_uuids", "starts_at", "ends_at", "shared")
    data = read_json(fields, fields)
    connection = margivelle.model.get_db()
    class_ids = owned_class_ids(connection, user, data["class_uuids"])
    starts_at = clean_api_datetime(data["starts_at"], "starts_at")
    ends_at = clean_api_datetime(data["ends_at"], "ends_at")
    if ends_at <= starts_at:
        flask.abort(400, description="ends_at must be after starts_at.")
    if ends_at <= db_time():
        flask.abort(400, description="ends_at must be in the future.")
    shared = clean_shared(data["shared"])

    # Retry on the rare UNIQUE collision of a random code.
    for _ in range(CODE_GENERATION_ATTEMPTS):
        try:
            with connection:
                cursor = connection.execute(
                    """
                    INSERT INTO access_codes (
                        code, teacher_id, starts_at, ends_at,
                        share_lesson_plans, share_notes, share_roster,
                        share_seating_chart
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        generate_code(),
                        user["user_id"],
                        starts_at,
                        ends_at,
                        shared["lesson_plans"],
                        shared["notes"],
                        shared["roster"],
                        shared["seating_chart"],
                    ),
                )
                connection.executemany(
                    """
                    INSERT INTO access_code_classes (access_code_id, class_id)
                    VALUES (?, ?)
                    """,
                    [(cursor.lastrowid, class_id) for class_id in class_ids],
                )
            break
        except sqlite3.IntegrityError:
            continue
    else:
        flask.abort(500, description="Unable to generate a unique code.")

    code = get_teacher_code(connection, user, cursor.lastrowid)
    return flask.jsonify(codes_json(connection, [code], for_teacher=True)[0]), 201


@margivelle.app.route("/api/v1/access-codes", methods=["GET"])
def list_access_codes():
    """Teachers: codes they generated.  Substitutes: codes they redeemed."""
    user = require_login()
    require_role(user, "teacher", "substitute")
    connection = margivelle.model.get_db()
    if user["role"] == "teacher":
        codes = connection.execute(
            """
            SELECT
                access_codes.*,
                substitutes.fullname AS substitute_name,
            substitutes.avatar_filename AS substitute_avatar,
            substitutes.show_photo AS substitute_show_photo
            FROM access_codes
            LEFT JOIN users AS substitutes
                ON substitutes.user_id = access_codes.redeemed_by
            WHERE access_codes.teacher_id = ?
            ORDER BY access_codes.created_at DESC, access_codes.access_code_id DESC
            """,
            (user["user_id"],),
        ).fetchall()
    else:
        codes = connection.execute(
            """
            SELECT
                access_codes.*,
                teachers.fullname AS teacher_name,
                substitutes.fullname AS substitute_name,
            substitutes.avatar_filename AS substitute_avatar,
            substitutes.show_photo AS substitute_show_photo
            FROM access_codes
            JOIN users AS teachers ON teachers.user_id = access_codes.teacher_id
            JOIN users AS substitutes
                ON substitutes.user_id = access_codes.redeemed_by
            WHERE access_codes.redeemed_by = ?
            ORDER BY access_codes.starts_at DESC, access_codes.access_code_id DESC
            """,
            (user["user_id"],),
        ).fetchall()
    for_teacher = user["role"] == "teacher"
    return flask.jsonify(codes_json(connection, codes, for_teacher)), 200


def address_refused(error):
    """True if the mail server permanently rejected the recipient.

    Covers a refused RCPT and a 5xx reply to the message itself, which is how
    the mail service turns down addresses it won't deliver to (for example
    placeholder domains like example.com).  Server, login, and network
    problems are not the address's fault.
    """
    if isinstance(error, smtplib.SMTPRecipientsRefused):
        return True
    return isinstance(error, smtplib.SMTPDataError) and 500 <= error.smtp_code < 600


@margivelle.app.route(
    "/api/v1/access-codes/<int:access_code_id>/share", methods=["POST"]
)
def share_access_code(access_code_id):
    """Email an unused code to a substitute, then remember the address.

    recipient_email is written only after the email was sent, and only if
    the code is still unredeemed and unrevoked.
    """
    user = require_login()
    require_role(user, "teacher")
    connection = margivelle.model.get_db()
    code = get_teacher_code(connection, user, access_code_id)
    to_email = clean_email(read_json(("email",), ("email",))["email"])
    if code_status(code, db_time()) != "unused":
        flask.abort(409, description="Only unused codes can be shared.")

    classes = classes_by_code(connection, [access_code_id])[access_code_id]
    try:
        margivelle.mail.send_access_code_email(
            to_email,
            code["code"],
            code["teacher_name"],
            [class_label(classroom) for classroom in classes],
            code["starts_at"],
            code["ends_at"],
        )
    except (smtplib.SMTPException, OSError) as error:
        margivelle.app.logger.exception("Sending access code email failed")
        if address_refused(error):
            flask.abort(
                422,
                description=(
                    "Our email service refused this address, so nothing was "
                    "sent. Check that it's a real inbox, or copy the code and "
                    "send it yourself."
                ),
            )
        flask.abort(
            502,
            description=(
                "The email could not be sent. Check the address and try again, "
                "or copy the code and send it yourself."
            ),
        )

    with connection:
        cursor = connection.execute(
            """
            UPDATE access_codes
            SET recipient_email = ?, shared_at = CURRENT_TIMESTAMP
            WHERE access_code_id = ? AND redeemed_by IS NULL AND revoked_at IS NULL
            """,
            (to_email, access_code_id),
        )
    if cursor.rowcount == 0:
        margivelle.app.logger.warning(
            "Access code %s was used or revoked while its email was sent",
            access_code_id,
        )
        flask.abort(
            409,
            description="This code was used or revoked while the email was being sent.",
        )

    code = get_teacher_code(connection, user, access_code_id)
    return flask.jsonify(codes_json(connection, [code], for_teacher=True)[0]), 200


@margivelle.app.route(
    "/api/v1/access-codes/<int:access_code_id>/revoke", methods=["POST"]
)
def revoke_access_code(access_code_id):
    """Revoke a code (idempotent).  Access ends on the substitute's next request."""
    user = require_login()
    require_role(user, "teacher")
    connection = margivelle.model.get_db()
    get_teacher_code(connection, user, access_code_id)
    with connection:
        connection.execute(
            """
            UPDATE access_codes SET revoked_at = CURRENT_TIMESTAMP
            WHERE access_code_id = ? AND revoked_at IS NULL
            """,
            (access_code_id,),
        )
    code = get_teacher_code(connection, user, access_code_id)
    return flask.jsonify(codes_json(connection, [code], for_teacher=True)[0]), 200


# ---------------------------------------------------------------------------
# Substitute route
# ---------------------------------------------------------------------------


def record_wrong_code(connection, user_row, cutoff):
    """Count a wrong code, starting again at 1 after a quiet period."""
    last_failed = user_row["last_failed_code_attempt_at"]
    attempts = 1
    if last_failed is not None and last_failed > cutoff:
        attempts = user_row["failed_code_attempts"] + 1
    with connection:
        connection.execute(
            """
            UPDATE users
            SET failed_code_attempts = ?,
                last_failed_code_attempt_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
            """,
            (attempts, user_row["user_id"]),
        )


@margivelle.app.route("/api/v1/access-codes/redeem", methods=["POST"])
def redeem_access_code():
    """Redeem a code once.  Access begins at starts_at."""
    user = require_login()
    require_role(user, "substitute")
    config = margivelle.app.config
    connection = margivelle.model.get_db()

    user_row = connection.execute(
        """
        SELECT user_id, failed_code_attempts, last_failed_code_attempt_at,
            email_changed_at
        FROM users WHERE user_id = ?
        """,
        (user["user_id"],),
    ).fetchone()
    cutoff = db_time(-datetime.timedelta(minutes=config["FAILED_CODE_LOCK_MINUTES"]))
    last_failed = user_row["last_failed_code_attempt_at"]
    if (
        user_row["failed_code_attempts"] >= config["MAX_FAILED_CODE_ATTEMPTS"]
        and last_failed is not None
        and last_failed > cutoff
    ):
        flask.abort(
            429,
            description=(
                "Too many incorrect codes. "
                f"Try again in {config['FAILED_CODE_LOCK_MINUTES']} minutes."
            ),
        )

    value = read_json(("code",), ("code",))["code"]
    if not isinstance(value, str) or not value.strip():
        flask.abort(400, description="An access code is required.")
    code = connection.execute(
        """
        SELECT access_code_id, starts_at, ends_at, recipient_email, redeemed_by,
            revoked_at, COALESCE(shared_at, created_at) AS shared_at
        FROM access_codes WHERE code = ?
        """,
        (normalize_code(value),),
    ).fetchone()

    # An unknown code and a code emailed to someone else look the same.
    if code is None or (
        code["recipient_email"] is not None
        and code["recipient_email"].lower() != user["email"].lower()
    ):
        record_wrong_code(connection, user_row, cutoff)
        flask.abort(404, description="Invalid access code.")
    # An emailed code belongs to whoever had that address when it was sent.
    # Changing your email to someone else's must not let you claim their code.
    # Times have one-second precision, so a tie counts as "before".
    changed = user_row["email_changed_at"]
    if code["recipient_email"] is not None and changed and changed >= code["shared_at"]:
        flask.abort(
            403,
            description=(
                "This code was emailed before you changed your email address. "
                "Ask the teacher to share it with you again."
            ),
        )
    if code["revoked_at"] is not None:
        flask.abort(403, description="This code has been revoked.")
    # Codes left without classes before deletions revoked them share nothing.
    has_classes = connection.execute(
        "SELECT 1 FROM access_code_classes WHERE access_code_id = ? LIMIT 1",
        (code["access_code_id"],),
    ).fetchone()
    if has_classes is None:
        flask.abort(403, description="This code no longer includes any classes.")
    if code["redeemed_by"] is not None:
        flask.abort(409, description="This code has already been used.")
    if code["ends_at"] <= db_time():
        flask.abort(403, description="This code has expired.")

    with connection:
        cursor = connection.execute(
            """
            UPDATE access_codes
            SET redeemed_by = ?, redeemed_at = CURRENT_TIMESTAMP
            WHERE access_code_id = ? AND redeemed_by IS NULL
            """,
            (user["user_id"], code["access_code_id"]),
        )
        if cursor.rowcount == 0:
            flask.abort(409, description="This code has already been used.")
        connection.execute(
            "UPDATE users SET failed_code_attempts = 0 WHERE user_id = ?",
            (user["user_id"],),
        )

    redeemed = get_redeemed_code(connection, user, code["access_code_id"])
    return flask.jsonify(codes_json(connection, [redeemed], for_teacher=False)[0]), 200
