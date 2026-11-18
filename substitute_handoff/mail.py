"""Send email: access codes, school access requests, and security notices.

When app.config["MAIL_SUPPRESS"] is true (the default in development and
tests), messages are not sent.  They are appended to SENT_EMAILS and written
to the Flask log, clearly marked as suppressed.  Set
SUBSTITUTE_HANDOFF_MAIL_SUPPRESS=0 and the SMTP variables to send real mail.
"""

import email.message
import smtplib

import substitute_handoff

SENT_EMAILS = []
SMTP_TIMEOUT_SECONDS = 10


def send_email(to_email, subject, body):
    """Send one plain-text email.  SMTP errors propagate to the caller."""
    config = substitute_handoff.app.config
    if config["MAIL_SUPPRESS"]:
        SENT_EMAILS.append({"to": to_email, "subject": subject, "body": body})
        substitute_handoff.app.logger.info(
            "[email suppressed: MAIL_SUPPRESS is on] To: %s\nSubject: %s\n%s",
            to_email,
            subject,
            body,
        )
        return

    message = email.message.EmailMessage()
    message["From"] = config["MAIL_SENDER"]
    message["To"] = to_email
    message["Subject"] = subject
    message.set_content(body)
    with smtplib.SMTP(
        config["MAIL_SERVER"], config["MAIL_PORT"], timeout=SMTP_TIMEOUT_SECONDS
    ) as server:
        server.starttls()
        if config["MAIL_USERNAME"]:
            server.login(config["MAIL_USERNAME"], config["MAIL_PASSWORD"])
        server.send_message(message)


def notify(to_email, subject, body):
    """Send a notification; log and swallow delivery failures.

    Used where the action that triggered the email has already been saved
    and must not be undone by a mail problem.  Returns True if sent.
    """
    try:
        substitute_handoff.mail.send_email(to_email, subject, body)
    except (smtplib.SMTPException, OSError):
        substitute_handoff.app.logger.exception(
            "Could not send email %r to %s", subject, to_email
        )
        return False
    return True


def app_link(path):
    """Return an absolute link into the app for use in emails."""
    return substitute_handoff.app.config["APP_BASE_URL"].rstrip("/") + path


def send_access_code_email(
    to_email, code, teacher_name, class_names, starts_at, ends_at
):
    """Email an access code to a substitute.  Errors propagate."""
    subject = f"Substitute Handoff access code from {teacher_name}"
    body = "\n".join(
        [
            f"{teacher_name} shared classroom information with you on "
            "Substitute Handoff.",
            "",
            f"Access code: {code}",
            f"Classes: {', '.join(class_names)}",
            f"Access window: {starts_at} to {ends_at} (UTC)",
            "",
            f"Go to {app_link('/login')}, log in or create an account using "
            "this email address, then enter the code under "
            "'Redeem an access code'.",
        ]
    )
    substitute_handoff.mail.send_email(to_email, subject, body)
