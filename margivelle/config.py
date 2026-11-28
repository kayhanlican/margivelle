"""Margivelle configuration.

Code reads these settings through margivelle.app.config so tests can
override them.
"""

import os
import pathlib

# Root of this application, useful if it doesn't occupy an entire domain
APPLICATION_ROOT = "/"

# Database file is var/margivelle.sqlite3.  Set
# MARGIVELLE_DATABASE to use another file, so end-to-end tests never
# touch the development database.
MARGIVELLE_ROOT = pathlib.Path(__file__).resolve().parent.parent
DATABASE_FILENAME = pathlib.Path(
    os.environ.get(
        "MARGIVELLE_DATABASE",
        MARGIVELLE_ROOT / "var" / "margivelle.sqlite3",
    )
)

# Login sessions.  Set MARGIVELLE_SESSION_COOKIE_SECURE=1 when the site is
# served over HTTPS, so browsers send the session cookie only over HTTPS.  It
# is off by default because local development uses plain http://localhost.
SESSION_LIFETIME_HOURS = 24
SESSION_COOKIE_SECURE = os.environ.get("MARGIVELLE_SESSION_COOKIE_SECURE", "0") == "1"

# Wrong access-code limit: this many consecutive wrong codes, each less than
# FAILED_CODE_LOCK_MINUTES after the previous one, lock redemption until
# FAILED_CODE_LOCK_MINUTES after the last wrong code.
MAX_FAILED_CODE_ATTEMPTS = 5
FAILED_CODE_LOCK_MINUTES = 15

# Wrong passwords work the same way, per account: after MAX_FAILED_LOGIN_ATTEMPTS
# wrong passwords, each within FAILED_LOGIN_LOCK_MINUTES of the previous one,
# the account cannot log in until FAILED_LOGIN_LOCK_MINUTES after the last one.
MAX_FAILED_LOGIN_ATTEMPTS = 5
FAILED_LOGIN_LOCK_MINUTES = 15

# Email.  By default (development and tests) messages are captured and logged
# instead of sent.  Set MARGIVELLE_MAIL_SUPPRESS=0 and the SMTP
# variables to send real email.  Never commit credentials.
APP_BASE_URL = os.environ.get("MARGIVELLE_BASE_URL", "http://localhost:8000")
MAIL_SUPPRESS = os.environ.get("MARGIVELLE_MAIL_SUPPRESS", "1") == "1"
MAIL_SERVER = os.environ.get("MARGIVELLE_MAIL_SERVER", "")
MAIL_PORT = int(os.environ.get("MARGIVELLE_MAIL_PORT", "587"))
MAIL_USERNAME = os.environ.get("MARGIVELLE_MAIL_USERNAME", "")
MAIL_PASSWORD = os.environ.get("MARGIVELLE_MAIL_PASSWORD", "")
MAIL_SENDER = os.environ.get("MARGIVELLE_MAIL_SENDER", "")
# Optional address that replies to any email should go to (for example the
# support address, when MAIL_SENDER is a no-reply address).
MAIL_REPLY_TO = os.environ.get("MARGIVELLE_MAIL_REPLY_TO", "")

# Contact Support: where support requests are sent, and how often the form
# may be used (per sender address, and in total) within an hour.
SUPPORT_EMAIL = os.environ.get("MARGIVELLE_SUPPORT_EMAIL", "support@margivelle.com")
SUPPORT_MAX_PER_EMAIL_PER_HOUR = 3
SUPPORT_MAX_PER_HOUR = 30

# Email verification: a six-digit code that expires after this many
# minutes, is cancelled after this many wrong guesses, and can be resent
# at most once per RESEND seconds.
EMAIL_CODE_MINUTES = 15
MAX_EMAIL_CODE_ATTEMPTS = 5
EMAIL_CODE_RESEND_SECONDS = 60

# Profile photos are stored as files, not in SQLite.  Uploads larger than
# MAX_CONTENT_LENGTH are refused by Flask before they reach a route.  Set
# MARGIVELLE_UPLOAD_FOLDER to use another folder, so end-to-end tests never
# write into the development uploads.
UPLOAD_FOLDER = pathlib.Path(
    os.environ.get("MARGIVELLE_UPLOAD_FOLDER", MARGIVELLE_ROOT / "var" / "uploads")
)
AVATAR_MAX_BYTES = 2 * 1024 * 1024
MAX_CONTENT_LENGTH = 3 * 1024 * 1024
