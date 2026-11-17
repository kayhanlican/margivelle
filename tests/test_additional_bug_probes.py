"""Reproduce distinct boundary and transaction defects without fixing them."""

import sqlite3
from contextlib import suppress

import pytest

from substitute_handoff.api import access_codes, auth

pytestmark = [pytest.mark.integration, pytest.mark.exploratory]


@pytest.mark.parametrize(
    "start",
    ["0001-01-01T00:00:00+01:00", "9999-12-31T23:59:59-01:00"],
)
def test_out_of_range_utc_conversion_returns_client_error(login, sql, start):
    """Timezone conversion must reject UTC instants outside Python's range."""
    response = login(1).post(
        "/api/v1/access-codes",
        json={
            "class_ids": [1],
            "access_starts_at": start,
            "access_ends_at": "2099-01-02T00:00:00Z",
        },
    )
    assert response.status_code == 400
    assert sql("SELECT * FROM access_codes") == []


def test_valid_subsecond_window_does_not_collapse_to_database_error(login, sql):
    """A positive ISO interval must not become an equal-start/end SQL failure."""
    response = login(1).post(
        "/api/v1/access-codes",
        json={
            "class_ids": [1],
            "access_starts_at": "2099-01-01T12:00:00.100000Z",
            "access_ends_at": "2099-01-01T12:00:00.900000Z",
        },
    )
    assert response.status_code in (201, 400), (
        "The API must either support subsecond windows or reject them explicitly; "
        f"it returned {response.status_code}: {response.get_json()}"
    )
    if response.status_code == 201:
        row = sql("SELECT access_starts_at, access_ends_at FROM access_codes")[0]
        assert row["access_ends_at"] > row["access_starts_at"]


def test_failed_login_session_insert_does_not_delete_existing_session(login, sql):
    """An unsuccessful replacement login must roll back its earlier deletion."""
    teacher = login(1)
    old_session = teacher.get_cookie("session_id").value
    sql("""CREATE TRIGGER reject_session_insert BEFORE INSERT ON sessions
        BEGIN SELECT RAISE(ABORT, 'injected session storage failure'); END""")
    # TESTING propagates the injected exception; inspect committed state afterward.
    with suppress(sqlite3.IntegrityError):
        teacher.post(
            "/api/v1/accounts/sessions",
            json={"email": "teacher1@example.com", "password": "password123"},
        )
    sessions = sql("SELECT * FROM sessions WHERE session_id = ?", (old_session,))
    assert len(sessions) == 1, (
        "A failed login committed deletion of the existing session during teardown"
    )
    assert teacher.get("/api/v1/accounts/sessions/me").status_code == 200


def test_failed_signup_session_generation_leaves_no_orphaned_user(
    client, sql, monkeypatch
):
    """Failure after user insertion must not commit a half-created account."""
    original_uuid4 = auth.uuid.uuid4
    calls = 0

    def fail_second_uuid():
        """Allow the password salt, then fail generating the new session ID."""
        nonlocal calls
        calls += 1
        if calls == 2:
            raise RuntimeError("injected session ID generation failure")
        return original_uuid4()

    monkeypatch.setattr(auth.uuid, "uuid4", fail_second_uuid)
    with suppress(RuntimeError):
        client.post(
            "/api/v1/accounts",
            json={
                "fullname": "Atomic Signup",
                "email": "atomic@example.com",
                "password": "password123",
            },
        )
    assert calls == 2, "The failure must occur after the account insertion"
    assert sql("SELECT * FROM users WHERE email = 'atomic@example.com'") == [], (
        "Request teardown committed the user despite failed session creation"
    )


def test_old_year_is_stored_in_sortable_four_digit_format(login, sql):
    """An active historical-start grant must remain readable after serialization."""
    teacher = login(1)
    response = teacher.post(
        "/api/v1/access-codes",
        json={
            "class_ids": [1],
            "access_starts_at": "0999-01-01T00:00:00Z",
            "access_ends_at": "2099-01-01T00:00:00Z",
        },
    )
    assert response.status_code in (201, 400)
    if response.status_code == 201:
        row = sql("SELECT access_starts_at FROM access_codes")[0]
        assert row["access_starts_at"].startswith("0999-"), row


def test_sqlite_datetime_preserves_chronological_order_for_supported_years():
    """Year formatting must not reverse chronological order under SQL comparison."""
    before = access_codes.parse_utc_datetime("0999-01-01T00:00:00Z")
    after = access_codes.parse_utc_datetime("2026-01-01T00:00:00Z")
    assert before < after
    assert access_codes.sqlite_datetime(before) < access_codes.sqlite_datetime(after)


@pytest.mark.parametrize("password", ["x", "1234567"])
def test_api_enforces_the_signup_forms_eight_character_minimum(client, password):
    """The API must enforce the password rule explicitly advertised by the UI."""
    response = client.post(
        "/api/v1/accounts",
        json={
            "fullname": "Short Password",
            "email": "short@example.com",
            "password": password,
        },
    )
    assert response.status_code == 400, (
        "Signup UI requires at least eight characters, but the API accepted "
        f"a {len(password)}-character password with status {response.status_code}"
    )


@pytest.mark.parametrize("endpoint", ["signup_password", "note_title"])
def test_unpaired_unicode_surrogate_is_rejected_without_server_exception(
    client, login, class_url, sql, endpoint
):
    """Malformed Unicode from an escaped JSON string must be a client error."""
    if endpoint == "signup_password":
        response = client.post(
            "/api/v1/accounts",
            json={
                "fullname": "Unicode Probe",
                "email": "unicode@example.com",
                "password": "password\ud800",
            },
        )
    else:
        response = login(1).post(
            class_url() + "/notes",
            json={"title": "Malformed \ud800", "content": "Ordinary content"},
        )
    assert response.status_code == 400
    assert sql("SELECT * FROM users WHERE email = 'unicode@example.com'") == []
    assert sql("SELECT * FROM classroom_notes") == []
