"""REST API for accounts: signup, sessions, profile, security, and settings.

Sensitive changes (email, password) require the current password.  Security
notices about them are always emailed; they cannot be turned off.
"""

import datetime
import sqlite3

import flask

import substitute_handoff
from substitute_handoff.api.auth import (
    hash_password,
    password_matches,
    require_login,
    set_session_cookie,
    start_session,
)
from substitute_handoff.api.common import (
    DB_TIME_FORMAT,
    NAME_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    clean_bool,
    clean_email,
    clean_text,
    read_json,
    to_api_datetime,
)

SIGNUP_ROLES = ("substitute", "teacher")

# Settings a user may change, with their allowed values.  Booleans are
# stored as 0/1.
CHOICE_SETTINGS = {
    "theme": ("system", "light", "dark"),
    "text_size": ("default", "large", "xlarge"),
    "contrast": ("standard", "high"),
    "motion": ("system", "standard", "reduced"),
}
BOOLEAN_SETTINGS = ("notify_request_updates", "notify_new_requests", "show_photo")


def avatar_url(filename):
    """Return the URL of a stored profile photo, or None."""
    return f"/api/v1/avatars/{filename}" if filename else None


def get_user_json(connection, user_id):
    """Return the logged-in user's own account object.

    school is null for substitutes and for teachers who are not yet approved.
    """
    user = connection.execute(
        """
        SELECT
            users.*,
            schools.name AS school_name,
            schools.address,
            schools.city,
            schools.state,
            schools.zip_code
        FROM users
        LEFT JOIN schools ON schools.school_id = users.school_id
        WHERE users.user_id = ?
        """,
        (user_id,),
    ).fetchone()
    school = None
    if user["school_name"] is not None:
        school = {
            "name": user["school_name"],
            "address": user["address"],
            "city": user["city"],
            "state": user["state"],
            "zip_code": user["zip_code"],
        }
    return {
        "user_id": user["user_id"],
        "fullname": user["fullname"],
        "email": user["email"],
        "role": user["role"],
        "school": school,
        "avatar_url": avatar_url(user["avatar_filename"]),
        "created_at": to_api_datetime(user["created_at"]),
        "email_changed_at": to_api_datetime(user["email_changed_at"]),
        "preferences": {key: user[key] for key in CHOICE_SETTINGS},
        "notifications": {
            "request_updates": bool(user["notify_request_updates"]),
            "new_requests": bool(user["notify_new_requests"]),
        },
        "privacy": {"show_photo": bool(user["show_photo"])},
    }


def check_current_password(connection, user, password):
    """Abort 403 unless password is the user's current password."""
    row = connection.execute(
        "SELECT password_hash FROM users WHERE user_id = ?", (user["user_id"],)
    ).fetchone()
    if not isinstance(password, str) or not password_matches(
        row["password_hash"], password
    ):
        flask.abort(403, description="Your current password is incorrect.")


def clean_new_password(value):
    """Return a new password of at least PASSWORD_MIN_LENGTH characters."""
    if not isinstance(value, str) or len(value) < PASSWORD_MIN_LENGTH:
        flask.abort(
            400,
            description=(
                f"Passwords must be at least {PASSWORD_MIN_LENGTH} characters."
            ),
        )
    return value


def security_notice(to_email, fullname, what):
    """Email a mandatory security notice (logged, never blocks the change)."""
    link = substitute_handoff.mail.app_link("/settings/security")
    substitute_handoff.mail.notify(
        to_email,
        "Your Substitute Handoff account was changed",
        "\n".join(
            [
                f"Hello {fullname},",
                "",
                what,
                "",
                "If you made this change, no action is needed. If you did not, "
                "sign in, change your password, and contact your school.",
                "",
                f"Account settings: {link}",
                "",
                "Security notices are always sent and cannot be turned off.",
            ]
        ),
    )


# ---------------------------------------------------------------------------
# Signup and sessions
# ---------------------------------------------------------------------------


@substitute_handoff.app.route("/api/v1/accounts", methods=["POST"])
def create_account():
    """Create a substitute or teacher account and log it in.

    Teachers start without a school and must request access to one.
    Administrator accounts are never created here.
    """
    data = read_json(
        ("fullname", "email", "password", "role"), ("fullname", "email", "password")
    )
    fullname = clean_text(data["fullname"], "fullname", NAME_MAX_LENGTH)
    email = clean_email(data["email"])
    password = clean_new_password(data["password"])
    role = data.get("role", "substitute")
    if role not in SIGNUP_ROLES:
        flask.abort(400, description="role must be substitute or teacher.")

    connection = substitute_handoff.model.get_db()
    try:
        with connection:
            cursor = connection.execute(
                """
                INSERT INTO users (fullname, email, password_hash, role)
                VALUES (?, ?, ?, ?)
                """,
                (fullname, email, hash_password(password), role),
            )
            user_id = cursor.lastrowid
            session_id = start_session(connection, user_id)
    except sqlite3.IntegrityError:
        flask.abort(409, description="Email already in use.")

    response = flask.jsonify(get_user_json(connection, user_id))
    set_session_cookie(response, session_id)
    return response, 201


@substitute_handoff.app.route("/api/v1/accounts/sessions", methods=["POST"])
def login():
    """Log in with email and password, replacing any previous session."""
    data = read_json(("email", "password"), ("email", "password"))
    email = data["email"]
    password = data["password"]
    if not isinstance(email, str) or not isinstance(password, str):
        flask.abort(400, description="email and password must be strings.")

    connection = substitute_handoff.model.get_db()
    user = connection.execute(
        "SELECT user_id, password_hash FROM users WHERE email = ?",
        (email.strip(),),
    ).fetchone()
    # A failed login is 403, never 401, so the frontend does not treat it as
    # an expired session.
    if user is None or not password_matches(user["password_hash"], password):
        flask.abort(403, description="Wrong email or password.")

    with connection:
        connection.execute(
            "DELETE FROM sessions WHERE session_id = ?",
            (flask.request.cookies.get("session_id"),),
        )
        session_id = start_session(connection, user["user_id"])

    response = flask.jsonify(get_user_json(connection, user["user_id"]))
    set_session_cookie(response, session_id)
    return response, 200


@substitute_handoff.app.route("/api/v1/accounts/sessions", methods=["DELETE"])
def logout():
    """Log out: delete the session and clear the cookie."""
    session_id = flask.request.cookies.get("session_id")
    if session_id is not None:
        connection = substitute_handoff.model.get_db()
        with connection:
            connection.execute(
                "DELETE FROM sessions WHERE session_id = ?", (session_id,)
            )

    response = flask.make_response("", 204)
    response.delete_cookie("session_id")
    return response


@substitute_handoff.app.route("/api/v1/accounts/sessions/me", methods=["GET"])
def get_current_user():
    """Return the logged-in user, or 401."""
    user = require_login()
    connection = substitute_handoff.model.get_db()
    return flask.jsonify(get_user_json(connection, user["user_id"])), 200


# ---------------------------------------------------------------------------
# Profile and security (always the logged-in user's own account)
# ---------------------------------------------------------------------------


@substitute_handoff.app.route("/api/v1/accounts/me", methods=["PATCH"])
def update_profile():
    """Change the logged-in user's name.  Email has its own route."""
    user = require_login()
    data = read_json(("fullname",), ("fullname",))
    fullname = clean_text(data["fullname"], "fullname", NAME_MAX_LENGTH)
    connection = substitute_handoff.model.get_db()
    with connection:
        connection.execute(
            "UPDATE users SET fullname = ? WHERE user_id = ?",
            (fullname, user["user_id"]),
        )
    return flask.jsonify(get_user_json(connection, user["user_id"])), 200


@substitute_handoff.app.route("/api/v1/accounts/me/email", methods=["POST"])
def change_email():
    """Change email after confirming the current password.

    email_changed_at stops the account from redeeming codes that were
    emailed to the new address before the change.  Both addresses get a
    security notice.
    """
    user = require_login()
    data = read_json(("email", "current_password"), ("email", "current_password"))
    connection = substitute_handoff.model.get_db()
    check_current_password(connection, user, data["current_password"])
    new_email = clean_email(data["email"])
    if new_email.lower() == user["email"].lower():
        flask.abort(400, description="That is already your email address.")

    try:
        with connection:
            connection.execute(
                """
                UPDATE users SET email = ?, email_changed_at = CURRENT_TIMESTAMP
                WHERE user_id = ?
                """,
                (new_email, user["user_id"]),
            )
    except sqlite3.IntegrityError:
        flask.abort(409, description="Email already in use.")

    what = f"Your sign-in email was changed from {user['email']} to {new_email}."
    security_notice(user["email"], user["fullname"], what)
    security_notice(new_email, user["fullname"], what)
    return flask.jsonify(get_user_json(connection, user["user_id"])), 200


@substitute_handoff.app.route("/api/v1/accounts/me/password", methods=["POST"])
def change_password():
    """Change password after confirming the current one.

    Every other session is signed out.
    """
    user = require_login()
    data = read_json(
        ("current_password", "new_password"), ("current_password", "new_password")
    )
    connection = substitute_handoff.model.get_db()
    check_current_password(connection, user, data["current_password"])
    new_password = clean_new_password(data["new_password"])

    with connection:
        connection.execute(
            "UPDATE users SET password_hash = ? WHERE user_id = ?",
            (hash_password(new_password), user["user_id"]),
        )
        connection.execute(
            "DELETE FROM sessions WHERE user_id = ? AND session_id != ?",
            (user["user_id"], flask.request.cookies.get("session_id")),
        )

    security_notice(
        user["email"],
        user["fullname"],
        "Your password was changed and your other sessions were signed out.",
    )
    return "", 204


@substitute_handoff.app.route("/api/v1/accounts/me/sessions", methods=["GET"])
def get_sessions():
    """Describe the current session and count the user's other sessions."""
    user = require_login()
    connection = substitute_handoff.model.get_db()
    session_id = flask.request.cookies.get("session_id")
    current = connection.execute(
        "SELECT created_at FROM sessions WHERE session_id = ?", (session_id,)
    ).fetchone()
    others = connection.execute(
        """
        SELECT COUNT(*) AS count FROM sessions
        WHERE user_id = ? AND session_id != ?
        """,
        (user["user_id"], session_id),
    ).fetchone()
    hours = substitute_handoff.app.config["SESSION_LIFETIME_HOURS"]
    started = datetime.datetime.strptime(current["created_at"], DB_TIME_FORMAT)
    expires = (started + datetime.timedelta(hours=hours)).strftime(DB_TIME_FORMAT)
    return flask.jsonify(
        {
            "current": {
                "started_at": to_api_datetime(current["created_at"]),
                "expires_at": to_api_datetime(expires),
            },
            "other_sessions": others["count"],
            "lifetime_hours": hours,
        }
    ), 200


@substitute_handoff.app.route("/api/v1/accounts/me/sessions/others", methods=["DELETE"])
def sign_out_other_sessions():
    """Sign out every session except this one."""
    user = require_login()
    connection = substitute_handoff.model.get_db()
    with connection:
        connection.execute(
            "DELETE FROM sessions WHERE user_id = ? AND session_id != ?",
            (user["user_id"], flask.request.cookies.get("session_id")),
        )
    return "", 204


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------


@substitute_handoff.app.route("/api/v1/accounts/me/settings", methods=["PATCH"])
def update_settings():
    """Change appearance, accessibility, notification, and privacy settings."""
    user = require_login()
    data = read_json((*CHOICE_SETTINGS, *BOOLEAN_SETTINGS))
    values = {}
    for key, choices in CHOICE_SETTINGS.items():
        if key in data:
            if data[key] not in choices:
                flask.abort(
                    400, description=f"{key} must be one of: {', '.join(choices)}."
                )
            values[key] = data[key]
    for key in BOOLEAN_SETTINGS:
        if key in data:
            values[key] = int(clean_bool(data[key], key))

    connection = substitute_handoff.model.get_db()
    settings = connection.execute(
        """
        SELECT theme, text_size, contrast, motion, notify_request_updates,
            notify_new_requests, show_photo
        FROM users WHERE user_id = ?
        """,
        (user["user_id"],),
    ).fetchone()
    settings.update(values)
    with connection:
        connection.execute(
            """
            UPDATE users
            SET theme = ?, text_size = ?, contrast = ?, motion = ?,
                notify_request_updates = ?, notify_new_requests = ?,
                show_photo = ?
            WHERE user_id = ?
            """,
            (
                settings["theme"],
                settings["text_size"],
                settings["contrast"],
                settings["motion"],
                settings["notify_request_updates"],
                settings["notify_new_requests"],
                settings["show_photo"],
                user["user_id"],
            ),
        )
    return flask.jsonify(get_user_json(connection, user["user_id"])), 200
