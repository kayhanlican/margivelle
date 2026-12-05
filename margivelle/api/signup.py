"""Signup: a new account exists only once its email address is verified.

POST /api/v1/accounts does not create an account.  It saves a pending
signup, emails a six-digit code, and sets a cookie that identifies this
browser's signup.  Entering the code creates the account and logs it in.
Until then the address has no account: it cannot log in, and nothing else
in the app can see it.  Leaving the verify page cancels the signup (the
page sends DELETE), so quitting is as if nothing happened, and signing up
again with the same address simply starts over.

The code and the browser token are stored only as SHA-256 hashes.  Codes
expire, are cancelled after too many wrong guesses, and can be resent after
a short wait.
"""

import datetime
import hashlib
import hmac
import secrets
import smtplib
import sqlite3

import flask

import margivelle
from margivelle.api.accounts import SIGNUP_ROLES, clean_new_password, get_user_json
from margivelle.api.auth import hash_password, set_session_cookie, start_session
from margivelle.api.common import (
    NAME_MAX_LENGTH,
    clean_email,
    clean_text,
    db_time,
    read_json,
)
from margivelle.api.verification import CODE_PATTERN, hash_code

SIGNUP_COOKIE = "margivelle_signup"
# A pending signup whose code expired this long ago is forgotten.
PENDING_LIFETIME = datetime.timedelta(hours=1)


def hash_token(token):
    """Return the stored form of a signup token."""
    return hashlib.sha256(token.encode()).hexdigest()


def new_code():
    """Return a random six-digit code."""
    return f"{secrets.randbelow(10**6):06d}"


def code_expiry():
    """Return when a code sent now expires."""
    minutes = margivelle.app.config["EMAIL_CODE_MINUTES"]
    return db_time(datetime.timedelta(minutes=minutes))


def set_signup_cookie(response, token):
    """Attach the cookie that ties this browser to its pending signup.

    It has no max_age, so the browser drops it when it closes.
    """
    response.set_cookie(
        SIGNUP_COOKIE,
        token,
        httponly=True,
        samesite="Lax",
        secure=margivelle.app.config["SESSION_COOKIE_SECURE"],
    )


def clear_signup_cookie(response):
    """Remove the pending-signup cookie."""
    response.delete_cookie(
        SIGNUP_COOKIE,
        httponly=True,
        samesite="Lax",
        secure=margivelle.app.config["SESSION_COOKIE_SECURE"],
    )


def send_code(email, fullname, code):
    """Email a signup code.  Returns whether it was sent."""
    try:
        margivelle.mail.send_verification_code_email(
            email, fullname, code, margivelle.app.config["EMAIL_CODE_MINUTES"]
        )
    except (smtplib.SMTPException, OSError):
        margivelle.app.logger.exception("Could not send signup code to %s", email)
        return False
    return True


def current_pending(connection):
    """Return this browser's pending signup row, or None."""
    token = flask.request.cookies.get(SIGNUP_COOKIE)
    if not token:
        return None
    return connection.execute(
        "SELECT * FROM pending_signups WHERE token_hash = ?", (hash_token(token),)
    ).fetchone()


def require_pending(connection):
    """Return this browser's pending signup, or abort with 404."""
    pending = current_pending(connection)
    if pending is None:
        flask.abort(
            404,
            description="This signup has ended. Create your account again.",
        )
    return pending


def pending_json(pending, sent=True):
    """Return what the verify page needs to know about a pending signup."""
    return {
        "email": pending["email"],
        "fullname": pending["fullname"],
        "role": pending["role"],
        "verification_email_sent": sent,
    }


def email_has_account(connection, email):
    """Return whether an account already uses email."""
    row = connection.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone()
    return row is not None


@margivelle.app.route("/api/v1/accounts", methods=["POST"])
def start_signup():
    """Save a signup and email its code.  No account exists yet.

    Teachers start without a school and request one after verifying.
    Administrator accounts are never created here.  Signing up again with
    the same address replaces the earlier pending signup.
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

    connection = margivelle.model.get_db()
    if email_has_account(connection, email):
        flask.abort(409, description="Email already in use.")

    token = secrets.token_urlsafe(32)
    code = new_code()
    with connection:
        # Forget signups that were abandoned long ago.
        connection.execute(
            "DELETE FROM pending_signups WHERE expires_at < ?",
            (db_time(-PENDING_LIFETIME),),
        )
        connection.execute(
            """
            INSERT INTO pending_signups
                (token_hash, fullname, email, password_hash, role,
                 code_hash, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT (email) DO UPDATE SET
                token_hash = excluded.token_hash,
                fullname = excluded.fullname,
                password_hash = excluded.password_hash,
                role = excluded.role,
                code_hash = excluded.code_hash,
                attempts = 0,
                sent_at = CURRENT_TIMESTAMP,
                expires_at = excluded.expires_at
            """,
            (
                hash_token(token),
                fullname,
                email,
                hash_password(password),
                role,
                hash_code(code),
                code_expiry(),
            ),
        )
    sent = send_code(email, fullname, code)
    pending = {"email": email, "fullname": fullname, "role": role}
    response = flask.jsonify(pending_json(pending, sent))
    set_signup_cookie(response, token)
    return response, 202


@margivelle.app.route("/api/v1/accounts/signup", methods=["GET"])
def get_pending_signup():
    """Return this browser's pending signup, for the verify page."""
    pending = require_pending(margivelle.model.get_db())
    return flask.jsonify(pending_json(pending))


@margivelle.app.route("/api/v1/accounts/signup", methods=["DELETE"])
def cancel_signup():
    """Forget this browser's pending signup, to start over."""
    connection = margivelle.model.get_db()
    pending = current_pending(connection)
    if pending is not None:
        with connection:
            connection.execute(
                "DELETE FROM pending_signups WHERE pending_signup_id = ?",
                (pending["pending_signup_id"],),
            )
    response = flask.make_response("", 204)
    clear_signup_cookie(response)
    return response


@margivelle.app.route("/api/v1/accounts/signup/verify", methods=["POST"])
def finish_signup():
    """Create the account from the pending signup once the code matches."""
    connection = margivelle.model.get_db()
    pending = require_pending(connection)

    code = read_json(("code",), ("code",))["code"]
    if not isinstance(code, str) or not CODE_PATTERN.match(code.replace(" ", "")):
        flask.abort(400, description="Enter the six-digit code from the email.")
    code = code.replace(" ", "")

    if pending["expires_at"] <= db_time():
        flask.abort(400, description="This code has expired. Send a new one.")
    max_attempts = margivelle.app.config["MAX_EMAIL_CODE_ATTEMPTS"]
    if pending["attempts"] >= max_attempts:
        flask.abort(429, description="Too many incorrect codes. Send a new one.")

    if not hmac.compare_digest(pending["code_hash"], hash_code(code)):
        with connection:
            connection.execute(
                "UPDATE pending_signups SET attempts = attempts + 1 "
                "WHERE pending_signup_id = ?",
                (pending["pending_signup_id"],),
            )
        if pending["attempts"] + 1 >= max_attempts:
            flask.abort(429, description="Too many incorrect codes. Send a new one.")
        flask.abort(
            400, description="That code is incorrect. Check the email and try again."
        )

    try:
        with connection:
            cursor = connection.execute(
                """
                INSERT INTO users
                    (fullname, email, password_hash, role, email_verified_at)
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                """,
                (
                    pending["fullname"],
                    pending["email"],
                    pending["password_hash"],
                    pending["role"],
                ),
            )
            user_id = cursor.lastrowid
            connection.execute(
                "DELETE FROM pending_signups WHERE pending_signup_id = ?",
                (pending["pending_signup_id"],),
            )
            session_id = start_session(connection, user_id)
    except sqlite3.IntegrityError:
        # Someone created an account with this address in the meantime.
        flask.abort(409, description="Email already in use.")

    response = flask.jsonify(get_user_json(connection, user_id))
    set_session_cookie(response, session_id)
    clear_signup_cookie(response)
    return response, 201


@margivelle.app.route("/api/v1/accounts/signup/resend", methods=["POST"])
def resend_signup_code():
    """Email a new code for this browser's pending signup."""
    connection = margivelle.model.get_db()
    pending = require_pending(connection)
    wait = margivelle.app.config["EMAIL_CODE_RESEND_SECONDS"]
    if pending["sent_at"] > db_time(-datetime.timedelta(seconds=wait)):
        flask.abort(429, description="Wait a minute before asking for another code.")

    code = new_code()
    with connection:
        connection.execute(
            """
            UPDATE pending_signups
            SET code_hash = ?, attempts = 0, sent_at = CURRENT_TIMESTAMP,
                expires_at = ?
            WHERE pending_signup_id = ?
            """,
            (hash_code(code), code_expiry(), pending["pending_signup_id"]),
        )
    if not send_code(pending["email"], pending["fullname"], code):
        support = margivelle.app.config["SUPPORT_EMAIL"]
        flask.abort(
            502,
            description=(
                "We couldn't send the email. Try again in a few minutes, "
                f"or contact {support}."
            ),
        )
    return "", 204
