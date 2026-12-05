"""Send email: access codes, substitute reports, and account notices.

When app.config["MAIL_SUPPRESS"] is true (the default in development and
tests), messages are not sent.  They are appended to SENT_EMAILS and written
to the Flask log, clearly marked as suppressed.  Set
MARGIVELLE_MAIL_SUPPRESS=0 and the SMTP variables to send real mail.
"""

import email.message
import smtplib

import margivelle

SENT_EMAILS = []
SMTP_TIMEOUT_SECONDS = 10


def send_email(to_email, subject, body, reply_to=None):
    """Send one plain-text email.  SMTP errors propagate to the caller.

    Every email comes from MAIL_SENDER.  Replies go to reply_to if given,
    otherwise to MAIL_REPLY_TO if it is set.
    """
    config = margivelle.app.config
    reply_to = reply_to or config["MAIL_REPLY_TO"] or None
    if config["MAIL_SUPPRESS"]:
        SENT_EMAILS.append(
            {"to": to_email, "subject": subject, "body": body, "reply_to": reply_to}
        )
        margivelle.app.logger.info(
            "[email suppressed: MAIL_SUPPRESS is on] To: %s\nSubject: %s\n%s",
            to_email,
            subject,
            body,
        )
        return

    message = email.message.EmailMessage()
    message["From"] = config["MAIL_SENDER"]
    message["To"] = to_email
    if reply_to:
        message["Reply-To"] = reply_to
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
        margivelle.mail.send_email(to_email, subject, body)
    except (smtplib.SMTPException, OSError):
        margivelle.app.logger.exception(
            "Could not send email %r to %s", subject, to_email
        )
        return False
    return True


def app_link(path):
    """Return an absolute link into the app for use in emails."""
    return margivelle.app.config["APP_BASE_URL"].rstrip("/") + path


def send_access_code_email(
    to_email, code, teacher_name, class_names, starts_at, ends_at
):
    """Email an access code to a substitute.  Errors propagate."""
    subject = f"Margivelle access code from {teacher_name}"
    body = "\n".join(
        [
            f"{teacher_name} shared classroom information with you on Margivelle.",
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
    margivelle.mail.send_email(to_email, subject, body)


def send_verification_code_email(to_email, fullname, code, minutes):
    """Email a six-digit code that confirms the address.  Errors propagate."""
    subject = f"Your Margivelle verification code: {code}"
    body = "\n".join(
        [
            f"Hi {fullname},",
            "",
            "Enter this code in Margivelle to verify your email address:",
            "",
            f"    {code}",
            "",
            f"The code expires in {minutes} minutes. If you didn't create a "
            "Margivelle account or change your email, you can ignore this email.",
            "",
            f"Need help? Write to {margivelle.app.config['SUPPORT_EMAIL']}.",
        ]
    )
    margivelle.mail.send_email(to_email, subject, body)


def send_support_request_email(request):
    """Forward a Contact Support message to the support address.

    Reply-To is the person who wrote it, so support can simply reply.
    request has name, email, subject, message, and account (a description
    of the logged-in account, or None).
    """
    body = "\n".join(
        [
            f"From: {request['name']} <{request['email']}>",
            f"Account: {request['account'] or 'not logged in'}",
            "",
            request["message"],
        ]
    )
    margivelle.mail.send_email(
        margivelle.app.config["SUPPORT_EMAIL"],
        f"[Support] {request['subject']}",
        body,
        reply_to=request["email"],
    )


def send_class_report_email(to_email, report, class_name, class_uuid):
    """Tell a teacher that a substitute wrote a report.  Errors propagate.

    Replies go to the substitute, so the teacher can simply answer.
    """
    subject = f"Substitute report for {class_name}: {report['report_date']}"
    lines = [
        f"{report['author_name']} wrote a report for {class_name} "
        f"({report['report_date']}).",
        "",
        "How it went:",
        report["summary"],
    ]
    for label, key in (
        ("What we covered", "covered"),
        ("Students to know about", "student_notes"),
        ("For you to follow up", "follow_up"),
    ):
        if report[key]:
            lines += ["", f"{label}:", report[key]]
    lines += ["", f"Read it in Margivelle: {app_link(f'/classes/{class_uuid}')}"]
    margivelle.mail.send_email(
        to_email, subject, "\n".join(lines), reply_to=report["author_email"]
    )
