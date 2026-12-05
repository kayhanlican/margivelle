"""Tests for signup, login, logout, and the current-session endpoint."""

import datetime
import os
import pathlib
import sqlite3
import subprocess
import sys

import pytest
from conftest import (
    JORDAN,
    create_account,
    latest_code,
    login,
    query_one,
    run_sql,
)
from werkzeug.security import check_password_hash

import margivelle
from margivelle.api.common import db_time


def signup(client, email="new.sub@example.com", password="longpassword"):
    """Start a substitute signup (the account exists only after the code)."""
    return client.post(
        "/api/v1/accounts",
        json={"fullname": "New Sub", "email": email, "password": password},
    )


def test_signup_creates_the_account_only_after_the_code(client):
    """Signup only emails a code; the account and session start at verify."""
    response = signup(client)
    assert response.status_code == 202
    assert response.get_json()["email"] == "new.sub@example.com"
    assert (
        query_one("SELECT COUNT(*) FROM users WHERE email = 'new.sub@example.com'")[0]
        == 0
    )
    assert client.get("/api/v1/accounts/sessions/me").status_code == 401

    response = client.post(
        "/api/v1/accounts/signup/verify",
        json={"code": latest_code("new.sub@example.com")},
    )
    assert response.status_code == 201
    body = response.get_json()
    assert body["role"] == "substitute"
    assert body["email"] == "new.sub@example.com"
    assert body["email_verified"] is True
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
    """An unknown email is rejected with 403 and says there is no account."""
    response = login(client, "nobody@example.com")
    assert response.status_code == 403
    assert "No account uses this email" in response.get_json()["message"]


def test_login_before_verifying_has_no_account(client):
    """Until the signup code is entered, the address has no account at all."""
    signup(client)
    response = login(client, "new.sub@example.com", "longpassword")
    assert response.status_code == 403
    assert "No account uses this email" in response.get_json()["message"]


def test_signup_short_password_rejected(client):
    """Passwords shorter than 8 characters are rejected."""
    assert signup(client, password="short").status_code == 400


def test_signup_stores_werkzeug_hash(client):
    """The stored password is a Werkzeug hash, not the plain password."""
    create_account(client, "hash.check@example.com", password="longpassword")
    with sqlite3.connect(margivelle.app.config["DATABASE_FILENAME"]) as connection:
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
    db_path = margivelle.app.config["DATABASE_FILENAME"]
    with sqlite3.connect(db_path) as connection:
        connection.execute(
            "UPDATE sessions SET created_at = ?",
            (db_time(-datetime.timedelta(hours=25)),),
        )
    assert client.get("/api/v1/accounts/sessions/me").status_code == 401
    with sqlite3.connect(db_path) as connection:
        (count,) = connection.execute("SELECT COUNT(*) FROM sessions").fetchone()
    assert count == 0


# Wrong-password lock -------------------------------------------------------


def wrong_passwords(client, count, email=JORDAN):
    """Try count wrong passwords and return the last response."""
    for _ in range(count):
        response = login(client, email, "wrong-password")
    return response


def test_login_lock_is_per_account(client):
    """A locked account does not affect other accounts."""
    wrong_passwords(client, 5)
    assert login(client, "taylor.brooks@example.com").status_code == 200


def test_login_lock_clears_after_fifteen_minutes(client):
    """The lock ends 15 minutes after the last wrong password."""
    wrong_passwords(client, 5)
    run_sql(
        "UPDATE users SET last_failed_login_at = ? WHERE email = ?",
        (db_time(-datetime.timedelta(minutes=16)), JORDAN),
    )
    assert login(client, JORDAN).status_code == 200


def test_login_quiet_gap_restarts_count(client):
    """A gap of 15 minutes or more starts the count again at 1."""
    wrong_passwords(client, 4)
    run_sql(
        "UPDATE users SET last_failed_login_at = ? WHERE email = ?",
        (db_time(-datetime.timedelta(minutes=15)), JORDAN),
    )
    wrong_passwords(client, 1)
    attempts = query_one(
        "SELECT failed_login_attempts FROM users WHERE email = ?", (JORDAN,)
    )[0]
    assert attempts == 1


def test_login_success_resets_count(client):
    """A successful login resets the wrong-password counter."""
    wrong_passwords(client, 4)
    assert login(client, JORDAN).status_code == 200
    attempts = query_one(
        "SELECT failed_login_attempts FROM users WHERE email = ?", (JORDAN,)
    )[0]
    assert attempts == 0


# Session cookie over HTTPS ----------------------------------------------------


@pytest.mark.parametrize(
    ("value", "expected"), [(None, False), ("0", False), ("1", True)]
)
def test_secure_cookie_setting_comes_from_environment(value, expected):
    """MARGIVELLE_SESSION_COOKIE_SECURE=1 turns the Secure flag on; default off."""
    env = {
        k: v for k, v in os.environ.items() if k != "MARGIVELLE_SESSION_COOKIE_SECURE"
    }
    if value is not None:
        env["MARGIVELLE_SESSION_COOKIE_SECURE"] = value
    printed = subprocess.run(
        [
            sys.executable,
            "-c",
            "import margivelle; print(margivelle.app.config['SESSION_COOKIE_SECURE'])",
        ],
        capture_output=True,
        check=True,
        cwd=pathlib.Path(__file__).resolve().parent.parent,
        env=env,
        text=True,
    ).stdout.strip()
    assert printed == str(expected)


@pytest.mark.parametrize("secure", [False, True])
def test_session_cookie_secure_flag(client, monkeypatch, secure):
    """The login cookie is marked Secure exactly when the setting is on."""
    monkeypatch.setitem(margivelle.app.config, "SESSION_COOKIE_SECURE", secure)
    cookie = login(client, JORDAN).headers["Set-Cookie"]
    assert cookie.startswith("session_id=")
    assert "HttpOnly" in cookie
    assert ("Secure" in cookie) is secure
