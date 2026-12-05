"""Shared pytest fixtures for Margivelle.

Every test gets a fresh database built from sql/schema.sql and sql/data.sql.
Seed accounts all use the password "password123".

Seed facts tests may rely on (everything else is created by the tests):
- Users: Jordan Lee (teacher, school 1), Morgan Chen (admin, school 1),
  Taylor Brooks and Alex Rivera (substitutes), Riley Park (teacher,
  school 1), Sam Ortiz (teacher, school 2), Pat Kim (admin, school 2).
- Taylor has an active seed code for Jordan's classes 1-3, so tests that
  need "no access" use classes they create themselves.
- Sam's class is the only class at school 2.
- Casey Morgan and Drew Patel are teachers without a school; Casey has a
  pending request to Arbor Creek (school 1), Drew was rejected by Huron
  Valley (school 2).  Arbor Creek has two admins: Morgan Chen, Avery Brooks.
"""

import datetime
import pathlib
import re
import sqlite3

import pytest

import margivelle
from margivelle.api.access_codes import generate_code
from margivelle.api.common import db_time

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

    app = margivelle.app
    monkeypatch.setitem(app.config, "DATABASE_FILENAME", db_path)
    monkeypatch.setitem(app.config, "TESTING", True)
    monkeypatch.setitem(app.config, "MAIL_SUPPRESS", True)
    monkeypatch.setitem(app.config, "UPLOAD_FOLDER", tmp_path / "uploads")
    margivelle.mail.SENT_EMAILS.clear()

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
RILEY = "riley.park@example.com"
SAM = "sam.ortiz@example.com"
PAT = "pat.kim@example.com"
AVERY = "avery.brooks@example.com"  # second Arbor Creek admin
CASEY = "casey.morgan@example.com"  # teacher, pending request to Arbor Creek
DREW = "drew.patel@example.com"  # teacher, rejected by Huron Valley


def latest_code(email):
    """Return the last verification code emailed to email (mail is captured)."""
    for sent in reversed(margivelle.mail.SENT_EMAILS):
        if (
            sent["to"].lower() == email.lower()
            and "verification code" in sent["subject"]
        ):
            return re.search(r"\b(\d{6})\b", sent["body"]).group(1)
    raise AssertionError(f"No verification code was emailed to {email}")


def create_account(
    client,
    email,
    role="substitute",
    fullname="New Person",
    password="longpassword",
):
    """Sign up and enter the emailed code; return the new account's JSON.

    The account exists, verified and logged in, only after the code.
    """
    response = client.post(
        "/api/v1/accounts",
        json={"fullname": fullname, "email": email, "password": password, "role": role},
    )
    assert response.status_code == 202
    response = client.post(
        "/api/v1/accounts/signup/verify", json={"code": latest_code(email)}
    )
    assert response.status_code == 201
    return response.get_json()


def verify_email(client, email):
    """Verify the logged-in account's changed email with the code sent to it."""
    response = client.post(
        "/api/v1/accounts/me/verify-email", json={"code": latest_code(email)}
    )
    assert response.status_code == 200
    return response.get_json()


WEEKDAYS = ("mon", "tue", "wed", "thu", "fri")


def create_class(client, name="Test Class", period=None, room=None):
    """Create a class as the logged-in teacher and return the response JSON.

    With a period, the class meets in that period every weekday.
    """
    meetings = (
        [{"weekday": day, "period": period} for day in WEEKDAYS]
        if period is not None
        else []
    )
    response = client.post(
        "/api/v1/classes",
        json={"name": name, "room": room, "meetings": meetings},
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
    return response.get_json()["student_id"]


def db_path():
    """Return the path of the test database."""
    return margivelle.app.config["DATABASE_FILENAME"]


def run_sql(sql, parameters=()):
    """Run one write statement against the test database and commit it."""
    connection = sqlite3.connect(db_path())
    connection.execute("PRAGMA foreign_keys = ON")
    with connection:
        cursor = connection.execute(sql, parameters)
    connection.close()
    return cursor


def query_one(sql, parameters=()):
    """Return the first row of a query against the test database."""
    connection = sqlite3.connect(db_path())
    row = connection.execute(sql, parameters).fetchone()
    connection.close()
    return row


def class_id_of(class_uuid):
    """Return the integer id of a class (tests only; the API uses UUIDs)."""
    return query_one(
        "SELECT class_id FROM classes WHERE class_uuid = ?", (class_uuid,)
    )[0]


def user_id_of(email):
    """Return the user id for an email."""
    return query_one("SELECT user_id FROM users WHERE email = ?", (email,))[0]


def insert_access_code(  # noqa: PLR0913 (test helper with keyword options)
    class_uuids,
    *,
    code=None,
    teacher=JORDAN,
    starts_at=None,
    ends_at=None,
    shared=("lesson_plans",),
    recipient_email=None,
    redeemed_by=None,
    revoked_at=None,
):
    """Insert an access code directly and return its id.

    By default the window is one hour ago to one hour from now.  shared lists
    the categories to share.  redeemed_by is an email.
    """
    hour = datetime.timedelta(hours=1)
    connection = sqlite3.connect(db_path())
    connection.execute("PRAGMA foreign_keys = ON")
    with connection:
        cursor = connection.execute(
            """
            INSERT INTO access_codes (
                code, teacher_id, starts_at, ends_at, share_lesson_plans,
                share_notes, share_roster, share_seating_chart, recipient_email,
                revoked_at, redeemed_by, redeemed_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                code or generate_code(),
                user_id_of(teacher),
                starts_at or db_time(-hour),
                ends_at or db_time(hour),
                "lesson_plans" in shared,
                "notes" in shared,
                "roster" in shared,
                "seating_chart" in shared,
                recipient_email,
                revoked_at,
                user_id_of(redeemed_by) if redeemed_by else None,
                db_time() if redeemed_by else None,
            ),
        )
        connection.executemany(
            "INSERT INTO access_code_classes (access_code_id, class_id) VALUES (?, ?)",
            [(cursor.lastrowid, class_id_of(uuid)) for uuid in class_uuids],
        )
    connection.close()
    return cursor.lastrowid
