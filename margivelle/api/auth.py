"""Authentication and authorization helpers.

Who is logged in (sessions and passwords) and what they may see (class
permissions).  substitute_access_by_class() is the only query that decides
substitute access to a class.
"""

import datetime
import secrets

import flask
import werkzeug.security

import margivelle
from margivelle.api.common import db_time

ALL_SHARED = {
    "lesson_plans": True,
    "notes": True,
    "roster": True,
    "seating_chart": True,
}


# ---------------------------------------------------------------------------
# Passwords and sessions
# ---------------------------------------------------------------------------


def hash_password(password):
    """Return a salted Werkzeug password hash."""
    return werkzeug.security.generate_password_hash(password)


def password_matches(password_hash, password):
    """Return True if password matches the stored hash."""
    return werkzeug.security.check_password_hash(password_hash, password)


def start_session(connection, user_id):
    """Insert a new session for user_id and return its id.

    The caller runs this inside its ``with connection:`` block.
    """
    session_id = secrets.token_urlsafe(32)
    connection.execute(
        "INSERT INTO sessions (session_id, user_id) VALUES (?, ?)",
        (session_id, user_id),
    )
    return session_id


def set_session_cookie(response, session_id):
    """Attach the session cookie to response."""
    config = margivelle.app.config
    response.set_cookie(
        "session_id",
        session_id,
        max_age=config["SESSION_LIFETIME_HOURS"] * 3600,
        httponly=True,
        samesite="Lax",
        secure=config["SESSION_COOKIE_SECURE"],
    )


def get_logged_in_user():
    """Return the logged-in user, or None.

    Returns {user_id, fullname, email, role, school_id, email_verified_at}.
    An expired session is deleted and treated as logged out.
    """
    session_id = flask.request.cookies.get("session_id")
    if session_id is None:
        return None

    connection = margivelle.model.get_db()
    user = connection.execute(
        """
        SELECT
            sessions.created_at AS session_created_at,
            users.user_id,
            users.fullname,
            users.email,
            users.role,
            users.school_id,
            users.email_verified_at
        FROM sessions
        JOIN users ON users.user_id = sessions.user_id
        WHERE sessions.session_id = ?
        """,
        (session_id,),
    ).fetchone()
    if user is None:
        return None

    lifetime = margivelle.app.config["SESSION_LIFETIME_HOURS"]
    if user.pop("session_created_at") <= db_time(-datetime.timedelta(hours=lifetime)):
        with connection:
            connection.execute(
                "DELETE FROM sessions WHERE session_id = ?", (session_id,)
            )
        return None

    return user


def require_login(*, allow_unverified=False):
    """Return the logged-in user, or abort with 401.

    An account whose email is not verified yet is refused with 403, except
    on the few routes that pass allow_unverified=True: reading the account,
    verifying, changing the email, and saving appearance settings.
    """
    user = get_logged_in_user()
    if user is None:
        flask.abort(401, description="Login required.")
    if user["email_verified_at"] is None and not allow_unverified:
        flask.abort(403, description="Verify your email address to use this feature.")
    return user


def require_school(user):
    """Abort 403 unless the user belongs to a school.

    A teacher belongs to a school only after its administrator approves
    their access request, so this guards every school-owned resource.
    """
    if user["school_id"] is None:
        flask.abort(
            403,
            description=(
                "Your school hasn't approved your access yet. "
                "You can create classes once it does."
            ),
        )


def require_role(user, *roles):
    """Abort with 403 unless the user's role is one of roles."""
    if user["role"] not in roles:
        flask.abort(403, description="Your account cannot use this feature.")


# ---------------------------------------------------------------------------
# Class permissions
# ---------------------------------------------------------------------------


def substitute_access_by_class(user_id):
    """Return the classes a substitute can view right now and what is shared.

    Returns {class_id: {"lesson_plans": bool, "notes": bool, "roster": bool,
    "seating_chart": bool, "ends_at": str}}.  A substitute can view a class
    while they hold an active code for it: redeemed by them, not revoked, and
    starts_at <= now < ends_at.  Several active codes for one class give the
    union of their shared categories.
    """
    connection = margivelle.model.get_db()
    rows = connection.execute(
        """
        SELECT
            access_code_classes.class_id,
            MAX(access_codes.share_lesson_plans) AS lesson_plans,
            MAX(access_codes.share_notes) AS notes,
            MAX(access_codes.share_roster) AS roster,
            MAX(access_codes.share_seating_chart) AS seating_chart,
            MAX(access_codes.ends_at) AS ends_at
        FROM access_codes
        JOIN access_code_classes
            ON access_code_classes.access_code_id = access_codes.access_code_id
        WHERE access_codes.redeemed_by = ?
            AND access_codes.revoked_at IS NULL
            AND access_codes.starts_at <= CURRENT_TIMESTAMP
            AND access_codes.ends_at > CURRENT_TIMESTAMP
        GROUP BY access_code_classes.class_id
        """,
        (user_id,),
    ).fetchall()
    return {
        row["class_id"]: {
            "lesson_plans": bool(row["lesson_plans"]),
            "notes": bool(row["notes"]),
            "roster": bool(row["roster"]),
            "seating_chart": bool(row["seating_chart"]),
            "ends_at": row["ends_at"],
        }
        for row in rows
    }


def get_class(class_uuid):
    """Return the class with this UUID and its teacher and school, or abort 404."""
    connection = margivelle.model.get_db()
    classroom = connection.execute(
        """
        SELECT
            classes.class_id,
            classes.class_uuid,
            classes.teacher_id,
            classes.name,
            classes.period,
            classes.room,
            teachers.fullname AS teacher_name,
            schools.name AS school_name
        FROM classes
        JOIN users AS teachers ON teachers.user_id = classes.teacher_id
        JOIN schools ON schools.school_id = teachers.school_id
        WHERE classes.class_uuid = ?
        """,
        (str(class_uuid),),
    ).fetchone()
    if classroom is None:
        flask.abort(404, description="Class not found.")
    return classroom


def get_owned_class(user, class_uuid):
    """Return the class if user is its teacher; otherwise abort 404."""
    classroom = get_class(class_uuid)
    if user["role"] != "teacher" or classroom["teacher_id"] != user["user_id"]:
        flask.abort(404, description="Class not found.")
    return classroom


def get_viewable_class(user, class_uuid):
    """Return (classroom, shared) for a class the user may view, or abort 404.

    The owning teacher sees every category.  A substitute sees the categories
    shared by their active codes.  Everyone else gets 404.
    """
    classroom = get_class(class_uuid)
    if user["role"] == "teacher" and classroom["teacher_id"] == user["user_id"]:
        return classroom, dict(ALL_SHARED)

    access = None
    if user["role"] == "substitute":
        access = substitute_access_by_class(user["user_id"]).get(classroom["class_id"])
    if access is None:
        flask.abort(404, description="Class not found.")
    return classroom, {key: access[key] for key in ALL_SHARED}
