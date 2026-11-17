"""Independent, deterministic data for every test; never use var/ or demo codes."""

import hashlib
import sqlite3
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from substitute_handoff import app as application

CLASS_UUIDS = {
    1: "00000000-0000-4000-8000-000000000001",
    2: "00000000-0000-4000-8000-000000000002",
    3: "00000000-0000-4000-8000-000000000003",
}


@pytest.fixture
def app(tmp_path, monkeypatch):
    """Use the real schema with small fixtures and no calendar-dependent seeds."""
    database = tmp_path / "test.sqlite3"
    monkeypatch.setitem(application.config, "DATABASE_FILENAME", database)
    monkeypatch.setitem(application.config, "TESTING", True)
    with sqlite3.connect(database) as db:
        db.executescript(
            (Path(__file__).resolve().parents[1] / "sql/schema.sql").read_text()
        )
        db.executemany(
            "INSERT INTO schools (school_id, name) VALUES (?, ?)",
            [(1, "School One"), (2, "School Two")],
        )
        hashed = "sha512$testsalt$" + hashlib.sha512(b"testsaltpassword123").hexdigest()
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
            "VALUES (?, ?, ?, ?, ?, 1, '101')",
            [
                (1, CLASS_UUIDS[1], 1, 1, "Math"),
                (2, CLASS_UUIDS[2], 1, 1, "Science"),
                (3, CLASS_UUIDS[3], 2, 1, "History"),
            ],
        )
        db.executemany(
            "INSERT INTO students (student_id, school_id, fullname) VALUES (?, ?, ?)",
            [(1, 1, "Student One"), (2, 1, "Student Two"), (3, 2, "Other School")],
        )
        db.executemany(
            "INSERT INTO class_enrollments (class_id, student_id) VALUES (?, ?)",
            [(1, 1), (1, 2), (2, 1)],
        )
    return application


@pytest.fixture
def client(app):
    """Return an initially anonymous Flask client."""
    return app.test_client()


@pytest.fixture
def sql(app):
    """Read or mutate the test DB through an independent committed connection."""

    def execute(statement, parameters=()):
        """Execute one statement and return dictionary rows after committing."""
        with sqlite3.connect(app.config["DATABASE_FILENAME"]) as db:
            db.row_factory = sqlite3.Row
            cursor = db.execute(statement, parameters)
            return [dict(row) for row in cursor.fetchall()]

    return execute


@pytest.fixture
def login(app):
    """Authenticate through the real endpoint, using separate cookie jars."""
    emails = {
        1: "teacher1@example.com",
        2: "teacher2@example.com",
        3: "sub1@example.com",
        4: "sub2@example.com",
        5: "admin1@example.com",
        6: "admin2@example.com",
    }

    def authenticate(user_id=1):
        """Log in a fixture user through a fresh client's cookie jar."""
        user_client = app.test_client()
        response = user_client.post(
            "/api/v1/accounts/sessions",
            json={"email": emails[user_id], "password": "password123"},
        )
        assert response.status_code == 200, response.get_data(as_text=True)
        return user_client

    return authenticate


@pytest.fixture
def class_url():
    """Resolve seeded classroom API URLs."""
    return lambda class_id=1: f"/api/v1/classes/{CLASS_UUIDS[class_id]}"


@pytest.fixture
def make_code(login):
    """Create codes through the API, with windows relative to the current time."""

    def create(class_ids=None, start=None, end=None):
        """Create a code through the API and require setup to succeed."""
        now = datetime.now(UTC)
        response = login(1).post(
            "/api/v1/access-codes",
            json={
                "class_ids": [1] if class_ids is None else class_ids,
                "access_starts_at": (start or now - timedelta(hours=1)).isoformat(),
                "access_ends_at": (end or now + timedelta(hours=1)).isoformat(),
            },
        )
        assert response.status_code == 201, response.get_data(as_text=True)
        return response.get_json()

    return create
