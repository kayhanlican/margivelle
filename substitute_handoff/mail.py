"""Send access-code emails.

When app.config["MAIL_SUPPRESS"] is true (the default in development and
tests), messages are appended to SENT_EMAILS and logged instead of sent.
"""

import email.message
import smtplib

import substitute_handoff

SENT_EMAILS = []
SMTP_TIMEOUT_SECONDS = 10


def send_access_code_email(
    to_email, code, teacher_name, class_names, starts_at, ends_at
):
    """Email an access code to a substitute.

    starts_at and ends_at are display strings.  SMTP errors propagate to the
    caller, which reports them to the teacher.
    """
    config = substitute_handoff.app.config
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
            f"Go to {config['APP_BASE_URL']}/login, log in or create an account "
            "using this email address, then enter the code under "
            "'Redeem access code'.",
        ]
    )

    if config["MAIL_SUPPRESS"]:
        SENT_EMAILS.append({"to": to_email, "subject": subject, "body": body})
        substitute_handoff.app.logger.info(
            "Email to %s (not sent, MAIL_SUPPRESS):\n%s\n%s", to_email, subject, body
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
