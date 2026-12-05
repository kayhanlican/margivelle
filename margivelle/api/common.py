"""Shared API pieces: JSON errors, input validation, and datetime helpers.

Every validation function either returns a cleaned value or calls
flask.abort(400) with a message that names the field.
"""

import datetime
import re

import flask
import werkzeug.exceptions

import margivelle

# Field limits shared by create and update routes.
NAME_MAX_LENGTH = 200
ROOM_MAX_LENGTH = 100
PERIOD_MIN = 1
PERIOD_MAX = 20
TITLE_MAX_LENGTH = 200
CONTENT_MAX_LENGTH = 10000
CHART_DIMENSION_MAX = 100
CHART_SEATS_MAX = 1000
PASSWORD_MIN_LENGTH = 8
EMAIL_MAX_LENGTH = 254

DB_TIME_FORMAT = "%Y-%m-%d %H:%M:%S"
DATE_PATTERN = re.compile(r"\d{4}-\d{2}-\d{2}")
TIME_PATTERN = re.compile(r"([01]\d|2[0-3]):[0-5]\d")
# School days a class can meet on, in calendar order.
WEEKDAYS = ("mon", "tue", "wed", "thu", "fri")
MEETING_FIELDS = ("weekday", "period", "start_time", "end_time")


# ---------------------------------------------------------------------------
# Error handlers
# ---------------------------------------------------------------------------


@margivelle.app.errorhandler(werkzeug.exceptions.HTTPException)
def handle_http_error(error):
    """Return API errors as JSON; leave other pages to Flask."""
    if not flask.request.path.startswith("/api/"):
        return error
    return flask.jsonify(message=error.description, status_code=error.code), error.code


@margivelle.app.errorhandler(Exception)
def handle_unexpected_error(error):
    """Log an unexpected error and return a generic 500 response."""
    margivelle.app.logger.exception("Unhandled error: %s", error)
    if not flask.request.path.startswith("/api/"):
        return werkzeug.exceptions.InternalServerError()
    return flask.jsonify(message="Internal server error.", status_code=500), 500


# ---------------------------------------------------------------------------
# Request body validation
# ---------------------------------------------------------------------------


def read_json(allowed_fields, required_fields=()):
    """Return the JSON object body, or abort 400 if its fields are wrong."""
    data = flask.request.get_json()
    if not isinstance(data, dict):
        flask.abort(400, description="Request body must be a JSON object.")
    if not data:
        flask.abort(400, description="No fields provided.")

    unknown = set(data) - set(allowed_fields)
    if unknown:
        flask.abort(400, description=f"Unknown fields: {', '.join(sorted(unknown))}.")

    missing = set(required_fields) - set(data)
    if missing:
        flask.abort(400, description=f"Missing fields: {', '.join(sorted(missing))}.")

    for field, value in data.items():
        if not is_encodable(value):
            flask.abort(400, description=f"{field} contains invalid characters.")
    return data


def is_encodable(value):
    """Return whether every string in a JSON value is valid Unicode text.

    JSON may contain escaped lone surrogates (an unpaired high or low
    surrogate) that Python decodes but cannot encode as UTF-8, so they would
    fail later in password hashing or SQLite.
    """
    if isinstance(value, str):
        try:
            value.encode("utf-8")
        except UnicodeEncodeError:
            return False
        return True
    if isinstance(value, list):
        return all(is_encodable(item) for item in value)
    if isinstance(value, dict):
        return all(is_encodable(k) and is_encodable(v) for k, v in value.items())
    return True


def clean_text(value, field, max_length):
    """Return value stripped; it must be a non-empty string within max_length."""
    if not isinstance(value, str):
        flask.abort(400, description=f"{field} must be a string.")
    value = value.strip()
    if not value:
        flask.abort(400, description=f"{field} cannot be empty.")
    if len(value) > max_length:
        flask.abort(
            400, description=f"{field} must be at most {max_length} characters."
        )
    return value


def clean_optional_text(value, field, max_length):
    """Return value stripped, or None for null or blank text."""
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    return clean_text(value, field, max_length)


def is_int(value):
    """Return True if value is an int and not a bool."""
    return isinstance(value, int) and not isinstance(value, bool)


def clean_positive_int(value, field):
    """Return value if it is a positive integer."""
    if not is_int(value) or value < 1:
        flask.abort(400, description=f"{field} must be a positive integer.")
    return value


def clean_period(value):
    """Return a class period (an integer from PERIOD_MIN to PERIOD_MAX) or None."""
    if value is None:
        return None
    if not is_int(value) or not PERIOD_MIN <= value <= PERIOD_MAX:
        flask.abort(
            400,
            description=(
                f"period must be an integer from {PERIOD_MIN} to {PERIOD_MAX} or null."
            ),
        )
    return value


def clean_bool(value, field):
    """Return value if it is true or false (0 and 1 are rejected)."""
    if not isinstance(value, bool):
        flask.abort(400, description=f"{field} must be true or false.")
    return value


def clean_email(value):
    """Return a stripped email address with one @ and text on both sides."""
    email = clean_text(value, "email", EMAIL_MAX_LENGTH)
    local, _, domain = email.partition("@")
    if not local or not domain or "@" in domain:
        flask.abort(400, description="email must be a valid email address.")
    return email


def clean_date(value, field):
    """Return a calendar date string in YYYY-MM-DD format."""
    if not isinstance(value, str) or not DATE_PATTERN.fullmatch(value):
        flask.abort(400, description=f"{field} must be a date in YYYY-MM-DD format.")
    try:
        datetime.date.fromisoformat(value)
    except ValueError:
        flask.abort(400, description=f"{field} is not a valid date.")
    return value


def clean_api_datetime(value, field):
    """Convert a timezone-aware ISO 8601 string to database time text (UTC)."""
    if not isinstance(value, str):
        flask.abort(400, description=f"{field} must be an ISO 8601 datetime.")
    try:
        parsed = datetime.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        flask.abort(400, description=f"{field} must be an ISO 8601 datetime.")
    if parsed.tzinfo is None:
        flask.abort(400, description=f"{field} must include a timezone.")
    try:
        utc = parsed.astimezone(datetime.UTC)
    except OverflowError:
        # Near year 1 or 9999 an offset can push the UTC time out of range.
        flask.abort(400, description=f"{field} is out of range.")
    return utc.strftime(DB_TIME_FORMAT)


def clean_time(value, field):
    """Return a 24-hour "HH:MM" time, or None."""
    if value is None:
        return None
    if not isinstance(value, str) or not TIME_PATTERN.fullmatch(value):
        flask.abort(400, description=f"{field} must be a time in HH:MM format.")
    return value


def clean_meeting(item):
    """Return one meeting: a weekday with an optional period and times."""
    if (
        not isinstance(item, dict)
        or "weekday" not in item
        or set(item) - set(MEETING_FIELDS)
    ):
        flask.abort(
            400,
            description=(
                "Each meeting has a weekday and may have a period, "
                "start_time, and end_time."
            ),
        )
    if item["weekday"] not in WEEKDAYS:
        flask.abort(
            400, description="weekday must be one of " + ", ".join(WEEKDAYS) + "."
        )
    start = clean_time(item.get("start_time"), "start_time")
    end = clean_time(item.get("end_time"), "end_time")
    if (start is None) != (end is None):
        flask.abort(400, description="Give both a start and an end time, or neither.")
    if start is not None and end <= start:
        flask.abort(400, description="end_time must be after start_time.")
    return {
        "weekday": item["weekday"],
        "period": clean_period(item.get("period")),
        "start_time": start,
        "end_time": end,
    }


def clean_meetings(value):
    """Return a class's meetings in weekday order, at most one per weekday."""
    if not isinstance(value, list):
        flask.abort(400, description="meetings must be a list.")
    meetings = {}
    for item in value:
        meeting = clean_meeting(item)
        if meeting["weekday"] in meetings:
            flask.abort(400, description="Each weekday may appear only once.")
        meetings[meeting["weekday"]] = meeting
    return [meetings[day] for day in WEEKDAYS if day in meetings]


def clean_class_fields(data):
    """Validate the class fields present in data.

    This is the single validator for class fields, used by both the create
    and the update route.  Only keys present in data are returned.
    """
    cleaned = {}
    if "name" in data:
        cleaned["name"] = clean_text(data["name"], "name", NAME_MAX_LENGTH)
    if "room" in data:
        cleaned["room"] = clean_optional_text(data["room"], "room", ROOM_MAX_LENGTH)
    if "meetings" in data:
        cleaned["meetings"] = clean_meetings(data["meetings"])
    return cleaned


# ---------------------------------------------------------------------------
# Class meetings
# ---------------------------------------------------------------------------


def load_meetings(connection, class_ids):
    """Return {class_id: [meeting, ...]} in weekday order."""
    result = {class_id: [] for class_id in class_ids}
    if not result:
        return result
    placeholders = ", ".join("?" for _ in result)
    rows = connection.execute(
        f"""
        SELECT class_id, weekday, period, start_time, end_time
        FROM class_meetings WHERE class_id IN ({placeholders})
        """,
        tuple(result),
    ).fetchall()
    for row in sorted(rows, key=lambda row: WEEKDAYS.index(row["weekday"])):
        result[row.pop("class_id")].append(row)
    return result


def with_meetings(connection, rows):
    """Return class rows with their meetings, dropping the internal class_id."""
    meetings = load_meetings(connection, [row["class_id"] for row in rows])
    classes = []
    for row in rows:
        classroom = dict(row)
        classroom["meetings"] = meetings[classroom.pop("class_id")]
        classes.append(classroom)
    return classes


def save_meetings(connection, class_id, meetings):
    """Replace a class's meetings; call inside the caller's transaction."""
    connection.execute("DELETE FROM class_meetings WHERE class_id = ?", (class_id,))
    connection.executemany(
        """
        INSERT INTO class_meetings (class_id, weekday, period, start_time, end_time)
        VALUES (?, ?, ?, ?, ?)
        """,
        [
            (
                class_id,
                meeting["weekday"],
                meeting["period"],
                meeting["start_time"],
                meeting["end_time"],
            )
            for meeting in meetings
        ],
    )


# A class's lowest period, for listing classes in a sensible order.
FIRST_PERIOD_SQL = """(
    SELECT MIN(class_meetings.period) FROM class_meetings
    WHERE class_meetings.class_id = classes.class_id
)"""


# ---------------------------------------------------------------------------
# Times
# ---------------------------------------------------------------------------


def db_time(offset=datetime.timedelta(0)):
    """Return now + offset as UTC text in SQLite's CURRENT_TIMESTAMP format."""
    return (datetime.datetime.now(datetime.UTC) + offset).strftime(DB_TIME_FORMAT)


def to_api_datetime(db_text):
    """Convert database time text to ISO 8601 UTC ("...Z"), or None."""
    if db_text is None:
        return None
    return db_text.replace(" ", "T") + "Z"
