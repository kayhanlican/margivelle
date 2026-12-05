"""Tests for the schema's constraints and the transaction rule."""

import pathlib
import re
import sqlite3

import pytest
from conftest import TAYLOR, query_one, run_sql, user_id_of

import margivelle

PASSWORD = "x"


def test_seed_loads_with_foreign_keys(client):  # noqa: ARG001 (builds database)
    """Schema and seed data load and contain no broken foreign keys."""
    connection = sqlite3.connect(margivelle.app.config["DATABASE_FILENAME"])
    assert connection.execute("PRAGMA foreign_key_check").fetchall() == []
    connection.close()
    assert query_one("SELECT COUNT(*) FROM classes")[0] == 8


INVALID_ROWS = [
    # substitute with a school
    "INSERT INTO users (fullname, email, password_hash, role, school_id) "
    "VALUES ('S', 's@x.com', 'x', 'substitute', 1)",
    # admin without a school (teachers may wait for approval; admins may not)
    "INSERT INTO users (fullname, email, password_hash, role) "
    "VALUES ('A', 'a@x.com', 'x', 'admin')",
    # unknown theme
    "INSERT INTO users (fullname, email, password_hash, role, theme) "
    "VALUES ('S', 's3@x.com', 'x', 'substitute', 'neon')",
    # request decided without a decision time
    "INSERT INTO school_access_requests (teacher_id, school_id, status) "
    "VALUES (9, 1, 'approved')",
    # unknown role
    "INSERT INTO users (fullname, email, password_hash, role) "
    "VALUES ('P', 'p@x.com', 'x', 'parent')",
    # negative wrong-code count
    "INSERT INTO users (fullname, email, password_hash, role, failed_code_attempts) "
    "VALUES ('S', 's2@x.com', 'x', 'substitute', -1)",
    # class without a uuid
    "INSERT INTO classes (teacher_id, name) VALUES (1, 'No UUID')",
    # meeting period out of range
    "INSERT INTO class_meetings (class_id, weekday, period) VALUES (6, 'sat', 1)",
    "INSERT INTO class_meetings (class_id, weekday, period) VALUES (6, 'tue', 21)",
    # meeting with only a start time, or ending before it starts
    "INSERT INTO class_meetings (class_id, weekday, start_time) "
    "VALUES (6, 'tue', '09:00')",
    "INSERT INTO class_meetings (class_id, weekday, start_time, end_time) "
    "VALUES (6, 'tue', '09:00', '08:00')",
    # chart too big
    "INSERT INTO seating_charts (class_id, name, row_count, column_count) "
    "VALUES (1, 'C', 101, 1)",
    # seat at row 0
    "INSERT INTO seating_assignments (seating_chart_id, student_id, row, column) "
    "VALUES (1, 9, 0, 1)",
    # seating shared without roster
    "INSERT INTO access_codes (code, teacher_id, starts_at, ends_at, "
    "share_lesson_plans, share_notes, share_roster, share_seating_chart) "
    "VALUES ('AAAAA-BBBBB', 1, '2030-01-01 00:00:00', '2030-01-02 00:00:00', "
    "0, 0, 0, 1)",
    # window ends before it starts
    "INSERT INTO access_codes (code, teacher_id, starts_at, ends_at, "
    "share_lesson_plans, share_notes, share_roster, share_seating_chart) "
    "VALUES ('AAAAA-CCCCC', 1, '2030-01-02 00:00:00', '2030-01-01 00:00:00', "
    "1, 0, 0, 0)",
    # share flag that is not a boolean
    "INSERT INTO access_codes (code, teacher_id, starts_at, ends_at, "
    "share_lesson_plans, share_notes, share_roster, share_seating_chart) "
    "VALUES ('AAAAA-DDDDD', 1, '2030-01-01 00:00:00', '2030-01-02 00:00:00', "
    "2, 0, 0, 0)",
    # redeemed_by without redeemed_at
    "INSERT INTO access_codes (code, teacher_id, starts_at, ends_at, "
    "share_lesson_plans, share_notes, share_roster, share_seating_chart, "
    "redeemed_by) "
    "VALUES ('AAAAA-EEEEE', 1, '2030-01-01 00:00:00', '2030-01-02 00:00:00', "
    "1, 0, 0, 0, 3)",
]


@pytest.mark.parametrize("sql", INVALID_ROWS)
def test_constraints_reject_invalid_rows(client, sql):  # noqa: ARG001
    """Each CHECK / NOT NULL constraint rejects an invalid row."""
    with pytest.raises(sqlite3.IntegrityError):
        run_sql(sql)


def test_duplicate_email_is_case_insensitive(client):  # noqa: ARG001
    """Emails are unique regardless of case."""
    with pytest.raises(sqlite3.IntegrityError):
        run_sql(
            "INSERT INTO users (fullname, email, password_hash, role) "
            "VALUES ('T', 'TAYLOR.BROOKS@example.com', 'x', 'substitute')"
        )


def test_deleting_student_deletes_their_seats(client):  # noqa: ARG001
    """Seats are removed with their student."""
    student_id = query_one("SELECT student_id FROM seating_assignments LIMIT 1")[0]
    run_sql("DELETE FROM students WHERE student_id = ?", (student_id,))
    count = query_one(
        "SELECT COUNT(*) FROM seating_assignments WHERE student_id = ?", (student_id,)
    )[0]
    assert count == 0


def test_deleting_teacher_with_classes_fails(client):  # noqa: ARG001
    """A teacher who owns classes cannot be deleted (no silent cascade)."""
    with pytest.raises(sqlite3.IntegrityError):
        run_sql("DELETE FROM users WHERE user_id = 1")


def test_deleting_substitute_deletes_redeemed_codes(client):  # noqa: ARG001
    """Deleting a substitute removes the codes they redeemed."""
    taylor = user_id_of(TAYLOR)
    run_sql("DELETE FROM users WHERE user_id = ?", (taylor,))
    count = query_one(
        "SELECT COUNT(*) FROM access_codes WHERE redeemed_by = ?", (taylor,)
    )[0]
    assert count == 0


def test_write_without_with_block_is_not_saved(client):  # noqa: ARG001
    """close_db() never commits; only ``with connection:`` saves writes."""
    with margivelle.app.app_context():
        connection = margivelle.model.get_db()
        connection.execute("INSERT INTO schools (name) VALUES ('Uncommitted School')")
    count = query_one("SELECT COUNT(*) FROM schools WHERE name = 'Uncommitted School'")[
        0
    ]
    assert count == 0


def test_readme_tour_accounts_exist_in_fresh_database(client):  # noqa: ARG001
    """Every account in the README tour exists in a fresh demo database.

    Migrating an older database does not add newer demo accounts (README,
    Database); a fresh one must have all of them.
    """
    readme = (pathlib.Path(__file__).resolve().parent.parent / "README.md").read_text()
    tour = re.findall(r"^\| `([^`]+@example\.com)` \|", readme, re.M)
    assert len(tour) >= 6
    for email in tour:
        assert query_one("SELECT 1 FROM users WHERE email = ?", (email,)), email
