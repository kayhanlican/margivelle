"""Regression tests for the defects in the Assignment 5 testing report.

Each test reproduced a bug from the report (docs/testing_debugging_report.pdf)
and was marked as an expected failure while the bug was open.  The bugs are
now fixed, so these are ordinary tests that keep them fixed.  Bug numbers
refer to the report.
"""

import io

import pytest
from conftest import ALEX, JORDAN, create_class, login, query_one

import margivelle


@pytest.fixture(name="no_propagate")
def no_propagate_fixture(monkeypatch):
    """Let unexpected exceptions become HTTP 500 responses, as in production."""
    monkeypatch.setitem(margivelle.app.config, "PROPAGATE_EXCEPTIONS", False)


# Bug 1: missing login rate limiting
def test_repeated_wrong_passwords_are_throttled(client):
    """After five wrong passwords, further attempts are refused for a while."""
    for _ in range(5):
        assert login(client, JORDAN, "wrong-password").status_code == 403
    assert login(client, JORDAN, "wrong-password").status_code == 429
    # Even the right password is refused until the lock ends.
    response = login(client, JORDAN)
    assert response.status_code == 429
    assert "Try again in 15 minutes" in response.get_json()["message"]


# Bug 2: access codes remain valid after class deletion
def test_code_for_deleted_classes_cannot_be_redeemed(client):
    """A code whose every class was deleted is revoked and grants nothing."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Short-lived")["class_uuid"]
    response = client.post(
        "/api/v1/access-codes",
        json={
            "class_uuids": [class_uuid],
            "starts_at": "2026-01-01T00:00:00Z",
            "ends_at": "2099-01-01T00:00:00Z",
            "shared": {
                "lesson_plans": True,
                "notes": False,
                "roster": False,
                "seating_chart": False,
            },
        },
    )
    code = response.get_json()["code"]
    access_code_id = response.get_json()["access_code_id"]
    assert client.delete(f"/api/v1/classes/{class_uuid}").status_code == 204
    listed = {
        c["access_code_id"]: c for c in client.get("/api/v1/access-codes").get_json()
    }
    assert listed[access_code_id]["status"] == "revoked"
    client.delete("/api/v1/accounts/sessions")
    login(client, ALEX)
    response = client.post("/api/v1/access-codes/redeem", json={"code": code})
    assert response.status_code == 403


# Bug 4: whitespace-only passwords accepted
def test_signup_rejects_whitespace_only_password(client):
    """Signup rejects a password made only of spaces."""
    response = client.post(
        "/api/v1/accounts",
        json={"fullname": "N", "email": "n@example.com", "password": " " * 8},
    )
    assert response.status_code == 400
    assert query_one("SELECT count(*) FROM users WHERE email = 'n@example.com'")[0] == 0


def test_password_change_rejects_whitespace_only_password(client):
    """Changing to a password made only of spaces is rejected."""
    login(client, JORDAN)
    response = client.post(
        "/api/v1/accounts/me/password",
        json={"current_password": "password123", "new_password": " " * 8},
    )
    assert response.status_code == 400
    # The old password still works.
    assert login(client, JORDAN).status_code == 200


# Bug 5: unhandled Unicode input causes server errors
@pytest.mark.parametrize(
    ("path", "raw"),
    [
        ("/api/v1/classes", '{"name": "Algebra \\ud800"}'),
        ("/api/v1/classes/{uuid}/notes", '{"title": "Bad \\ud800", "content": "x"}'),
    ],
)
@pytest.mark.usefixtures("no_propagate")
def test_malformed_unicode_is_a_client_error(client, path, raw):
    """Text with an unpaired surrogate is rejected with 400, not a 500."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Robustness")["class_uuid"]
    response = client.post(
        path.format(uuid=class_uuid), data=raw, content_type="application/json"
    )
    assert response.status_code == 400


@pytest.mark.usefixtures("no_propagate")
def test_malformed_unicode_password_is_a_client_error(client):
    """A password with an unpaired surrogate is rejected and no account is created."""
    response = client.post(
        "/api/v1/accounts",
        data=(
            '{"fullname": "S", "email": "s@example.com", "password": "password\\ud800"}'
        ),
        content_type="application/json",
    )
    assert response.status_code == 400
    assert query_one("SELECT count(*) FROM users WHERE email = 's@example.com'")[0] == 0


# Bug 6: oversized record IDs cause database overflow errors
@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("PATCH", "/api/v1/classes/{uuid}/notes/{big}"),
        ("PATCH", "/api/v1/classes/{uuid}/students/{big}"),
        ("DELETE", "/api/v1/classes/{uuid}/lesson-plans/{big}"),
        ("PATCH", "/api/v1/classes/{uuid}/seating-charts/{big}"),
        ("POST", "/api/v1/access-codes/{big}/revoke"),
    ],
)
@pytest.mark.usefixtures("no_propagate")
def test_oversized_record_id_is_not_found(client, method, path):
    """An id beyond SQLite's integer range is simply not found (404)."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Robustness")["class_uuid"]
    response = client.open(
        path.format(uuid=class_uuid, big=2**100), method=method, json={"title": "x"}
    )
    assert response.status_code == 404


# Bug 7: date-time conversion overflow causes HTTP 500
@pytest.mark.parametrize(
    ("starts_at", "ends_at"),
    [
        ("0001-01-01T00:00:00+01:00", "2099-01-01T00:00:00Z"),
        ("2099-01-01T00:00:00Z", "9999-12-31T23:59:59-01:00"),
    ],
)
@pytest.mark.usefixtures("no_propagate")
def test_out_of_range_window_is_a_client_error(client, starts_at, ends_at):
    """A window whose UTC conversion leaves the supported years is a 400."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Robustness")["class_uuid"]
    response = client.post(
        "/api/v1/access-codes",
        json={
            "class_uuids": [class_uuid],
            "starts_at": starts_at,
            "ends_at": ends_at,
            "shared": {
                "lesson_plans": True,
                "notes": False,
                "roster": False,
                "seating_chart": False,
            },
        },
    )
    assert response.status_code == 400


# Bug 8: invalid image files accepted during profile upload
def test_photo_with_only_a_png_signature_is_rejected(client):
    """A file that is only a PNG signature is not accepted as a photo."""
    login(client, JORDAN)
    response = client.post(
        "/api/v1/accounts/me/avatar",
        data={"photo": (io.BytesIO(b"\x89PNG\r\n\x1a\n\0\0\0\0"), "me.png")},
        content_type="multipart/form-data",
    )
    assert response.status_code == 400
