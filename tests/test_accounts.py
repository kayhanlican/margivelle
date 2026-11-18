"""Tests for signup, login, logout, and the current-session endpoint."""

from conftest import JORDAN, login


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
    assert body["school_name"] == "Arbor Creek Middle School"

    assert client.get("/api/v1/accounts/sessions/me").status_code == 200
    assert client.delete("/api/v1/accounts/sessions").status_code == 204
    assert client.get("/api/v1/accounts/sessions/me").status_code != 200


def test_login_wrong_password(client):
    """A wrong password is rejected with 403."""
    assert login(client, JORDAN, "wrong-password").status_code == 403


def test_login_unknown_email(client):
    """An unknown email is rejected with 403."""
    assert login(client, "nobody@example.com").status_code == 403
