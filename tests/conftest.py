"""Shared pytest fixtures for Substitute Handoff.

Every test gets a fresh database built from sql/schema.sql and sql/data.sql.
Seed accounts all use the password "password123".
"""

import pathlib
import sqlite3

import pytest

import substitute_handoff

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
SEED_PASSWORD = "password123"


@pytest.fixture(name="client")
def client_fixture(tmp_path, monkeypatch):
    """Return a Flask test client backed by a fresh copy of the database."""
    db_path = tmp_path / "test.sqlite3"
    connection = sqlite3.connect(db_path)
    connection.executescript((REPO_ROOT / "sql" / "schema.sql").read_text())
    connection.executescript((REPO_ROOT / "sql" / "data.sql").read_text())
    connection.close()

    app = substitute_handoff.app
    monkeypatch.setitem(app.config, "DATABASE_FILENAME", db_path)
    monkeypatch.setitem(app.config, "TESTING", True)

    with app.test_client() as client:
        yield client


def login(client, email, password=SEED_PASSWORD):
    """Log in as the given user and return the response."""
    return client.post(
        "/api/v1/accounts/sessions",
        json={"email": email, "password": password},
    )


JORDAN = "jordan.lee@example.com"
MORGAN = "morgan.chen@example.com"
TAYLOR = "taylor.brooks@example.com"
ALEX = "alex.rivera@example.com"


def create_class(client, name="Test Class", period=None, room=None):
    """Create a class as the logged-in teacher and return the response JSON."""
    response = client.post(
        "/api/v1/classes",
        json={"name": name, "period": period, "room": room},
    )
    assert response.status_code == 201
    return response.get_json()


def add_student(client, class_uuid, fullname):
    """Add a new student to a class and return the student's id."""
    response = client.post(
        f"/api/v1/classes/{class_uuid}/students",
        json={"fullname": fullname},
    )
    assert response.status_code == 201
    return response.get_json()["student"]["student_id"]
