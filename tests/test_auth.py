"""Authentication, session lifecycle, and account isolation."""

import pytest

pytestmark = pytest.mark.integration
ACCOUNTS = "/api/v1/accounts"
SESSIONS = f"{ACCOUNTS}/sessions"


def test_signup_hashes_password_and_creates_substitute_session(client, sql):
    """Verify signup hashes password and creates substitute session."""
    response = client.post(
        ACCOUNTS,
        json={
            "fullname": " New Sub ",
            "email": " new@example.com ",
            "password": "a-secret",
            "role": "admin",
        },
    )
    assert response.status_code == 201
    user = response.get_json()
    assert user["fullname"] == "New Sub"
    assert user["role"] == "substitute"
    assert "password_hash" not in user
    stored = sql("SELECT * FROM users WHERE user_id = ?", (user["user_id"],))[0]
    assert stored["password_hash"].startswith("sha512$")
    assert "a-secret" not in stored["password_hash"]
    assert stored["school_id"] is None
    cookie = response.headers["Set-Cookie"]
    assert "HttpOnly" in cookie
    assert "SameSite=Lax" in cookie
    assert client.get(f"{SESSIONS}/me").get_json()["user_id"] == user["user_id"]
    client.delete(SESSIONS)
    assert (
        client.post(
            SESSIONS, json={"email": "new@example.com", "password": "a-secret"}
        ).status_code
        == 200
    )


@pytest.mark.parametrize(
    "payload",
    [
        None,
        [],
        {},
        {"fullname": " ", "email": "x@example.com", "password": "x"},
        {"fullname": "x", "email": "x@example.com", "password": 123},
    ],
)
def test_bad_signup_does_not_create_user_or_session(client, sql, payload):
    """Verify bad signup does not create user or session."""
    before = sql("SELECT COUNT(*) AS n FROM users")[0]["n"]
    response = client.post(ACCOUNTS, json=payload)
    assert response.status_code == 400
    assert sql("SELECT COUNT(*) AS n FROM users")[0]["n"] == before
    assert sql("SELECT * FROM sessions") == []


@pytest.mark.parametrize("email", ["teacher1@example.com", "TEACHER1@EXAMPLE.COM"])
def test_duplicate_email_is_rejected(client, email):
    """Verify duplicate email is rejected."""
    response = client.post(
        ACCOUNTS, json={"fullname": "Duplicate", "email": email, "password": "secret"}
    )
    assert response.status_code == 409


@pytest.mark.parametrize(
    ("payload", "status"),
    [
        ({}, 400),
        ([], 400),
        ({"email": "teacher1@example.com", "password": "wrong"}, 403),
        ({"email": "missing@example.com", "password": "password123"}, 403),
        ({"email": "teacher1@example.com' OR 1=1 --", "password": "wrong"}, 403),
    ],
)
def test_invalid_login_does_not_issue_session(client, sql, payload, status):
    """Verify invalid login does not issue session."""
    assert client.post(SESSIONS, json=payload).status_code == status
    assert sql("SELECT * FROM sessions") == []


def test_logout_invalidates_replayed_cookie(app, login, sql):
    """Verify logout invalidates replayed cookie."""
    teacher = login(1)
    session_id = teacher.get_cookie("session_id").value
    assert teacher.delete(SESSIONS).status_code == 204
    assert teacher.get_cookie("session_id") is None
    assert sql("SELECT * FROM sessions WHERE session_id = ?", (session_id,)) == []
    replay = app.test_client()
    replay.set_cookie("session_id", session_id)
    assert replay.get(f"{SESSIONS}/me").status_code == 403
    assert teacher.delete(SESSIONS).status_code == 204


def test_login_rotates_existing_session(login, sql):
    """Verify login rotates existing session."""
    teacher = login(1)
    old = teacher.get_cookie("session_id").value
    response = teacher.post(
        SESSIONS, json={"email": "sub1@example.com", "password": "password123"}
    )
    assert response.status_code == 200
    assert teacher.get_cookie("session_id").value != old
    assert sql("SELECT * FROM sessions WHERE session_id = ?", (old,)) == []
    assert teacher.get(f"{SESSIONS}/me").get_json()["user_id"] == 3


@pytest.mark.parametrize("method", ["get", "patch"])
def test_account_access_is_limited_to_owner(login, method, sql):
    """Verify account access is limited to owner."""
    response = getattr(login(1), method)(f"{ACCOUNTS}/2", json={"fullname": "Intruder"})
    assert response.status_code == 403
    assert (
        sql("SELECT fullname FROM users WHERE user_id = 2")[0]["fullname"]
        == "Teacher Two"
    )


def test_account_update_conflict_preserves_original(login):
    """Verify account update conflict preserves original."""
    teacher = login(1)
    assert (
        teacher.patch(f"{ACCOUNTS}/1", json={"email": "sub1@example.com"}).status_code
        == 409
    )
    assert teacher.get(f"{ACCOUNTS}/1").get_json()["email"] == "teacher1@example.com"


def test_malformed_stored_password_fails_login_safely(client, sql):
    """Verify malformed stored password fails login safely."""
    sql("UPDATE users SET password_hash = 'invalid' WHERE user_id = 1")
    response = client.post(
        SESSIONS, json={"email": "teacher1@example.com", "password": "password123"}
    )
    assert response.status_code == 403


def test_forged_session_is_denied(client):
    """Verify forged session is denied."""
    client.set_cookie("session_id", "not-a-real-session")
    assert client.get(f"{SESSIONS}/me").status_code == 403
