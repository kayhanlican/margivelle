"""Tests for substitute reports: a substitute tells the teacher how class went.

Only a substitute with access writes reports; the class's teacher reads all
of them (even after the access ends), the author only their own.
"""

import datetime

import pytest
from conftest import (
    ALEX,
    JORDAN,
    SAM,
    TAYLOR,
    create_class,
    insert_access_code,
    login,
    query_one,
    run_sql,
)

import margivelle
from margivelle.api.common import db_time

REPORT = {
    "report_date": "2026-12-03",
    "summary": "Calm period. Most finished the worksheet.",
    "covered": "Pages 42-43.",
    "student_notes": None,
    "follow_up": "Two students want to retake the quiz.",
}


@pytest.fixture(name="class_uuid")
def class_uuid_fixture(client):
    """Return a class of Jordan's that Taylor can view right now."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Report Class", period=4)["class_uuid"]
    insert_access_code([class_uuid], redeemed_by=TAYLOR)
    client.delete("/api/v1/accounts/sessions")
    return class_uuid


def url(class_uuid, suffix=""):
    """Return the reports URL of a class."""
    return f"/api/v1/classes/{class_uuid}/reports{suffix}"


def report_count(class_uuid):
    """Return how many reports the class has in the database."""
    return query_one(
        "SELECT COUNT(*) FROM class_reports JOIN classes USING (class_id) "
        "WHERE class_uuid = ?",
        (class_uuid,),
    )[0]


def write(client, class_uuid, **fields):
    """Write a report as the logged-in user and return the response."""
    return client.post(url(class_uuid), json={**REPORT, **fields})


def as_user(client, email):
    """Switch the test client to another account."""
    client.delete("/api/v1/accounts/sessions")
    login(client, email)


def test_substitute_writes_a_report_and_the_teacher_is_emailed(client, class_uuid):
    """A report is saved with its author and the teacher gets an email."""
    login(client, TAYLOR)
    response = write(client, class_uuid)
    assert response.status_code == 201
    body = response.get_json()
    assert body["author_name"] == "Taylor Brooks"
    assert body["mine"] is True
    assert body["follow_up"] == REPORT["follow_up"]
    assert body["student_notes"] is None

    sent = margivelle.mail.SENT_EMAILS[-1]
    assert sent["to"] == JORDAN
    assert sent["reply_to"] == TAYLOR
    assert "Report Class · Period 4" in sent["subject"]
    assert REPORT["summary"] in sent["body"]
    assert "Two students want to retake" in sent["body"]
    assert "Students to know about" not in sent["body"]
    assert f"/classes/{class_uuid}" in sent["body"]


def test_only_summary_and_date_are_required(client, class_uuid):
    """Blank optional parts are stored as empty."""
    login(client, TAYLOR)
    response = client.post(
        url(class_uuid),
        json={"report_date": "2026-12-03", "summary": "Fine.", "covered": "  "},
    )
    assert response.status_code == 201
    assert response.get_json()["covered"] is None


@pytest.mark.parametrize(
    "fields",
    [
        {"summary": ""},
        {"summary": None},
        {"report_date": "12/03/2026"},
        {"report_date": "2026-02-30"},
        {"follow_up": "x" * 10001},
        {"mood": "great"},
    ],
)
def test_bad_reports_are_rejected(client, class_uuid, fields):
    """Missing or invalid fields are 400."""
    login(client, TAYLOR)
    assert write(client, class_uuid, **fields).status_code == 400


def test_teacher_reads_reports_and_marks_them_read(client, class_uuid):
    """The teacher sees new reports in the class and the class list."""
    login(client, TAYLOR)
    write(client, class_uuid)
    as_user(client, JORDAN)

    classes = client.get("/api/v1/classes").get_json()
    mine = next(c for c in classes if c["class_uuid"] == class_uuid)
    assert mine["unread_report_count"] == 1

    detail = client.get(f"/api/v1/classes/{class_uuid}").get_json()
    [report] = detail["reports"]
    assert report["read"] is False
    assert report["mine"] is False

    assert client.post(url(class_uuid, "/read")).status_code == 204
    assert client.get(url(class_uuid)).get_json()[0]["read"] is True
    classes = client.get("/api/v1/classes").get_json()
    mine = next(c for c in classes if c["class_uuid"] == class_uuid)
    assert mine["unread_report_count"] == 0


def test_teacher_cannot_write_or_edit_reports(client, class_uuid):
    """Reports come from substitutes; the teacher can only delete them."""
    login(client, TAYLOR)
    report_id = write(client, class_uuid).get_json()["report_id"]
    as_user(client, JORDAN)
    assert write(client, class_uuid).status_code == 403
    response = client.patch(url(class_uuid, f"/{report_id}"), json={"summary": "x"})
    assert response.status_code == 404
    assert client.delete(url(class_uuid, f"/{report_id}")).status_code == 204
    assert report_count(class_uuid) == 0


def test_substitute_edits_and_deletes_their_own_report(client, class_uuid):
    """The author can fix a report while their access lasts."""
    login(client, TAYLOR)
    report_id = write(client, class_uuid).get_json()["report_id"]
    response = client.patch(
        url(class_uuid, f"/{report_id}"),
        json={"summary": "Actually, a little noisy.", "follow_up": None},
    )
    assert response.status_code == 200
    body = response.get_json()
    assert body["summary"] == "Actually, a little noisy."
    assert body["follow_up"] is None
    assert body["covered"] == REPORT["covered"]
    assert client.delete(url(class_uuid, f"/{report_id}")).status_code == 204


def test_substitutes_see_only_their_own_reports(client, class_uuid):
    """Two substitutes covering one class don't read each other's reports."""
    insert_access_code([class_uuid], redeemed_by=ALEX)
    login(client, TAYLOR)
    taylor_report = write(client, class_uuid).get_json()["report_id"]
    as_user(client, ALEX)
    write(client, class_uuid, summary="Alex's day.")
    reports = client.get(url(class_uuid)).get_json()
    assert [r["summary"] for r in reports] == ["Alex's day."]
    detail = client.get(f"/api/v1/classes/{class_uuid}").get_json()
    assert [r["summary"] for r in detail["reports"]] == ["Alex's day."]
    path = url(class_uuid, f"/{taylor_report}")
    assert client.patch(path, json={"summary": "x"}).status_code == 404
    assert client.delete(path).status_code == 404
    assert client.post(url(class_uuid, "/read")).status_code == 403


def test_no_access_means_no_reports(client, class_uuid):
    """Without an active code, a substitute can't write or read reports."""
    login(client, ALEX)
    assert write(client, class_uuid).status_code == 404
    assert client.get(url(class_uuid)).status_code == 404
    as_user(client, SAM)
    assert client.get(url(class_uuid)).status_code == 404


def test_teacher_keeps_reports_after_access_ends(client, class_uuid):
    """Ended access hides the class from the substitute, not from the teacher."""
    login(client, TAYLOR)
    report_id = write(client, class_uuid).get_json()["report_id"]
    run_sql(
        "UPDATE access_codes SET ends_at = ?",
        (db_time(-datetime.timedelta(minutes=1)),),
    )
    assert client.get(url(class_uuid)).status_code == 404
    path = url(class_uuid, f"/{report_id}")
    assert client.patch(path, json={"summary": "x"}).status_code == 404
    as_user(client, JORDAN)
    assert len(client.get(url(class_uuid)).get_json()) == 1


def test_reports_are_deleted_with_the_class(client, class_uuid):
    """Deleting a class deletes its reports."""
    login(client, TAYLOR)
    write(client, class_uuid)
    total = query_one("SELECT COUNT(*) FROM class_reports")[0]
    as_user(client, JORDAN)
    assert client.delete(f"/api/v1/classes/{class_uuid}").status_code == 204
    assert query_one("SELECT COUNT(*) FROM class_reports")[0] == total - 1


def test_report_survives_a_mail_failure(client, class_uuid, monkeypatch):
    """If the teacher's email can't be sent, the report is still saved."""

    def fail(*_args, **_kwargs):
        raise OSError("SMTP down")

    monkeypatch.setattr(margivelle.mail, "send_class_report_email", fail)
    login(client, TAYLOR)
    assert write(client, class_uuid).status_code == 201
    assert report_count(class_uuid) == 1
