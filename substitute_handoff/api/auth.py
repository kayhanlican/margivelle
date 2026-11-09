"""REST API for account authentication and management."""

import hashlib
import hmac
import sqlite3
import uuid

import flask

import substitute_handoff
from substitute_handoff.api.helpers import get_current_session


def get_user_with_school(connection, user_id):
    """Return a user and their associated school information."""
    return connection.execute(
        """
        SELECT
            u.user_id,
            u.fullname,
            u.email,
            u.role,
            s.school_id,
            s.name AS school_name,
            s.address AS school_address,
            s.city AS school_city,
            s.state AS school_state,
            s.zip_code AS school_zip_code
        FROM users AS u
        LEFT JOIN schools AS s
            ON s.school_id = u.school_id
        WHERE u.user_id = ?
        """,
        (user_id,),
    ).fetchone()


@substitute_handoff.app.route(
    "/api/v1/accounts",
    methods=["POST"],
)
def account_create():
    """Create a substitute account."""
    connection = substitute_handoff.model.get_db()
    data = flask.request.get_json(silent=True)

    if not isinstance(data, dict):
        return flask.jsonify(
            message="Invalid request body",
            status_code=400,
        ), 400

    fullname = data.get("fullname")
    email = data.get("email")
    password = data.get("password")

    if (
        not isinstance(fullname, str)
        or not isinstance(email, str)
        or not isinstance(password, str)
        or not fullname.strip()
        or not email.strip()
        or not password
    ):
        return flask.jsonify(
            message="Missing fields",
            status_code=400,
        ), 400

    fullname = fullname.strip()
    email = email.strip()

    cur = connection.execute(
        "SELECT user_id FROM users WHERE email = ?",
        (email,),
    )

    if cur.fetchone() is not None:
        return flask.jsonify(
            message="Email already in use",
            status_code=409,
        ), 409

    algorithm = "sha512"
    salt = uuid.uuid4().hex

    hash_obj = hashlib.new(algorithm)
    hash_obj.update((salt + password).encode("utf-8"))

    password_hash = "$".join(
        [
            algorithm,
            salt,
            hash_obj.hexdigest(),
        ]
    )

    try:
        # All account types are now stored directly in users.
        # Substitutes do not need a school_id.
        cur = connection.execute(
            """
            INSERT INTO users (
                fullname,
                email,
                password_hash,
                role,
                school_id
            )
            VALUES (?, ?, ?, 'substitute', NULL)
            """,
            (fullname, email, password_hash),
        )

        user_id = cur.lastrowid

        session_id = str(uuid.uuid4())

        connection.execute(
            """
            INSERT INTO sessions (session_id, user_id)
            VALUES (?, ?)
            """,
            (session_id, user_id),
        )

        connection.commit()

    except sqlite3.IntegrityError:
        connection.rollback()
        return flask.jsonify(
            message="Email already in use",
            status_code=409,
        ), 409

    response = flask.jsonify(
        {
            "user_id": user_id,
            "fullname": fullname,
            "email": email,
            "role": "substitute",
        }
    )

    response.set_cookie(
        "session_id",
        session_id,
        httponly=True,
        samesite="Lax",
    )

    return response, 201


@substitute_handoff.app.route(
    "/api/v1/accounts/<int:user_id>",
    methods=["GET"],
)
def account_detail(user_id):
    """Return account information."""
    connection = substitute_handoff.model.get_db()
    session = get_current_session()

    if session is None:
        return flask.jsonify(
            message="Login required",
            status_code=403,
        ), 403

    if session["user_id"] != user_id:
        return flask.jsonify(
            message="Unauthorized",
            status_code=403,
        ), 403

    cur = connection.execute(
        """
        SELECT
            user_id,
            fullname,
            email,
            role,
            created_at
        FROM users
        WHERE user_id = ?
        """,
        (user_id,),
    )

    user = cur.fetchone()

    if user is None:
        return flask.jsonify(
            message="User not found",
            status_code=404,
        ), 404

    return flask.jsonify(dict(user)), 200


@substitute_handoff.app.route(
    "/api/v1/accounts/<int:user_id>",
    methods=["PATCH"],
)
def account_edit(user_id):
    """Edit account information."""
    connection = substitute_handoff.model.get_db()
    session = get_current_session()

    if session is None or session["user_id"] != user_id:
        return flask.jsonify(
            message="Unauthorized",
            status_code=403,
        ), 403

    data = flask.request.get_json(silent=True)

    if not isinstance(data, dict):
        return flask.jsonify(
            message="Invalid request",
            status_code=400,
        ), 400

    cur = connection.execute(
        """
        SELECT fullname, email
        FROM users
        WHERE user_id = ?
        """,
        (user_id,),
    )

    user = cur.fetchone()

    if user is None:
        return flask.jsonify(
            message="User not found",
            status_code=404,
        ), 404

    fullname = data.get("fullname", user["fullname"])
    email = data.get("email", user["email"])

    if (
        not isinstance(fullname, str)
        or not isinstance(email, str)
        or not fullname.strip()
        or not email.strip()
    ):
        return flask.jsonify(
            message="Invalid fields",
            status_code=400,
        ), 400

    fullname = fullname.strip()
    email = email.strip()

    cur = connection.execute(
        """
        SELECT user_id
        FROM users
        WHERE email = ?
          AND user_id != ?
        """,
        (email, user_id),
    )

    if cur.fetchone() is not None:
        return flask.jsonify(
            message="Email already in use",
            status_code=409,
        ), 409

    try:
        connection.execute(
            """
            UPDATE users
            SET fullname = ?, email = ?
            WHERE user_id = ?
            """,
            (fullname, email, user_id),
        )

        connection.commit()

    except sqlite3.IntegrityError:
        connection.rollback()
        return flask.jsonify(
            message="Email already in use",
            status_code=409,
        ), 409

    return flask.jsonify(
        {
            "user_id": user_id,
            "fullname": fullname,
            "email": email,
        }
    ), 200


@substitute_handoff.app.route(
    "/api/v1/accounts/sessions",
    methods=["POST"],
)
def account_login():
    """Log in an existing user."""
    connection = substitute_handoff.model.get_db()
    data = flask.request.get_json(silent=True)

    if not isinstance(data, dict):
        return flask.jsonify(
            message="Invalid request body",
            status_code=400,
        ), 400

    email = data.get("email")
    password = data.get("password")

    if (
        not isinstance(email, str)
        or not isinstance(password, str)
        or not email.strip()
        or not password
    ):
        return flask.jsonify(
            message="Missing email or password",
            status_code=400,
        ), 400

    cur = connection.execute(
        """
        SELECT
            user_id,
            fullname,
            email,
            role,
            password_hash
        FROM users
        WHERE email = ?
        """,
        (email.strip(),),
    )

    user = cur.fetchone()

    if user is None:
        return flask.jsonify(
            message="Wrong email or password",
            status_code=403,
        ), 403

    try:
        algorithm, salt, password_hash = user["password_hash"].split("$")

        hash_obj = hashlib.new(algorithm)
        hash_obj.update((salt + password).encode("utf-8"))

        valid_password = hmac.compare_digest(
            hash_obj.hexdigest(),
            password_hash,
        )

    except (ValueError, TypeError):
        valid_password = False

    if not valid_password:
        return flask.jsonify(
            message="Wrong email or password",
            status_code=403,
        ), 403

    old_session_id = flask.request.cookies.get("session_id")

    if old_session_id is not None:
        connection.execute(
            """
            DELETE FROM sessions
            WHERE session_id = ?
            """,
            (old_session_id,),
        )

    session_id = str(uuid.uuid4())

    connection.execute(
        """
        INSERT INTO sessions (session_id, user_id)
        VALUES (?, ?)
        """,
        (session_id, user["user_id"]),
    )

    connection.commit()

    user_info = get_user_with_school(
        connection,
        user["user_id"],
    )

    response = flask.jsonify(dict(user_info))

    response.set_cookie(
        "session_id",
        session_id,
        httponly=True,
        samesite="Lax",
    )

    return response, 200


@substitute_handoff.app.route(
    "/api/v1/accounts/sessions",
    methods=["DELETE"],
)
def account_logout():
    """Log out the current user."""
    connection = substitute_handoff.model.get_db()

    session_id = flask.request.cookies.get("session_id")

    if session_id is not None:
        connection.execute(
            """
            DELETE FROM sessions
            WHERE session_id = ?
            """,
            (session_id,),
        )
        connection.commit()

    response = flask.make_response("", 204)
    response.delete_cookie("session_id")

    return response


@substitute_handoff.app.route(
    "/api/v1/accounts/sessions/me",
    methods=["GET"],
)
def account_session():
    """Return the currently logged-in user."""
    connection = substitute_handoff.model.get_db()
    session = get_current_session()

    if session is None:
        return flask.jsonify(
            message="Login required",
            status_code=403,
        ), 403

    user = get_user_with_school(
        connection,
        session["user_id"],
    )

    if user is None:
        return flask.jsonify(
            message="User not found",
            status_code=404,
        ), 404

    return flask.jsonify(dict(user)), 200
