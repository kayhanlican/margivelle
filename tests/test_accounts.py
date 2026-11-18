"""Tests for signup, login, logout, and the current-session endpoint."""

import datetime
import sqlite3

from conftest import JORDAN, login
from werkzeug.security import check_password_hash

import substitute_handoff
from substitute_handoff.api.common import db_time


def signup(client, email="new.sub@example.com", password="longpassword"):
    """Create a substitute account."""
    return client.post(
        "/api/v1/accounts",
        json={"fullname": "New Sub", "email": email, "password": password},
    )


def test_signup_creates_substitute_and_logs_in(client):
    """Signup returns 201, creates a substitute, and starts a session."""
    response = signup(client)
    assert response.status_code == 201
    body = response.get_json()
    assert body["role"] == "substitute"
    assert body["email"] == "new.sub@example.com"
    assert body["school"] is None

    me = client.get("/api/v1/accounts/sessions/me")
    assert me.status_code == 200
    assert me.get_json()["user_id"] == body["user_id"]


def test_signup_duplicate_email_conflicts(client):
    """An email that is already registered is rejected with 409."""
    assert signup(client, email=JORDAN).status_code == 409


def test_signup_missing_fields(client):
    """Signup requires fullname, email, and password."""
    response = client.post("/api/v1/accounts", json={"email": "x@example.com"})
    assert response.status_code == 400


def test_login_and_logout(client):
    """Login starts a session; logout ends it."""
    response = login(client, JORDAN)
    assert response.status_code == 200
    body = response.get_json()
    assert body["role"] == "teacher"
    assert body["school"]["name"] == "Arbor Creek Middle School"
    assert body["school"]["city"] == "Ann Arbor"

    assert client.get("/api/v1/accounts/sessions/me").status_code == 200
    assert client.delete("/api/v1/accounts/sessions").status_code == 204
    assert client.get("/api/v1/accounts/sessions/me").status_code != 200


def test_login_wrong_password(client):
    """A wrong password is rejected with 403."""
    assert login(client, JORDAN, "wrong-password").status_code == 403


def test_login_unknown_email(client):
    """An unknown email is rejected with 403."""
    assert login(client, "nobody@example.com").status_code == 403


def test_signup_short_password_rejected(client):
    """Passwords shorter than 8 characters are rejected."""
    assert signup(client, password="short").status_code == 400


def test_signup_stores_werkzeug_hash(client):
    """The stored password is a Werkzeug hash, not the plain password."""
    signup(client, email="hash.check@example.com", password="longpassword")
    with sqlite3.connect(
        substitute_handoff.app.config["DATABASE_FILENAME"]
    ) as connection:
        (password_hash,) = connection.execute(
            "SELECT password_hash FROM users WHERE email = ?",
            ("hash.check@example.com",),
        ).fetchone()
    assert password_hash != "longpassword"
    assert check_password_hash(password_hash, "longpassword")


def test_signup_duplicate_email_is_case_insensitive(client):
    """JORDAN.LEE@example.com is the same address as jordan.lee@example.com."""
    assert signup(client, email=JORDAN.upper()).status_code == 409


def test_me_logged_out_is_401(client):
    """/sessions/me without a session returns 401."""
    assert client.get("/api/v1/accounts/sessions/me").status_code == 401


def test_expired_session_is_rejected_and_deleted(client):
    """A session older than 24 hours is treated as logged out and removed."""
    login(client, JORDAN)
    db_path = substitute_handoff.app.config["DATABASE_FILENAME"]
    with sqlite3.connect(db_path) as connection:
        connection.execute(
            "UPDATE sessions SET created_at = ?",
            (db_time(-datetime.timedelta(hours=25)),),
        )
    assert client.get("/api/v1/accounts/sessions/me").status_code == 401
    with sqlite3.connect(db_path) as connection:
        (count,) = connection.execute("SELECT COUNT(*) FROM sessions").fetchone()
    assert count == 0
