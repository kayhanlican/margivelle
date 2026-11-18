"""Substitute Handoff configuration.

Code reads these settings through substitute_handoff.app.config so tests can
override them.
"""

import os
import pathlib

# Root of this application, useful if it doesn't occupy an entire domain
APPLICATION_ROOT = "/"

# Database file is var/substitute_handoff.sqlite3.  Set
# SUBSTITUTE_HANDOFF_DATABASE to use another file, so end-to-end tests never
# touch the development database.
SUBSTITUTE_HANDOFF_ROOT = pathlib.Path(__file__).resolve().parent.parent
DATABASE_FILENAME = pathlib.Path(
    os.environ.get(
        "SUBSTITUTE_HANDOFF_DATABASE",
        SUBSTITUTE_HANDOFF_ROOT / "var" / "substitute_handoff.sqlite3",
    )
)

# Login sessions
SESSION_LIFETIME_HOURS = 24
SESSION_COOKIE_SECURE = False

# Wrong access-code limit: this many consecutive wrong codes, each less than
# FAILED_CODE_LOCK_MINUTES after the previous one, lock redemption until
# FAILED_CODE_LOCK_MINUTES after the last wrong code.
MAX_FAILED_CODE_ATTEMPTS = 5
FAILED_CODE_LOCK_MINUTES = 15

# Email.  By default (development and tests) messages are captured and logged
# instead of sent.  Set SUBSTITUTE_HANDOFF_MAIL_SUPPRESS=0 and the SMTP
# variables to send real email.  Never commit credentials.
APP_BASE_URL = os.environ.get("SUBSTITUTE_HANDOFF_BASE_URL", "http://localhost:8000")
MAIL_SUPPRESS = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_SUPPRESS", "1") == "1"
MAIL_SERVER = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_SERVER", "")
MAIL_PORT = int(os.environ.get("SUBSTITUTE_HANDOFF_MAIL_PORT", "587"))
MAIL_USERNAME = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_USERNAME", "")
MAIL_PASSWORD = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_PASSWORD", "")
MAIL_SENDER = os.environ.get("SUBSTITUTE_HANDOFF_MAIL_SENDER", "")

# Profile photos are stored as files, not in SQLite.  Uploads larger than
# MAX_CONTENT_LENGTH are refused by Flask before they reach a route.
UPLOAD_FOLDER = SUBSTITUTE_HANDOFF_ROOT / "var" / "uploads"
AVATAR_MAX_BYTES = 2 * 1024 * 1024
MAX_CONTENT_LENGTH = 3 * 1024 * 1024
