"""Guarded database fixtures for the isolated browser-test launcher only."""

import argparse
import hashlib
import json
import sqlite3
import tempfile
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
CLASS_UUIDS = {
    1: "00000000-0000-4000-8000-000000000001",
    2: "00000000-0000-4000-8000-000000000002",
    3: "00000000-0000-4000-8000-000000000003",
}
TABLES = (
    "users",
    "sessions",
    "classes",
    "students",
    "class_enrollments",
    "lesson_plans",
    "classroom_notes",
    "seating_charts",
    "seating_assignments",
    "access_codes",
    "access_code_classes",
    "class_members",
)


def guarded_workspace(directory):
    """Refuse all paths except a launcher-marked direct child of the temp root."""
    workspace = Path(directory).resolve()
    marker = workspace / ".cypress-workspace.json"
    if (
        workspace.parent != Path(tempfile.gettempdir()).resolve()
        or not workspace.name.startswith("substitute-handoff-cypress-")
        or not marker.is_file()
        or json.loads(marker.read_text()).get("project") != str(PROJECT)
        or (workspace / "test.sqlite3").resolve().parent != workspace
    ):
        raise ValueError("Refusing a database outside a marked Cypress workspace")
    return workspace


def reset_database(workspace):
    """Atomically replace only the guarded fixture database with fresh data."""
    pending = workspace / "reset.sqlite3"
    if pending.exists():
        raise ValueError("A fixture reset is already in progress")
    with sqlite3.connect(pending) as db:
        db.executescript((PROJECT / "sql/schema.sql").read_text())
        db.executemany(
            "INSERT INTO schools (school_id, name) VALUES (?, ?)",
            [
                (1, "School One"),
                (2, "School Two"),
            ],
        )
        hashed = (
            "sha512$cypresssalt$"
            + hashlib.sha512(b"cypresssaltpassword123").hexdigest()
        )
        users = [
            (1, "Teacher One", "teacher1@example.com", "teacher", 1),
            (2, "Teacher Two", "teacher2@example.com", "teacher", 1),
            (3, "Sub One", "sub1@example.com", "substitute", None),
            (4, "Sub Two", "sub2@example.com", "substitute", None),
            (5, "Admin One", "admin1@example.com", "admin", 1),
            (6, "Admin Two", "admin2@example.com", "admin", 2),
        ]
        db.executemany(
            "INSERT INTO users "
            "(user_id, fullname, email, password_hash, role, school_id) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            [
                (uid, name, email, hashed, role, school)
                for uid, name, email, role, school in users
            ],
        )
        db.executemany(
            "INSERT INTO classes "
            "(class_id, class_uuid, teacher_id, school_id, name, period, room) "
            "VALUES (?, ?, ?, 1, ?, ?, ?)",
            [
                (1, CLASS_UUIDS[1], 1, "Math", 1, "101"),
                (2, CLASS_UUIDS[2], 1, "Science", 2, "102"),
                (3, CLASS_UUIDS[3], 2, "History", 3, "103"),
            ],
        )
        db.executemany(
            "INSERT INTO students (student_id, school_id, fullname) VALUES (?, ?, ?)",
            [
                (1, 1, "Student One"),
                (2, 1, "Student Two"),
                (3, 2, "Other School"),
            ],
        )
        db.executemany(
            "INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)",
            [(1, 1), (1, 2), (2, 1)],
        )
        db.execute(
            "INSERT INTO lesson_plans (class_id, title, content, lesson_date) "
            "VALUES (1, 'Seed Lesson', 'Read chapter one', '2026-11-17')"
        )
        db.execute(
            "INSERT INTO classroom_notes (class_id, title, content) "
            "VALUES (1, 'Seed Note', 'Emergency instructions')"
        )
    pending.replace(workspace / "test.sqlite3")
    return {"classes": CLASS_UUIDS, "password": "password123"}


def snapshot_database(workspace):
    """Return fixture state without exposing arbitrary SQL to browser tests."""
    with sqlite3.connect(workspace / "test.sqlite3") as db:
        db.row_factory = sqlite3.Row
        return {
            table: [dict(row) for row in db.execute(f"SELECT * FROM {table}")]
            for table in TABLES
        }


def main():
    """Perform a fixed fixture action for a marked temporary workspace."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("reset", "snapshot"))
    parser.add_argument("workspace")
    args = parser.parse_args()
    workspace = guarded_workspace(args.workspace)
    result = (
        reset_database(workspace)
        if args.action == "reset"
        else snapshot_database(workspace)
    )
    print(json.dumps(result))


if __name__ == "__main__":
    main()
