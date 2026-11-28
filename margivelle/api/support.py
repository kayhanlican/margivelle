"""Contact Support: email the support address, logged in or not.

The message is emailed to SUPPORT_EMAIL with Reply-To set to the sender, so
support can simply reply.  Requests are kept so the form can be limited per
sender address and in total each hour.  A hidden "website" field catches
simple bots: a filled-in honeypot is accepted but not sent.
"""

import datetime
import smtplib

import flask

import margivelle
from margivelle.api.auth import get_logged_in_user
from margivelle.api.common import (
    NAME_MAX_LENGTH,
    TITLE_MAX_LENGTH,
    clean_email,
    clean_text,
    db_time,
    read_json,
)

SUPPORT_MESSAGE_MAX_LENGTH = 5000
ROLE_NAMES = {
    "teacher": "teacher",
    "substitute": "substitute",
    "admin": "administrator",
}


def contact_us():
    """Return the sentence that points people to the support address."""
    return f"email us at {margivelle.app.config['SUPPORT_EMAIL']}"


@margivelle.app.route("/api/v1/support", methods=["GET"])
def get_support_info():
    """Return the support address, and who is asking if they are logged in."""
    user = get_logged_in_user()
    return flask.jsonify(
        {
            "email": margivelle.app.config["SUPPORT_EMAIL"],
            "user": (
                {"fullname": user["fullname"], "email": user["email"]} if user else None
            ),
        }
    ), 200


@margivelle.app.route("/api/v1/support", methods=["POST"])
def create_support_request():
    """Email a support request.  Logged-in users send as their account."""
    data = read_json(
        ("name", "email", "subject", "message", "website"), ("subject", "message")
    )
    user = get_logged_in_user()
    if user is not None:
        name, email = user["fullname"], user["email"]
        account = f"{ROLE_NAMES[user['role']]} account #{user['user_id']}" + (
            "" if user["email_verified_at"] else ", email not verified yet"
        )
    else:
        name = clean_text(data.get("name"), "name", NAME_MAX_LENGTH)
        email = clean_email(data.get("email"))
        account = None
    subject = clean_text(data["subject"], "subject", TITLE_MAX_LENGTH)
    message = clean_text(data["message"], "message", SUPPORT_MESSAGE_MAX_LENGTH)

    # Bots fill in every field, including the hidden one; people never see it.
    if data.get("website"):
        return "", 204

    config = margivelle.app.config
    connection = margivelle.model.get_db()
    hour_ago = db_time(-datetime.timedelta(hours=1))
    recent = connection.execute(
        """
        SELECT
            COUNT(*) FILTER (WHERE email = ?) AS from_sender,
            COUNT(*) AS in_total
        FROM support_requests WHERE created_at > ?
        """,
        (email, hour_ago),
    ).fetchone()
    if (
        recent["from_sender"] >= config["SUPPORT_MAX_PER_EMAIL_PER_HOUR"]
        or recent["in_total"] >= config["SUPPORT_MAX_PER_HOUR"]
    ):
        flask.abort(
            429,
            description=(
                "We've received several messages recently. Please try again "
                f"later, or {contact_us()}."
            ),
        )

    with connection:
        cursor = connection.execute(
            """
            INSERT INTO support_requests (user_id, name, email, subject, message)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user["user_id"] if user else None, name, email, subject, message),
        )
    request = {
        "name": name,
        "email": email,
        "subject": subject,
        "message": message,
        "account": account,
    }
    try:
        margivelle.mail.send_support_request_email(request)
    except (smtplib.SMTPException, OSError):
        margivelle.app.logger.exception("Could not send support request")
        # Not sent, so it should not count against the sender's limit.
        with connection:
            connection.execute(
                "DELETE FROM support_requests WHERE support_request_id = ?",
                (cursor.lastrowid,),
            )
        flask.abort(
            502,
            description=(
                f"We couldn't send your message right now. Please {contact_us()}."
            ),
        )
    return "", 204
