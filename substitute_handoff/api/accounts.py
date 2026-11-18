"""REST API for accounts and login sessions."""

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
    NAME_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    clean_email,
    clean_text,
    read_json,
)


def get_user_json(connection, user_id):
    """Return the public user object.

    school is null for substitutes, otherwise the school's name and address.
    """
    user = connection.execute(
        """
        SELECT
            users.user_id,
            users.fullname,
            users.email,
            users.role,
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
    school = {
        "name": user.pop("school_name"),
        "address": user.pop("address"),
        "city": user.pop("city"),
        "state": user.pop("state"),
        "zip_code": user.pop("zip_code"),
    }
    user["school"] = school if school["name"] is not None else None
    return user


@substitute_handoff.app.route("/api/v1/accounts", methods=["POST"])
def create_account():
    """Create a substitute account and log it in."""
    data = read_json(
        ("fullname", "email", "password"), ("fullname", "email", "password")
    )
    fullname = clean_text(data["fullname"], "fullname", NAME_MAX_LENGTH)
    email = clean_email(data["email"])
    password = data["password"]
    if not isinstance(password, str) or len(password) < PASSWORD_MIN_LENGTH:
        flask.abort(
            400,
            description=f"password must be at least {PASSWORD_MIN_LENGTH} characters.",
        )

    connection = substitute_handoff.model.get_db()
    try:
        with connection:
            # Signup always creates a substitute; teachers and admins come
            # from seed data.
            cursor = connection.execute(
                """
                INSERT INTO users (fullname, email, password_hash, role)
                VALUES (?, ?, ?, 'substitute')
                """,
                (fullname, email, hash_password(password)),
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
