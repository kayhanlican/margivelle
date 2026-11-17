"""Exploratory expectations, intentionally left failing when defects surface.

These are separate from baseline checks because some expectations (email policy
and shared create/edit limits) need product agreement before calling them bugs.
No xfail or skip markers hide the results.
"""

import pytest

pytestmark = [pytest.mark.integration, pytest.mark.exploratory]


def test_classroom_deep_link_serves_application_shell(client, class_url):
    """Verify classroom deep link serves application shell."""
    page_url = class_url().removeprefix("/api/v1")
    response = client.get(page_url)
    assert response.status_code == 200, (
        f"Refreshing {page_url} returns {response.status_code}, expected app shell"
    )
    assert b'id="root"' in response.data


@pytest.mark.parametrize(("field", "value"), [("period", 21), ("room", "x" * 101)])
def test_creation_and_editing_enforce_the_same_limits(
    login, class_url, sql, field, value
):
    """Verify creation and editing enforce the same limits."""
    teacher = login(1)
    created = teacher.post("/api/v1/classes", json={"name": "Probe", field: value})
    assert created.status_code == 400
    before = sql("SELECT * FROM classes WHERE class_id = 1")
    updated = teacher.patch(class_url(), json={field: value})
    assert updated.status_code == 400, (
        f"Create rejects {field}, but edit returns {updated.status_code} and saves it"
    )
    assert sql("SELECT * FROM classes WHERE class_id = 1") == before


def test_blank_room_normalizes_consistently_on_edit(login, class_url):
    """Verify blank room normalizes consistently on edit."""
    teacher = login(1)
    created = teacher.post("/api/v1/classes", json={"name": "Probe", "room": " "})
    assert created.status_code == 201
    assert created.get_json()["room"] is None
    assert teacher.patch(class_url(), json={"room": " "}).status_code == 200
    assert teacher.get(class_url()).get_json()["class"]["room"] is None


@pytest.mark.parametrize("email", ["not-an-email", "@example.com", "person@"])
def test_signup_rejects_obviously_malformed_email(client, sql, email):
    """Verify signup rejects obviously malformed email."""
    before = sql("SELECT COUNT(*) AS n FROM users")[0]["n"]
    response = client.post(
        "/api/v1/accounts",
        json={"fullname": "Probe", "email": email, "password": "password123"},
    )
    assert response.status_code == 400, (
        f"Malformed email {email!r} was accepted with status {response.status_code}"
    )
    assert sql("SELECT COUNT(*) AS n FROM users")[0]["n"] == before


def test_account_edit_rejects_obviously_malformed_email(login):
    """Verify account edit rejects obviously malformed email."""
    teacher = login(1)
    response = teacher.patch("/api/v1/accounts/1", json={"email": "not-an-email"})
    assert response.status_code == 400, (
        f"Malformed email edit returned {response.status_code}"
    )
    assert (
        teacher.get("/api/v1/accounts/1").get_json()["email"] == "teacher1@example.com"
    )


def test_signup_rejects_whitespace_only_password(client):
    """Verify signup rejects whitespace only password."""
    response = client.post(
        "/api/v1/accounts",
        json={"fullname": "Probe", "email": "probe@example.com", "password": "   "},
    )
    assert response.status_code == 400, (
        f"Whitespace-only password returned {response.status_code}"
    )


@pytest.mark.parametrize(
    ("endpoint", "payload"),
    [
        ("class_edit", {"period": 2**100}),
        ("student_enroll", {"student_id": 2**100}),
        (
            "code_create",
            {
                "class_ids": [2**100],
                "access_starts_at": "2099-01-01T00:00:00Z",
                "access_ends_at": "2099-01-02T00:00:00Z",
            },
        ),
    ],
)
def test_oversized_integer_input_is_rejected_without_server_exception(
    login, class_url, endpoint, payload
):
    """Verify oversized integer input is rejected without server exception."""
    teacher = login(1)
    if endpoint == "class_edit":
        response = teacher.patch(class_url(), json=payload)
    elif endpoint == "student_enroll":
        response = teacher.post(class_url() + "/students", json=payload)
    else:
        response = teacher.post("/api/v1/access-codes", json=payload)
    assert response.status_code == 400
