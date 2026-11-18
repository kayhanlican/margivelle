"""Tests for teachers requesting school access and admins deciding."""

import smtplib

import pytest
from conftest import (
    AVERY,
    CASEY,
    DREW,
    JORDAN,
    MORGAN,
    PAT,
    TAYLOR,
    login,
    query_one,
    run_sql,
)

import substitute_handoff

ARBOR_CREEK = 1
HURON_VALLEY = 2


def signup_teacher(client, email="new.teacher@example.com"):
    """Create a teacher account (no school) and stay logged in."""
    response = client.post(
        "/api/v1/accounts",
        json={
            "fullname": "New Teacher",
            "email": email,
            "password": "longpassword",
            "role": "teacher",
        },
    )
    assert response.status_code == 201
    return response.get_json()


def request_school(client, school_id=ARBOR_CREEK, message="Room 114, grade 7."):
    """POST a school access request as the logged-in teacher."""
    body = {"school_id": school_id}
    if message is not None:
        body["message"] = message
    return client.post("/api/v1/school-requests", json=body)


def pending_id():
    """Return Casey's pending request id (seed request 1)."""
    return 1


# Signup ------------------------------------------------------------------


def test_teacher_signup_has_no_school(client):
    """A teacher signs up without a school and cannot create classes."""
    user = signup_teacher(client)
    assert user["role"] == "teacher"
    assert user["school"] is None
    response = client.post("/api/v1/classes", json={"name": "Not yet"})
    assert response.status_code == 403
    assert client.get("/api/v1/classes").get_json() == []


def test_signup_cannot_create_admin(client):
    """Administrator accounts cannot be created by signing up."""
    response = client.post(
        "/api/v1/accounts",
        json={
            "fullname": "Sneaky",
            "email": "sneaky@example.com",
            "password": "longpassword",
            "role": "admin",
        },
    )
    assert response.status_code == 400


def test_pending_teacher_cannot_generate_codes(client):
    """A teacher without a school cannot create access codes."""
    login(client, CASEY)
    response = client.post(
        "/api/v1/access-codes",
        json={
            "class_uuids": ["23e00e8f-81f9-44a7-80c1-2a00bdefa507"],
            "starts_at": "2030-01-01T00:00:00Z",
            "ends_at": "2030-01-02T00:00:00Z",
            "shared": {
                "lesson_plans": True,
                "notes": False,
                "roster": False,
                "seating_chart": False,
            },
        },
    )
    assert response.status_code == 403


# Submitting ----------------------------------------------------------------


def test_submit_request_notifies_every_school_admin(client):
    """Both Arbor Creek admins are emailed; Huron Valley's admin is not."""
    signup_teacher(client)
    substitute_handoff.mail.SENT_EMAILS.clear()
    response = request_school(client)
    assert response.status_code == 201
    body = response.get_json()
    assert body["status"] == "pending"
    assert body["school"]["name"] == "Arbor Creek Middle School"
    assert "teacher" not in body

    recipients = sorted(email["to"] for email in substitute_handoff.mail.SENT_EMAILS)
    assert recipients == sorted([MORGAN, AVERY])
    sent = substitute_handoff.mail.SENT_EMAILS[0]
    assert "New Teacher" in sent["body"]
    assert "new.teacher@example.com" in sent["body"]
    assert "Room 114, grade 7." in sent["body"]
    assert "/requests" in sent["body"]


def test_admin_emails_not_exposed_to_teacher(client):
    """The teacher's view of their request never includes admin addresses."""
    signup_teacher(client)
    request_school(client)
    text = client.get("/api/v1/school-requests").get_data(as_text=True)
    assert MORGAN not in text
    assert AVERY not in text


def test_admin_can_opt_out_of_request_emails(client):
    """An admin who turned off request emails is not notified."""
    run_sql("UPDATE users SET notify_new_requests = 0 WHERE email = ?", (AVERY,))
    signup_teacher(client)
    substitute_handoff.mail.SENT_EMAILS.clear()
    request_school(client)
    assert [email["to"] for email in substitute_handoff.mail.SENT_EMAILS] == [MORGAN]


def test_duplicate_pending_request_rejected(client):
    """A second request while one is pending is refused and not emailed."""
    signup_teacher(client)
    request_school(client)
    substitute_handoff.mail.SENT_EMAILS.clear()
    assert request_school(client, HURON_VALLEY).status_code == 409
    assert substitute_handoff.mail.SENT_EMAILS == []


def test_email_failure_keeps_request(client, monkeypatch):
    """A delivery failure is logged; the request is still saved."""

    def fail(*_args):
        raise smtplib.SMTPException("down")

    monkeypatch.setattr(substitute_handoff.mail, "send_email", fail)
    signup_teacher(client)
    response = request_school(client)
    assert response.status_code == 201
    count = query_one(
        "SELECT COUNT(*) FROM school_access_requests WHERE request_id = ?",
        (response.get_json()["request_id"],),
    )[0]
    assert count == 1


@pytest.mark.parametrize("email", [JORDAN, TAYLOR, MORGAN])
def test_only_unaffiliated_teachers_request(client, email):
    """Approved teachers, substitutes, and admins cannot request."""
    login(client, email)
    assert request_school(client).status_code in (403, 409)


def test_request_validation(client):
    """The school must exist and the message is limited."""
    signup_teacher(client)
    assert request_school(client, 999).status_code == 404
    assert request_school(client, message="x" * 501).status_code == 400


# Admin view ----------------------------------------------------------------


def test_admin_sees_only_own_school_requests(client):
    """Arbor Creek admins see Casey; Huron Valley's admin sees Drew."""
    login(client, MORGAN)
    requests = client.get("/api/v1/school-requests").get_json()
    assert [r["teacher"]["email"] for r in requests] == [CASEY]
    assert requests[0]["status"] == "pending"
    assert requests[0]["message"]

    login(client, PAT)
    requests = client.get("/api/v1/school-requests").get_json()
    assert [r["teacher"]["email"] for r in requests] == [DREW]


def test_substitute_cannot_list_requests(client):
    """Substitutes have no access requests."""
    login(client, TAYLOR)
    assert client.get("/api/v1/school-requests").status_code == 403


def test_other_school_admin_cannot_decide(client):
    """Huron Valley's admin cannot approve an Arbor Creek request."""
    login(client, PAT)
    response = client.post(f"/api/v1/school-requests/{pending_id()}/approve")
    assert response.status_code == 404
    assert query_one("SELECT school_id FROM users WHERE email = ?", (CASEY,))[0] is None


def test_teacher_cannot_approve_own_request(client):
    """Only admins approve."""
    login(client, CASEY)
    response = client.post(f"/api/v1/school-requests/{pending_id()}/approve")
    assert response.status_code == 403


# Deciding ------------------------------------------------------------------


def test_approve_grants_school_and_notifies_teacher(client):
    """Approval sets the teacher's school, unlocks classes, and emails them."""
    login(client, MORGAN)
    substitute_handoff.mail.SENT_EMAILS.clear()
    response = client.post(f"/api/v1/school-requests/{pending_id()}/approve")
    assert response.status_code == 200
    assert response.get_json()["status"] == "approved"
    assert [e["to"] for e in substitute_handoff.mail.SENT_EMAILS] == [CASEY]

    login(client, CASEY)
    me = client.get("/api/v1/accounts/sessions/me").get_json()
    assert me["school"]["name"] == "Arbor Creek Middle School"
    assert client.post("/api/v1/classes", json={"name": "Science 8"}).status_code == 201


def test_second_decision_conflicts(client):
    """A request is decided once: a second approve or reject is 409."""
    login(client, MORGAN)
    assert (
        client.post(f"/api/v1/school-requests/{pending_id()}/approve").status_code
        == 200
    )
    login(client, AVERY)
    url = f"/api/v1/school-requests/{pending_id()}"
    assert client.post(f"{url}/approve").status_code == 409
    assert client.post(f"{url}/reject").status_code == 409


def test_reject_keeps_history_and_allows_new_request(client):
    """A rejected teacher sees the reason and may ask again."""
    login(client, AVERY)
    response = client.post(
        f"/api/v1/school-requests/{pending_id()}/reject",
        json={"reason": "Please use your school email."},
    )
    assert response.status_code == 200
    assert response.get_json()["decision_reason"] == "Please use your school email."

    login(client, CASEY)
    history = client.get("/api/v1/school-requests").get_json()
    assert history[0]["status"] == "rejected"
    assert history[0]["decision_reason"] == "Please use your school email."
    assert client.post("/api/v1/classes", json={"name": "X"}).status_code == 403
    assert request_school(client).status_code == 201
    statuses = [r["status"] for r in client.get("/api/v1/school-requests").get_json()]
    assert statuses == ["pending", "rejected"]


def test_reject_without_reason(client):
    """The reason is optional."""
    login(client, MORGAN)
    response = client.post(f"/api/v1/school-requests/{pending_id()}/reject")
    assert response.status_code == 200
    assert response.get_json()["decision_reason"] is None


def test_teacher_can_turn_off_decision_emails(client):
    """With request updates off, the teacher is not emailed."""
    run_sql("UPDATE users SET notify_request_updates = 0 WHERE email = ?", (CASEY,))
    login(client, MORGAN)
    substitute_handoff.mail.SENT_EMAILS.clear()
    client.post(f"/api/v1/school-requests/{pending_id()}/approve")
    assert substitute_handoff.mail.SENT_EMAILS == []


def test_approval_email_failure_still_approves(client, monkeypatch):
    """The decision is saved even if the teacher's email fails."""

    def fail(*_args):
        raise OSError("no route")

    monkeypatch.setattr(substitute_handoff.mail, "send_email", fail)
    login(client, MORGAN)
    response = client.post(f"/api/v1/school-requests/{pending_id()}/approve")
    assert response.status_code == 200
    assert query_one("SELECT school_id FROM users WHERE email = ?", (CASEY,))[0] == 1


def test_existing_teachers_keep_their_school_and_classes(client):
    """Approved seed teachers are unaffected by the request system."""
    login(client, JORDAN)
    me = client.get("/api/v1/accounts/sessions/me").get_json()
    assert me["school"]["name"] == "Arbor Creek Middle School"
    assert len(client.get("/api/v1/classes").get_json()) == 6


def test_school_directory(client):
    """Signed-in users can list schools; it has no contact details."""
    signup_teacher(client)
    schools = client.get("/api/v1/schools").get_json()
    assert [s["name"] for s in schools] == [
        "Arbor Creek Middle School",
        "Huron Valley Middle School",
    ]
    assert set(schools[0]) == {"school_id", "name", "city", "state"}
