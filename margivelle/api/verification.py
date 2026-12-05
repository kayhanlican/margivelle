"""Email verification for existing accounts: a code sent to a changed address.

An account whose email changes cannot use Margivelle until the code sent to
the new address is entered (see require_login in auth.py).  New signups are
verified before the account exists; see signup.py.  Codes are stored
only as a SHA-256 hash, expire, and are cancelled after too many wrong
guesses; a new one can be requested after a short wait.
"""

import datetime
import hashlib
import hmac
import re
import secrets
import smtplib

import flask

import margivelle
from margivelle.api.accounts import get_user_json
from margivelle.api.auth import require_login
from margivelle.api.common import db_time, read_json

CODE_PATTERN = re.compile(r"^\d{6}$")


def hash_code(code):
    """Return the stored form of a code."""
    return hashlib.sha256(code.encode()).hexdigest()


def sent_recently(connection, user_id):
    """Return whether a code was sent to this user within the resend wait."""
    wait = margivelle.app.config["EMAIL_CODE_RESEND_SECONDS"]
    row = connection.execute(
        "SELECT sent_at FROM email_verifications WHERE user_id = ?", (user_id,)
    ).fetchone()
    return row is not None and row["sent_at"] > db_time(
        -datetime.timedelta(seconds=wait)
    )


def start_verification(connection, user_id, email, fullname):
    """Replace the user's code with a new one for email and send it.

    Call after the account change is committed.  Returns whether the email
    was sent; if not, the user can ask for a new code.
    """
    config = margivelle.app.config
    code = f"{secrets.randbelow(10**6):06d}"
    expires_at = db_time(datetime.timedelta(minutes=config["EMAIL_CODE_MINUTES"]))
    with connection:
        connection.execute(
            """
            INSERT INTO email_verifications (user_id, email, code_hash, expires_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT (user_id) DO UPDATE SET
                email = excluded.email,
                code_hash = excluded.code_hash,
                attempts = 0,
                sent_at = CURRENT_TIMESTAMP,
                expires_at = excluded.expires_at
            """,
            (user_id, email, hash_code(code), expires_at),
        )
    try:
        margivelle.mail.send_verification_code_email(
            email, fullname, code, config["EMAIL_CODE_MINUTES"]
        )
    except (smtplib.SMTPException, OSError):
        margivelle.app.logger.exception("Could not send verification code to %s", email)
        return False
    return True


@margivelle.app.route("/api/v1/accounts/me/verify-email", methods=["POST"])
def verify_email():
    """Verify the account's email with the code that was sent to it."""
    user = require_login(allow_unverified=True)
    connection = margivelle.model.get_db()
    if user["email_verified_at"] is not None:
        return flask.jsonify(get_user_json(connection, user["user_id"])), 200

    code = read_json(("code",), ("code",))["code"]
    if not isinstance(code, str) or not CODE_PATTERN.match(code.replace(" ", "")):
        flask.abort(400, description="Enter the six-digit code from the email.")
    code = code.replace(" ", "")

    row = connection.execute(
        "SELECT email, code_hash, attempts, expires_at "
        "FROM email_verifications WHERE user_id = ?",
        (user["user_id"],),
    ).fetchone()
    # A code sent to an earlier address no longer counts.
    if row is None or row["email"].lower() != user["email"].lower():
        flask.abort(400, description="There is no active code. Send a new one.")
    if row["expires_at"] <= db_time():
        flask.abort(400, description="This code has expired. Send a new one.")
    max_attempts = margivelle.app.config["MAX_EMAIL_CODE_ATTEMPTS"]
    if row["attempts"] >= max_attempts:
        flask.abort(429, description="Too many incorrect codes. Send a new one.")

    if not hmac.compare_digest(row["code_hash"], hash_code(code)):
        with connection:
            connection.execute(
                "UPDATE email_verifications SET attempts = attempts + 1 "
                "WHERE user_id = ?",
                (user["user_id"],),
            )
        if row["attempts"] + 1 >= max_attempts:
            flask.abort(429, description="Too many incorrect codes. Send a new one.")
        flask.abort(
            400, description="That code is incorrect. Check the email and try again."
        )

    with connection:
        connection.execute(
            "UPDATE users SET email_verified_at = CURRENT_TIMESTAMP WHERE user_id = ?",
            (user["user_id"],),
        )
        connection.execute(
            "DELETE FROM email_verifications WHERE user_id = ?", (user["user_id"],)
        )
    return flask.jsonify(get_user_json(connection, user["user_id"])), 200


@margivelle.app.route("/api/v1/accounts/me/verify-email/resend", methods=["POST"])
def resend_verification_email():
    """Send a new code, replacing the previous one."""
    user = require_login(allow_unverified=True)
    connection = margivelle.model.get_db()
    if user["email_verified_at"] is not None:
        flask.abort(409, description="Your email address is already verified.")
    if sent_recently(connection, user["user_id"]):
        flask.abort(429, description="Wait a minute before asking for another code.")
    if not start_verification(
        connection, user["user_id"], user["email"], user["fullname"]
    ):
        support = margivelle.app.config["SUPPORT_EMAIL"]
        flask.abort(
            502,
            description=(
                "We couldn't send the email. Try again in a few minutes, "
                f"or contact {support}."
            ),
        )
    return "", 204
