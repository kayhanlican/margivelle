"""API endpoints for viewing and editing an individual classroom."""

import re
import sqlite3
from datetime import date

import flask

import substitute_handoff
from substitute_handoff.api.helpers import get_current_session

# ============================================================
# HELPERS
# ============================================================


def error_response(message, status):
    """Return a JSON error message with the given HTTP status code."""
    return flask.jsonify({"message": message}), status


def get_classroom(class_identifier, by_uuid=True, edit=False):
    """Find a classroom and verify the current user's permissions.

    Teachers:
        Read and edit their own classrooms.

    Substitutes:
        Read classrooms with an active, redeemed access code.

    Administrators:
        Read classrooms belonging to their school.

    Returns (database, classroom, error).
    """
    session = get_current_session()

    if session is None:
        return None, None, error_response("Unauthorized", 401)

    db = substitute_handoff.model.get_db()

    user = db.execute(
        """
        SELECT user_id, role, school_id
        FROM users
        WHERE user_id = ?
        """,
        (session["user_id"],),
    ).fetchone()

    if user is None:
        return None, None, error_response("Unauthorized", 401)

    if edit and user["role"] != "teacher":
        return None, None, error_response("Only teachers can edit classrooms.", 403)

    identifier_column = "c.class_uuid" if by_uuid else "c.class_id"

    classroom = db.execute(
        f"""
        SELECT
            c.class_id,
            c.class_uuid,
            c.teacher_id,
            c.school_id,
            c.name,
            c.period,
            c.room,
            s.name AS school_name,
            u.fullname AS teacher_name
        FROM classes AS c
        JOIN schools AS s ON s.school_id = c.school_id
        JOIN users AS u ON u.user_id = c.teacher_id
        WHERE {identifier_column} = ?
        """,
        (str(class_identifier) if by_uuid else class_identifier,),
    ).fetchone()

    if classroom is None:
        return None, None, error_response("Classroom not found.", 404)

    role = user["role"]
    user_id = user["user_id"]
    class_id = classroom["class_id"]

    if role == "teacher":
        allowed = classroom["teacher_id"] == user_id

    elif role == "admin":
        allowed = (
            user["school_id"] is not None
            and classroom["school_id"] == user["school_id"]
        )

    elif role == "substitute":
        membership = db.execute(
            """
            SELECT 1
            FROM class_members AS cm
            JOIN access_codes AS ac
              ON ac.access_code_id = cm.access_code_id
            WHERE cm.class_id = ?
              AND cm.user_id = ?
              AND cm.access_role = 'substitute'
              AND cm.revoked_at IS NULL
              AND cm.starts_at <= CURRENT_TIMESTAMP
              AND cm.expires_at > CURRENT_TIMESTAMP
              AND ac.revoked_at IS NULL
              AND ac.redeemed_by = ?
              AND ac.access_starts_at <= CURRENT_TIMESTAMP
              AND ac.access_ends_at > CURRENT_TIMESTAMP
            LIMIT 1
            """,
            (class_id, user_id, user_id),
        ).fetchone()

        allowed = membership is not None

    else:
        allowed = False

    if not allowed:
        return None, None, error_response("Classroom not found or access denied.", 404)

    return db, dict(classroom), None


def editable_classroom(class_uuid):
    """Find a classroom that the current teacher is authorized to edit."""
    return get_classroom(class_uuid, by_uuid=True, edit=True)


def read_json(allowed_fields, required_fields=()):
    """Validate the structure of an incoming JSON object."""
    data = flask.request.get_json(silent=True)

    if not isinstance(data, dict):
        return None, error_response("Invalid JSON body.", 400)

    if not data:
        return None, error_response("No fields provided.", 400)

    unknown = set(data) - set(allowed_fields)

    if unknown:
        return None, error_response(
            f"Unknown fields: {', '.join(sorted(unknown))}", 400
        )

    missing = set(required_fields) - set(data)

    if missing:
        return None, error_response(
            f"Missing fields: {', '.join(sorted(missing))}", 400
        )

    return data, None


def validate_string(value, field, maximum=10000):
    """Strip and validate a required string with a maximum length."""
    if not isinstance(value, str):
        return None, f"{field} must be a string."

    value = value.strip()

    if not value:
        return None, f"{field} cannot be empty."

    if len(value) > maximum:
        return None, f"{field} is too long."

    return value, None


def validate_material(data):
    """Validate lesson-plan or classroom-note fields before saving."""
    cleaned = {}

    for field, value in data.items():
        if field in ("title", "content"):
            maximum = 200 if field == "title" else 10000

            cleaned[field], message = validate_string(value, field, maximum)

            if message:
                return None, message

        elif field == "lesson_date":
            if not isinstance(value, str) or not re.fullmatch(
                r"\d{4}-\d{2}-\d{2}", value
            ):
                return None, "lesson_date must be YYYY-MM-DD."

            try:
                date.fromisoformat(value)
            except ValueError:
                return None, "Invalid lesson_date."

            cleaned[field] = value

    return cleaned, None


# ============================================================
# GET CLASSROOM DETAILS
# ============================================================


def classroom_details(class_identifier, by_uuid=True):
    """Return a classroom and its students, materials, and seating charts."""
    db, classroom, error = get_classroom(class_identifier, by_uuid=by_uuid)

    if error:
        return error

    class_id = classroom["class_id"]

    students = db.execute(
        """
        SELECT s.student_id, s.fullname
        FROM students AS s
        JOIN class_enrollments AS ce
          ON ce.student_id = s.student_id
        WHERE ce.class_id = ?
        ORDER BY s.fullname
        """,
        (class_id,),
    ).fetchall()

    lesson_plans = db.execute(
        """
        SELECT
            lesson_plan_id,
            class_id,
            title,
            content,
            lesson_date,
            created_at,
            updated_at
        FROM lesson_plans
        WHERE class_id = ?
        ORDER BY lesson_date, lesson_plan_id
        """,
        (class_id,),
    ).fetchall()

    notes = db.execute(
        """
        SELECT
            note_id,
            class_id,
            title,
            content,
            created_at,
            updated_at
        FROM classroom_notes
        WHERE class_id = ?
        ORDER BY note_id DESC
        """,
        (class_id,),
    ).fetchall()

    charts = db.execute(
        """
        SELECT seating_chart_id, class_id, name, row_count, column_count, created_at
        FROM seating_charts
        WHERE class_id = ?
        ORDER BY seating_chart_id
        """,
        (class_id,),
    ).fetchall()

    seating_charts = []

    for chart in charts:
        assignments = db.execute(
            """
            SELECT
                sa.seating_assignment_id,
                sa.student_id,
                s.fullname AS student_name,
                sa.row,
                sa.column
            FROM seating_assignments AS sa
            JOIN students AS s
              ON s.student_id = sa.student_id
            WHERE sa.seating_chart_id = ?
            ORDER BY sa.row, sa.column
            """,
            (chart["seating_chart_id"],),
        ).fetchall()

        seating_charts.append(
            {
                **dict(chart),
                "assignments": [dict(a) for a in assignments],
            }
        )

    session = get_current_session()

    can_edit = (
        session is not None
        and classroom["teacher_id"] == session["user_id"]
        and db.execute(
            "SELECT role FROM users WHERE user_id = ?",
            (session["user_id"],),
        ).fetchone()["role"]
        == "teacher"
    )

    return flask.jsonify(
        {
            "class": classroom,
            "students": [dict(s) for s in students],
            "lesson_plans": [dict(p) for p in lesson_plans],
            "notes": [dict(n) for n in notes],
            "seating_charts": seating_charts,
            "permissions": {
                "can_edit": can_edit,
            },
        }
    ), 200


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>",
    methods=["GET"],
)
def get_classroom_by_uuid(class_uuid):
    """Retrieve a classroom by its public UUID."""
    return classroom_details(class_uuid)


@substitute_handoff.app.route(
    "/api/v1/classes/<int:class_id>",
    methods=["GET"],
)
def get_classroom_by_id(class_id):
    """Preserve compatibility with numeric classroom URLs."""
    return classroom_details(class_id, by_uuid=False)


def validate_classroom_fields(data):
    """Validate a partial update to classroom metadata."""
    cleaned = {}
    if "name" in data:
        name, message = validate_string(data["name"], "name", 200)
        if message:
            return None, message
        cleaned["name"] = name

    if "period" in data:
        period = data["period"]
        if period is not None and (
            not isinstance(period, int) or isinstance(period, bool) or period < 1
        ):
            return None, "period must be a positive integer or null."
        cleaned["period"] = period

    if "room" in data:
        room = data["room"]
        if room is not None and not isinstance(room, str):
            return None, "room must be a string or null."
        if isinstance(room, str) and len(room) > 200:
            return None, "room is too long."
        cleaned["room"] = room.strip() if room else None

    return cleaned, None


# ============================================================
# UPDATE CLASSROOM INFORMATION
# ============================================================


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>",
    methods=["PATCH"],
)
def update_classroom(class_uuid):
    """Update the name, period, or room of a teacher-owned classroom."""
    db, classroom, error = editable_classroom(class_uuid)
    if error:
        return error

    data, error = read_json(("name", "period", "room"))
    if error:
        return error

    cleaned, message = validate_classroom_fields(data)
    if message:
        return error_response(message, 400)

    assignments = ", ".join(f"{field} = ?" for field in cleaned)
    with db:
        db.execute(
            f"UPDATE classes SET {assignments} WHERE class_id = ?",
            (*cleaned.values(), classroom["class_id"]),
        )

    return flask.jsonify({"message": "Classroom updated successfully."}), 200


# ============================================================
# LESSON PLANS AND CLASSROOM NOTES
# ============================================================


def validated_material_request(fields):
    """Read and validate a partial lesson-plan or note update."""
    data, error = read_json(fields)
    if error:
        return None, error
    cleaned, message = validate_material(data)
    if message:
        return None, error_response(message, 400)
    return cleaned, None


MATERIALS = {
    "lesson-plans": {
        "table": "lesson_plans",
        "id": "lesson_plan_id",
        "fields": ("title", "content", "lesson_date"),
        "response": "lesson_plan",
    },
    "notes": {
        "table": "classroom_notes",
        "id": "note_id",
        "fields": ("title", "content"),
        "response": "note",
    },
}


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>/<resource>",
    methods=["POST"],
)
def create_classroom_material(class_uuid, resource):
    """Create a lesson plan or note in a teacher-owned classroom."""
    config = MATERIALS.get(resource)

    if config is None:
        return error_response("Resource not found.", 404)

    db, classroom, error = editable_classroom(class_uuid)

    if error:
        return error

    fields = config["fields"]

    data, error = read_json(fields, fields)

    if error:
        return error

    cleaned, message = validate_material(data)

    if message:
        return error_response(message, 400)

    columns = ", ".join(("class_id", *fields))
    placeholders = ", ".join("?" for _ in range(len(fields) + 1))

    with db:
        cursor = db.execute(
            f"""
            INSERT INTO {config["table"]} ({columns})
            VALUES ({placeholders})
            """,
            (classroom["class_id"], *(cleaned[f] for f in fields)),
        )

    created = db.execute(
        f"""
        SELECT * FROM {config["table"]}
        WHERE {config["id"]} = ?
        """,
        (cursor.lastrowid,),
    ).fetchone()

    return flask.jsonify({config["response"]: dict(created)}), 201


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>/<resource>/<int:item_id>",
    methods=["PATCH", "DELETE"],
)
def modify_classroom_material(class_uuid, resource, item_id):
    """Update or delete a lesson plan or note owned by the classroom."""
    config = MATERIALS.get(resource)
    if config is None:
        return error_response("Resource not found.", 404)

    db, classroom, error = editable_classroom(class_uuid)
    if error:
        return error

    table = config["table"]
    id_column = config["id"]
    existing = db.execute(
        f"SELECT * FROM {table} WHERE {id_column} = ? AND class_id = ?",
        (item_id, classroom["class_id"]),
    ).fetchone()
    if existing is None:
        return error_response("Resource not found.", 404)

    if flask.request.method == "DELETE":
        with db:
            db.execute(
                f"DELETE FROM {table} WHERE {id_column} = ? AND class_id = ?",
                (item_id, classroom["class_id"]),
            )
        return flask.jsonify({"message": "Resource deleted successfully."}), 200

    cleaned, error = validated_material_request(config["fields"])
    if error:
        return error

    assignments = ", ".join(f"{field} = ?" for field in cleaned)
    with db:
        db.execute(
            f"""
            UPDATE {table}
            SET {assignments}, updated_at = CURRENT_TIMESTAMP
            WHERE {id_column} = ? AND class_id = ?
            """,
            (*cleaned.values(), item_id, classroom["class_id"]),
        )

    updated = db.execute(
        f"SELECT * FROM {table} WHERE {id_column} = ?", (item_id,)
    ).fetchone()
    return flask.jsonify({config["response"]: dict(updated)}), 200


def create_and_enroll_student(db, classroom, fullname):
    """Create a school student and enroll them in the classroom."""
    fullname, message = validate_string(fullname, "fullname", 200)
    if message:
        return None, error_response(message, 400)

    with db:
        cursor = db.execute(
            "INSERT INTO students (school_id, fullname) VALUES (?, ?)",
            (classroom["school_id"], fullname),
        )
        db.execute(
            "INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)",
            (classroom["class_id"], cursor.lastrowid),
        )
    return cursor.lastrowid, None


def enroll_existing_student(db, classroom, student_id):
    """Enroll a student from the same school in this classroom."""
    if (
        not isinstance(student_id, int)
        or isinstance(student_id, bool)
        or student_id <= 0
    ):
        return None, error_response("Invalid student_id.", 400)

    student = db.execute(
        "SELECT student_id FROM students WHERE student_id = ? AND school_id = ?",
        (student_id, classroom["school_id"]),
    ).fetchone()
    if student is None:
        return None, error_response("Student not found at this school.", 404)

    try:
        with db:
            db.execute(
                "INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)",
                (classroom["class_id"], student_id),
            )
    except sqlite3.IntegrityError:
        return None, error_response("Student is already enrolled.", 409)
    return student_id, None


# ============================================================
# STUDENT ROSTER
# ============================================================


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>/students",
    methods=["POST"],
)
def add_classroom_student(class_uuid):
    """Create a new student or enroll an existing student in the class."""
    db, classroom, error = editable_classroom(class_uuid)
    if error:
        return error

    data, error = read_json(("fullname", "student_id"))
    if error:
        return error

    if ("fullname" in data) == ("student_id" in data):
        return error_response("Provide either fullname or student_id.", 400)

    if "fullname" in data:
        student_id, error = create_and_enroll_student(db, classroom, data["fullname"])
    else:
        student_id, error = enroll_existing_student(db, classroom, data["student_id"])
    if error:
        return error

    student = db.execute(
        "SELECT student_id, fullname FROM students WHERE student_id = ?",
        (student_id,),
    ).fetchone()
    return flask.jsonify({"student": dict(student)}), 201


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>/students/<int:student_id>",
    methods=["PATCH", "DELETE"],
)
def modify_classroom_student(class_uuid, student_id):
    """Rename a student or remove their enrollment from the classroom."""
    db, classroom, error = editable_classroom(class_uuid)

    if error:
        return error

    student = db.execute(
        """
        SELECT s.student_id, s.fullname
        FROM students AS s
        JOIN class_enrollments AS ce
          ON ce.student_id = s.student_id
        WHERE ce.class_id = ? AND s.student_id = ?
        """,
        (classroom["class_id"], student_id),
    ).fetchone()

    if student is None:
        return error_response("Student not enrolled in this classroom.", 404)

    if flask.request.method == "DELETE":
        with db:
            db.execute(
                """
                DELETE FROM seating_assignments
                WHERE student_id = ?
                  AND seating_chart_id IN (
                    SELECT seating_chart_id
                    FROM seating_charts
                    WHERE class_id = ?
                  )
                """,
                (student_id, classroom["class_id"]),
            )

            db.execute(
                """
                DELETE FROM class_enrollments
                WHERE class_id = ? AND student_id = ?
                """,
                (classroom["class_id"], student_id),
            )

        return flask.jsonify({"message": "Student removed from classroom."}), 200

    data, error = read_json(("fullname",), ("fullname",))

    if error:
        return error

    fullname, message = validate_string(data["fullname"], "fullname", 200)

    if message:
        return error_response(message, 400)

    # This updates the shared student record, not just one class.
    with db:
        db.execute(
            """
            UPDATE students
            SET fullname = ?
            WHERE student_id = ?
            """,
            (fullname, student_id),
        )

    return flask.jsonify(
        {
            "student": {
                "student_id": student_id,
                "fullname": fullname,
            }
        }
    ), 200


# ============================================================
# SEATING CHARTS
# ============================================================


def validate_chart_dimensions(row_count, column_count):
    """Check that the grid dimensions are positive and reasonably sized."""
    for field, value in (("row_count", row_count), ("column_count", column_count)):
        if (
            not isinstance(value, int)
            or isinstance(value, bool)
            or not 1 <= value <= 100
        ):
            return f"{field} must be an integer between 1 and 100."

    if row_count * column_count > 1000:
        return "A seating chart cannot contain more than 1000 seats."

    return None


def register_seat_position(student_id, row, column, student_ids, positions):
    """Reserve a student and seat position if neither is already used."""
    if student_id in student_ids:
        return "A student cannot occupy two seats."
    if (row, column) in positions:
        return "Two students cannot share a seat."
    student_ids.add(student_id)
    positions.add((row, column))
    return None


def validate_seat_entry(seat, student_ids, positions, row_count, column_count):
    """Validate one assigned seat against the grid and uniqueness rules."""
    if not isinstance(seat, dict):
        return None, "Each seat must be an object."
    if set(seat) != {"student_id", "row", "column"}:
        return None, "Each seat requires student_id, row, and column."

    student_id, row, column = seat["student_id"], seat["row"], seat["column"]
    if any(
        not isinstance(value, int) or isinstance(value, bool) or value < 1
        for value in (student_id, row, column)
    ):
        return None, "Seat values must be positive integers."
    if row > row_count or column > column_count:
        return None, "A seat position is outside the seating chart dimensions."

    message = register_seat_position(student_id, row, column, student_ids, positions)
    if message:
        return None, message
    return (student_id, row, column), None


def validate_seating_assignments(db, class_id, assignments, row_count, column_count):
    """Check seat positions, uniqueness, and enrollment in this classroom."""
    if not isinstance(assignments, list):
        return None, "assignments must be a list."
    if len(assignments) > row_count * column_count:
        return None, "There are more assignments than seats in the chart."

    student_ids = set()
    positions = set()
    cleaned = []
    for seat in assignments:
        entry, message = validate_seat_entry(
            seat, student_ids, positions, row_count, column_count
        )
        if message:
            return None, message
        cleaned.append(entry)

    if student_ids:
        placeholders = ", ".join("?" for _ in student_ids)
        enrolled = db.execute(
            f"""
            SELECT student_id FROM class_enrollments
            WHERE class_id = ? AND student_id IN ({placeholders})
            """,
            (class_id, *student_ids),
        ).fetchall()
        if len(enrolled) != len(student_ids):
            return None, "Every assigned student must be enrolled in this class."

    return cleaned, None


def prepare_seating_chart_update(db, classroom, chart):
    """Validate an updated chart's name, dimensions, and optional assignments."""
    data, error = read_json(("name", "row_count", "column_count", "assignments"))
    if error:
        return None, None, error

    name = chart["name"]
    if "name" in data:
        name, message = validate_string(data["name"], "name", 200)
        if message:
            return None, None, error_response(message, 400)

    row_count = data.get("row_count", chart["row_count"])
    column_count = data.get("column_count", chart["column_count"])
    message = validate_chart_dimensions(row_count, column_count)
    if message:
        return None, None, error_response(message, 400)

    assignments = None
    if "assignments" in data:
        assignments, message = validate_seating_assignments(
            db, classroom["class_id"], data["assignments"], row_count, column_count
        )
        if message:
            return None, None, error_response(message, 400)
    elif row_count != chart["row_count"] or column_count != chart["column_count"]:
        existing = db.execute(
            """
            SELECT row, column FROM seating_assignments
            WHERE seating_chart_id = ?
            """,
            (chart["seating_chart_id"],),
        ).fetchall()
        if any(
            seat["row"] > row_count or seat["column"] > column_count
            for seat in existing
        ):
            return (
                None,
                None,
                error_response(
                    "New dimensions exclude occupied seats. Move or clear those seats first.",
                    400,
                ),
            )

    values = {"name": name, "row_count": row_count, "column_count": column_count}
    return values, assignments, None


def replace_seating_assignments(db, chart_id, assignments):
    """Replace assigned seats atomically within the caller's transaction."""
    db.execute(
        "DELETE FROM seating_assignments WHERE seating_chart_id = ?",
        (chart_id,),
    )
    db.executemany(
        """
        INSERT INTO seating_assignments
            (seating_chart_id, student_id, row, column)
        VALUES (?, ?, ?, ?)
        """,
        [
            (chart_id, student_id, row, column)
            for student_id, row, column in assignments
        ],
    )


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>/seating-charts",
    methods=["POST"],
)
def create_seating_chart(class_uuid):
    """Create a chart with fixed dimensions and optional student assignments."""
    db, classroom, error = editable_classroom(class_uuid)
    if error:
        return error

    data, error = read_json(
        ("name", "row_count", "column_count", "assignments"),
        ("name", "row_count", "column_count"),
    )
    if error:
        return error

    name, message = validate_string(data["name"], "name", 200)
    row_count, column_count = data["row_count"], data["column_count"]
    if not message:
        message = validate_chart_dimensions(row_count, column_count)
    if message:
        return error_response(message, 400)

    assignments, message = validate_seating_assignments(
        db, classroom["class_id"], data.get("assignments", []), row_count, column_count
    )
    if message:
        return error_response(message, 400)

    try:
        with db:
            cursor = db.execute(
                """
                INSERT INTO seating_charts (class_id, name, row_count, column_count)
                VALUES (?, ?, ?, ?)
                """,
                (classroom["class_id"], name, row_count, column_count),
            )
            chart_id = cursor.lastrowid
            replace_seating_assignments(db, chart_id, assignments)
    except sqlite3.IntegrityError:
        return error_response("Unable to save seating assignments.", 409)

    return flask.jsonify(
        {
            "seating_chart_id": chart_id,
            "name": name,
            "row_count": row_count,
            "column_count": column_count,
            "message": "Seating chart created.",
        }
    ), 201


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>/seating-charts/<int:chart_id>",
    methods=["PATCH", "DELETE"],
)
def modify_seating_chart(class_uuid, chart_id):
    """Update a chart's name, dimensions, or seats, or delete the chart."""
    db, classroom, error = editable_classroom(class_uuid)
    if error:
        return error

    chart = db.execute(
        """
        SELECT seating_chart_id, name, row_count, column_count
        FROM seating_charts
        WHERE seating_chart_id = ? AND class_id = ?
        """,
        (chart_id, classroom["class_id"]),
    ).fetchone()
    if chart is None:
        return error_response("Seating chart not found.", 404)

    if flask.request.method == "DELETE":
        with db:
            db.execute(
                """
                DELETE FROM seating_charts
                WHERE seating_chart_id = ? AND class_id = ?
                """,
                (chart_id, classroom["class_id"]),
            )
        return flask.jsonify({"message": "Seating chart deleted."}), 200

    values, assignments, error = prepare_seating_chart_update(db, classroom, chart)
    if error:
        return error

    try:
        with db:
            db.execute(
                """
                UPDATE seating_charts
                SET name = ?, row_count = ?, column_count = ?
                WHERE seating_chart_id = ? AND class_id = ?
                """,
                (
                    values["name"],
                    values["row_count"],
                    values["column_count"],
                    chart_id,
                    classroom["class_id"],
                ),
            )
            if assignments is not None:
                replace_seating_assignments(db, chart_id, assignments)
    except sqlite3.IntegrityError:
        return error_response("Unable to save seating assignments.", 409)

    return flask.jsonify(
        {
            "seating_chart_id": chart_id,
            **values,
            "message": "Seating chart updated.",
        }
    ), 200
