"""REST API for the content a teacher edits inside a class.

Lesson plans, classroom notes, and students with their support needs and
notes (seating charts are in seating.py).  Every route is for the owning
teacher only (get_owned_class); anyone else gets 404.  The list_* functions
are also used by the class detail route.
"""

import flask

import margivelle
from margivelle.api.auth import get_owned_class, require_login
from margivelle.api.common import (
    CONTENT_MAX_LENGTH,
    NAME_MAX_LENGTH,
    TITLE_MAX_LENGTH,
    clean_date,
    clean_optional_text,
    clean_text,
    read_json,
    to_api_datetime,
)

LESSON_PLAN_FIELDS = ("title", "content", "lesson_date")
NOTE_FIELDS = ("title", "content")


def clean_material_fields(data):
    """Validate the title, content, and lesson_date present in data."""
    cleaned = {}
    if "title" in data:
        cleaned["title"] = clean_text(data["title"], "title", TITLE_MAX_LENGTH)
    if "content" in data:
        cleaned["content"] = clean_text(data["content"], "content", CONTENT_MAX_LENGTH)
    if "lesson_date" in data:
        cleaned["lesson_date"] = clean_date(data["lesson_date"], "lesson_date")
    return cleaned


def with_api_times(row):
    """Convert a row's created_at and updated_at to API datetimes."""
    row["created_at"] = to_api_datetime(row["created_at"])
    row["updated_at"] = to_api_datetime(row["updated_at"])
    return row


def owned_class_from_request(class_uuid):
    """Return the class in the URL if the logged-in user owns it."""
    return get_owned_class(require_login(), class_uuid)


# ---------------------------------------------------------------------------
# Lesson plans
# ---------------------------------------------------------------------------


def list_lesson_plans(connection, class_id):
    """Return every lesson plan of a class, by date."""
    plans = connection.execute(
        """
        SELECT lesson_plan_id, title, content, lesson_date, created_at, updated_at
        FROM lesson_plans
        WHERE class_id = ?
        ORDER BY lesson_date, lesson_plan_id
        """,
        (class_id,),
    ).fetchall()
    return [with_api_times(plan) for plan in plans]


def get_lesson_plan(connection, class_id, lesson_plan_id):
    """Return a lesson plan of this class, or abort 404."""
    plan = connection.execute(
        """
        SELECT lesson_plan_id, title, content, lesson_date, created_at, updated_at
        FROM lesson_plans
        WHERE lesson_plan_id = ? AND class_id = ?
        """,
        (lesson_plan_id, class_id),
    ).fetchone()
    if plan is None:
        flask.abort(404, description="Lesson plan not found.")
    return with_api_times(plan)


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/lesson-plans", methods=["POST"]
)
def create_lesson_plan(class_uuid):
    """Add a lesson plan to an owned class."""
    classroom = owned_class_from_request(class_uuid)
    data = clean_material_fields(read_json(LESSON_PLAN_FIELDS, LESSON_PLAN_FIELDS))
    connection = margivelle.model.get_db()
    with connection:
        cursor = connection.execute(
            """
            INSERT INTO lesson_plans (class_id, title, content, lesson_date)
            VALUES (?, ?, ?, ?)
            """,
            (
                classroom["class_id"],
                data["title"],
                data["content"],
                data["lesson_date"],
            ),
        )
    plan = get_lesson_plan(connection, classroom["class_id"], cursor.lastrowid)
    return flask.jsonify(plan), 201


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/lesson-plans/<int:lesson_plan_id>",
    methods=["PATCH"],
)
def update_lesson_plan(class_uuid, lesson_plan_id):
    """Change any of a lesson plan's title, content, and date."""
    classroom = owned_class_from_request(class_uuid)
    connection = margivelle.model.get_db()
    plan = get_lesson_plan(connection, classroom["class_id"], lesson_plan_id)
    plan.update(clean_material_fields(read_json(LESSON_PLAN_FIELDS)))
    with connection:
        connection.execute(
            """
            UPDATE lesson_plans
            SET title = ?, content = ?, lesson_date = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE lesson_plan_id = ?
            """,
            (plan["title"], plan["content"], plan["lesson_date"], lesson_plan_id),
        )
    plan = get_lesson_plan(connection, classroom["class_id"], lesson_plan_id)
    return flask.jsonify(plan), 200


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/lesson-plans/<int:lesson_plan_id>",
    methods=["DELETE"],
)
def delete_lesson_plan(class_uuid, lesson_plan_id):
    """Delete a lesson plan."""
    classroom = owned_class_from_request(class_uuid)
    connection = margivelle.model.get_db()
    get_lesson_plan(connection, classroom["class_id"], lesson_plan_id)
    with connection:
        connection.execute(
            "DELETE FROM lesson_plans WHERE lesson_plan_id = ?", (lesson_plan_id,)
        )
    return "", 204


# ---------------------------------------------------------------------------
# Classroom notes
# ---------------------------------------------------------------------------


def list_notes(connection, class_id):
    """Return every note of a class, newest first."""
    notes = connection.execute(
        """
        SELECT note_id, title, content, created_at, updated_at
        FROM classroom_notes
        WHERE class_id = ?
        ORDER BY note_id DESC
        """,
        (class_id,),
    ).fetchall()
    return [with_api_times(note) for note in notes]


def get_note(connection, class_id, note_id):
    """Return a note of this class, or abort 404."""
    note = connection.execute(
        """
        SELECT note_id, title, content, created_at, updated_at
        FROM classroom_notes
        WHERE note_id = ? AND class_id = ?
        """,
        (note_id, class_id),
    ).fetchone()
    if note is None:
        flask.abort(404, description="Note not found.")
    return with_api_times(note)


@margivelle.app.route("/api/v1/classes/<uuid:class_uuid>/notes", methods=["POST"])
def create_note(class_uuid):
    """Add a classroom note to an owned class."""
    classroom = owned_class_from_request(class_uuid)
    data = clean_material_fields(read_json(NOTE_FIELDS, NOTE_FIELDS))
    connection = margivelle.model.get_db()
    with connection:
        cursor = connection.execute(
            "INSERT INTO classroom_notes (class_id, title, content) VALUES (?, ?, ?)",
            (classroom["class_id"], data["title"], data["content"]),
        )
    note = get_note(connection, classroom["class_id"], cursor.lastrowid)
    return flask.jsonify(note), 201


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/notes/<int:note_id>", methods=["PATCH"]
)
def update_note(class_uuid, note_id):
    """Change a note's title or content."""
    classroom = owned_class_from_request(class_uuid)
    connection = margivelle.model.get_db()
    note = get_note(connection, classroom["class_id"], note_id)
    note.update(clean_material_fields(read_json(NOTE_FIELDS)))
    with connection:
        connection.execute(
            """
            UPDATE classroom_notes
            SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP
            WHERE note_id = ?
            """,
            (note["title"], note["content"], note_id),
        )
    note = get_note(connection, classroom["class_id"], note_id)
    return flask.jsonify(note), 200


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/notes/<int:note_id>", methods=["DELETE"]
)
def delete_note(class_uuid, note_id):
    """Delete a note."""
    classroom = owned_class_from_request(class_uuid)
    connection = margivelle.model.get_db()
    get_note(connection, classroom["class_id"], note_id)
    with connection:
        connection.execute("DELETE FROM classroom_notes WHERE note_id = ?", (note_id,))
    return "", 204


# ---------------------------------------------------------------------------
# Students
# ---------------------------------------------------------------------------


# Kinds of support a student may need, in display order.  The labels match
# SUPPORT_NEEDS in js/pages/classroom/students.js.
SUPPORT_NEEDS = {
    "plan": "IEP or 504 plan",
    "medical": "Medical or allergy",
    "behavior": "Behavior support",
    "language": "English learner",
    "learning": "Learning support",
}
STUDENT_FIELDS = ("fullname", "support_needs", "support_note", "note")


def student_json(row):
    """Return a student row with support_needs as a list."""
    student = dict(row)
    stored = student["support_needs"]
    student["support_needs"] = [
        need for need in SUPPORT_NEEDS if need in stored.split(",")
    ]
    return student


def clean_support_needs(value):
    """Return the needs as stored text, in display order; reject unknown ones."""
    if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
        flask.abort(400, description="support_needs must be a list of strings.")
    unknown = set(value) - set(SUPPORT_NEEDS)
    if unknown:
        flask.abort(
            400,
            description=(
                "support_needs may only contain " + ", ".join(SUPPORT_NEEDS) + "."
            ),
        )
    return ",".join(need for need in SUPPORT_NEEDS if need in value)


def clean_student_fields(data):
    """Validate the student fields present in data."""
    cleaned = {}
    if "fullname" in data:
        cleaned["fullname"] = clean_text(data["fullname"], "fullname", NAME_MAX_LENGTH)
    if "support_needs" in data:
        cleaned["support_needs"] = clean_support_needs(data["support_needs"])
    for field in ("support_note", "note"):
        if field in data:
            cleaned[field] = clean_optional_text(data[field], field, CONTENT_MAX_LENGTH)
    return cleaned


STUDENT_COLUMNS = "student_id, fullname, support_needs, support_note, note"


def list_students(connection, class_id):
    """Return a class's roster, by name, with each student's needs and notes."""
    rows = connection.execute(
        f"""
        SELECT {STUDENT_COLUMNS}
        FROM students
        WHERE class_id = ?
        ORDER BY fullname, student_id
        """,
        (class_id,),
    ).fetchall()
    return [student_json(row) for row in rows]


def get_student(connection, class_id, student_id):
    """Return a student on this class's roster, or abort 404."""
    student = connection.execute(
        f"""
        SELECT {STUDENT_COLUMNS}
        FROM students
        WHERE student_id = ? AND class_id = ?
        """,
        (student_id, class_id),
    ).fetchone()
    if student is None:
        flask.abort(404, description="Student not found in this class.")
    return student


@margivelle.app.route("/api/v1/classes/<uuid:class_uuid>/students", methods=["POST"])
def create_student(class_uuid):
    """Add a new student, with any needs and notes, to an owned class."""
    classroom = owned_class_from_request(class_uuid)
    data = clean_student_fields(read_json(STUDENT_FIELDS, ("fullname",)))
    connection = margivelle.model.get_db()
    with connection:
        cursor = connection.execute(
            """
            INSERT INTO students
                (class_id, fullname, support_needs, support_note, note)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                classroom["class_id"],
                data["fullname"],
                data.get("support_needs", ""),
                data.get("support_note"),
                data.get("note"),
            ),
        )
    student = get_student(connection, classroom["class_id"], cursor.lastrowid)
    return flask.jsonify(student_json(student)), 201


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/students/<int:student_id>", methods=["PATCH"]
)
def update_student(class_uuid, student_id):
    """Change a student's name, needs, or notes.  Only this class changes."""
    classroom = owned_class_from_request(class_uuid)
    connection = margivelle.model.get_db()
    student = dict(get_student(connection, classroom["class_id"], student_id))
    student.update(clean_student_fields(read_json(STUDENT_FIELDS)))
    with connection:
        connection.execute(
            """
            UPDATE students
            SET fullname = ?, support_needs = ?, support_note = ?, note = ?
            WHERE student_id = ?
            """,
            (
                student["fullname"],
                student["support_needs"],
                student["support_note"],
                student["note"],
                student_id,
            ),
        )
    student = get_student(connection, classroom["class_id"], student_id)
    return flask.jsonify(student_json(student)), 200


@margivelle.app.route(
    "/api/v1/classes/<uuid:class_uuid>/students/<int:student_id>", methods=["DELETE"]
)
def delete_student(class_uuid, student_id):
    """Delete a student; their seats are removed by ON DELETE CASCADE."""
    classroom = owned_class_from_request(class_uuid)
    connection = margivelle.model.get_db()
    get_student(connection, classroom["class_id"], student_id)
    with connection:
        connection.execute("DELETE FROM students WHERE student_id = ?", (student_id,))
    return "", 204
