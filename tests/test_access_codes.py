"""Tests for generating, listing, sharing, revoking, and redeeming codes."""

import datetime
import re
import smtplib

import pytest
from conftest import (
    ALEX,
    JORDAN,
    RILEY,
    TAYLOR,
    create_class,
    insert_access_code,
    login,
    query_one,
    run_sql,
    user_id_of,
)

import margivelle
from margivelle.api.common import db_time

HOUR = datetime.timedelta(hours=1)
CODE_PATTERN = re.compile(
    r"[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}"
)
LESSONS_ONLY = {
    "lesson_plans": True,
    "notes": False,
    "roster": False,
    "seating_chart": False,
}


def api_time(offset):
    """Return now + offset as an API datetime."""
    return db_time(offset).replace(" ", "T") + "Z"


def generate(client, class_uuids, shared=None, **fields):
    """POST /access-codes as the logged-in teacher."""
    body = {
        "class_uuids": class_uuids,
        "starts_at": api_time(-HOUR),
        "ends_at": api_time(HOUR),
        "shared": shared or LESSONS_ONLY,
        **fields,
    }
    return client.post("/api/v1/access-codes", json=body)


@pytest.fixture(name="class_uuid")
def class_uuid_fixture(client):
    """Log in as Jordan and create a class with no codes."""
    login(client, JORDAN)
    return create_class(client, "Code Class")["class_uuid"]


def redeem(client, code):
    """POST /access-codes/redeem as the logged-in substitute."""
    return client.post("/api/v1/access-codes/redeem", json={"code": code})


def code_string(access_code_id):
    """Return the code string of a code."""
    return query_one(
        "SELECT code FROM access_codes WHERE access_code_id = ?", (access_code_id,)
    )[0]


# Generate ------------------------------------------------------------------


def test_generate_code(client, class_uuid):
    """A teacher generates a code in the XXXXX-XXXXX format."""
    response = generate(client, [class_uuid])
    assert response.status_code == 201
    body = response.get_json()
    assert CODE_PATTERN.fullmatch(body["code"])
    assert body["status"] == "unused"
    assert body["shared"] == LESSONS_ONLY
    assert body["recipient_email"] is None
    assert body["substitute_name"] is None
    assert [c["class_uuid"] for c in body["classes"]] == [class_uuid]
    assert body["starts_at"].endswith("Z")


def test_several_codes_for_same_class(client, class_uuid):
    """Teachers may generate any number of codes for the same classes."""
    first = generate(client, [class_uuid]).get_json()["code"]
    second = generate(client, [class_uuid]).get_json()["code"]
    assert first != second


def test_generate_requires_owned_classes(client, class_uuid):
    """Every selected class must belong to the teacher."""
    login(client, RILEY)
    assert generate(client, [class_uuid]).status_code == 403


SHARE_ERRORS = [
    {"lesson_plans": False, "notes": False, "roster": False, "seating_chart": False},
    {"lesson_plans": False, "notes": False, "roster": False, "seating_chart": True},
    {"lesson_plans": 1, "notes": False, "roster": False, "seating_chart": False},
    {"lesson_plans": True},
]


@pytest.mark.parametrize("shared", SHARE_ERRORS)
def test_generate_validates_shared(client, class_uuid, shared):
    """At least one category, booleans only, seating requires roster."""
    assert generate(client, [class_uuid], shared=shared).status_code == 400


def test_generate_validates_window(client, class_uuid):
    """The window must end after it starts and end in the future."""
    backwards = generate(
        client, [class_uuid], starts_at=api_time(HOUR), ends_at=api_time(-HOUR)
    )
    past = generate(
        client, [class_uuid], starts_at=api_time(-2 * HOUR), ends_at=api_time(-HOUR)
    )
    naive = generate(client, [class_uuid], starts_at="2030-01-01T00:00:00")
    assert backwards.status_code == 400
    assert past.status_code == 400
    assert naive.status_code == 400
    assert generate(client, []).status_code == 400


# List ----------------------------------------------------------------------


def test_teacher_and_substitute_lists(client, class_uuid):
    """Teachers see their codes with the string; substitutes see theirs without."""
    code = generate(client, [class_uuid]).get_json()["code"]
    teacher_codes = client.get("/api/v1/access-codes").get_json()
    assert teacher_codes[0]["code"] == code

    login(client, ALEX)
    redeem(client, code)
    substitute_codes = client.get("/api/v1/access-codes").get_json()
    assert len(substitute_codes) == 1
    assert "code" not in substitute_codes[0]
    assert "recipient_email" not in substitute_codes[0]
    assert substitute_codes[0]["teacher_name"] == "Jordan Lee"
    assert substitute_codes[0]["status"] == "active"


# Share ---------------------------------------------------------------------


def share(client, access_code_id, email=TAYLOR):
    """POST /access-codes/<id>/share."""
    return client.post(
        f"/api/v1/access-codes/{access_code_id}/share", json={"email": email}
    )


def test_share_sends_email_and_records_recipient(client, class_uuid):
    """Sharing emails the code and stores the address."""
    body = generate(client, [class_uuid]).get_json()
    response = share(client, body["access_code_id"])
    assert response.status_code == 200
    assert response.get_json()["recipient_email"] == TAYLOR
    sent = margivelle.mail.SENT_EMAILS
    assert len(sent) == 1
    assert sent[0]["to"] == TAYLOR
    assert body["code"] in sent[0]["body"]
    assert "Code Class" in sent[0]["body"]


def test_share_email_lists_each_class_with_its_periods(client):
    """Two sections of one course can be told apart in the email.

    The second section meets in period 3, and in period 5 on Fridays.
    """
    login(client, JORDAN)
    math_7_sections = [
        "23e00e8f-81f9-44a7-80c1-2a00bdefa507",
        "f1c31b5c-9949-4cde-96ef-0a5e46588811",
    ]
    access_code_id = generate(client, math_7_sections).get_json()["access_code_id"]
    assert share(client, access_code_id).status_code == 200
    assert (
        "Classes: Mathematics 7 · Period 1, Mathematics 7 · Periods 3, 5"
        in margivelle.mail.SENT_EMAILS[-1]["body"]
    )


def test_share_again_replaces_recipient(client, class_uuid):
    """Sharing an unused code again stores the latest address."""
    access_code_id = generate(client, [class_uuid]).get_json()["access_code_id"]
    share(client, access_code_id, TAYLOR)
    response = share(client, access_code_id, ALEX)
    assert response.get_json()["recipient_email"] == ALEX


@pytest.mark.parametrize("case", ["redeemed", "revoked", "expired"])
def test_share_only_unused_codes(client, class_uuid, case):
    """Redeemed, revoked, and expired codes cannot be shared."""
    options = {
        "redeemed": {"redeemed_by": ALEX},
        "revoked": {"revoked_at": db_time()},
        "expired": {"starts_at": db_time(-2 * HOUR), "ends_at": db_time(-HOUR)},
    }[case]
    access_code_id = insert_access_code([class_uuid], **options)
    assert share(client, access_code_id).status_code == 409
    assert margivelle.mail.SENT_EMAILS == []


def test_share_failure_changes_nothing(client, class_uuid, monkeypatch):
    """A failed send returns 502 and leaves recipient_email unchanged."""

    def fail(*_args):
        raise smtplib.SMTPException("down")

    monkeypatch.setattr(margivelle.mail, "send_access_code_email", fail)
    access_code_id = generate(client, [class_uuid]).get_json()["access_code_id"]
    response = share(client, access_code_id)
    assert response.status_code == 502
    assert "could not be sent" in response.get_json()["message"]
    recipient = query_one(
        "SELECT recipient_email FROM access_codes WHERE access_code_id = ?",
        (access_code_id,),
    )[0]
    assert recipient is None


def test_share_refused_address(client, class_uuid, monkeypatch):
    """An address the mail service rejects returns 422 and saves nothing."""

    def refuse(*_args):
        raise smtplib.SMTPDataError(550, b"Invalid `to` field")

    monkeypatch.setattr(margivelle.mail, "send_access_code_email", refuse)
    access_code_id = generate(client, [class_uuid]).get_json()["access_code_id"]
    response = share(client, access_code_id)
    assert response.status_code == 422
    assert "refused this address" in response.get_json()["message"]
    recipient = query_one(
        "SELECT recipient_email FROM access_codes WHERE access_code_id = ?",
        (access_code_id,),
    )[0]
    assert recipient is None


def test_code_redeemed_during_send(client, class_uuid, monkeypatch):
    """If the code is used while the email is sent, Share returns 409."""
    access_code_id = generate(client, [class_uuid]).get_json()["access_code_id"]

    def redeem_meanwhile(*_args):
        run_sql(
            "UPDATE access_codes SET redeemed_by = ?, redeemed_at = ? "
            "WHERE access_code_id = ?",
            (user_id_of(ALEX), db_time(), access_code_id),
        )

    monkeypatch.setattr(margivelle.mail, "send_access_code_email", redeem_meanwhile)
    assert share(client, access_code_id).status_code == 409
    recipient = query_one(
        "SELECT recipient_email FROM access_codes WHERE access_code_id = ?",
        (access_code_id,),
    )[0]
    assert recipient is None


def test_other_teacher_cannot_share_or_revoke(client, class_uuid):
    """Codes of another teacher are invisible (404)."""
    access_code_id = generate(client, [class_uuid]).get_json()["access_code_id"]
    login(client, RILEY)
    assert share(client, access_code_id).status_code == 404
    revoke = client.post(f"/api/v1/access-codes/{access_code_id}/revoke")
    assert revoke.status_code == 404


def test_share_validates_email(client, class_uuid):
    """The email must look like an address."""
    access_code_id = generate(client, [class_uuid]).get_json()["access_code_id"]
    assert share(client, access_code_id, "not-an-email").status_code == 400


# Revoke --------------------------------------------------------------------


def test_revoke_ends_access(client, class_uuid):
    """Revoking takes effect on the substitute's next request; it is idempotent."""
    access_code_id = insert_access_code([class_uuid], redeemed_by=TAYLOR)
    url = f"/api/v1/access-codes/{access_code_id}/revoke"
    response = client.post(url)
    assert response.status_code == 200
    assert response.get_json()["status"] == "revoked"
    assert client.post(url).status_code == 200

    login(client, TAYLOR)
    assert client.get(f"/api/v1/classes/{class_uuid}").status_code == 404


# Redeem --------------------------------------------------------------------


def test_copied_code_redeemable_by_any_substitute(client, class_uuid):
    """A code without a recipient can be redeemed by any substitute."""
    code = generate(client, [class_uuid]).get_json()["code"]
    login(client, ALEX)
    response = redeem(client, code)
    assert response.status_code == 200
    assert response.get_json()["status"] == "active"
    assert client.get(f"/api/v1/classes/{class_uuid}").status_code == 200


def test_emailed_code_only_for_recipient(client, class_uuid):
    """A shared code is redeemable only by the matching email, any case."""
    access_code_id = insert_access_code([class_uuid], recipient_email=TAYLOR.upper())
    code = code_string(access_code_id)
    login(client, ALEX)
    assert redeem(client, code).status_code == 404
    login(client, TAYLOR)
    assert redeem(client, code).status_code == 200


@pytest.mark.parametrize(
    "transform",
    [str.lower, lambda c: c.replace("-", ""), lambda c: f"  {c[:3]} {c[3:]} "],
)
def test_redeem_normalizes_input(client, class_uuid, transform):
    """Lowercase, missing hyphen, and spaces are accepted."""
    code = generate(client, [class_uuid]).get_json()["code"]
    login(client, ALEX)
    assert redeem(client, transform(code)).status_code == 200


def test_redeem_errors(client, class_uuid):
    """Used codes are 409; revoked and expired codes are 403."""
    used = insert_access_code([class_uuid], redeemed_by=TAYLOR)
    revoked = insert_access_code([class_uuid], revoked_at=db_time())
    expired = insert_access_code(
        [class_uuid], starts_at=db_time(-2 * HOUR), ends_at=db_time(-HOUR)
    )
    login(client, ALEX)
    assert redeem(client, code_string(used)).status_code == 409
    assert redeem(client, code_string(revoked)).status_code == 403
    assert redeem(client, code_string(expired)).status_code == 403
    # These are not guesses, so they are not counted.
    attempts = query_one(
        "SELECT failed_code_attempts FROM users WHERE email = ?", (ALEX,)
    )[0]
    assert attempts == 0


def test_early_redemption_gives_access_at_start(client, class_uuid):
    """A code redeemed before starts_at grants nothing until starts_at."""
    access_code_id = insert_access_code(
        [class_uuid], starts_at=db_time(HOUR), ends_at=db_time(2 * HOUR)
    )
    login(client, ALEX)
    response = redeem(client, code_string(access_code_id))
    assert response.status_code == 200
    assert response.get_json()["status"] == "scheduled"
    assert client.get(f"/api/v1/classes/{class_uuid}").status_code == 404

    run_sql(
        "UPDATE access_codes SET starts_at = ? WHERE access_code_id = ?",
        (db_time(-HOUR), access_code_id),
    )
    assert client.get(f"/api/v1/classes/{class_uuid}").status_code == 200


# Wrong-code limit -----------------------------------------------------------


def wrong_codes(client, count):
    """Submit count unknown codes and return the last response."""
    response = None
    for _ in range(count):
        response = redeem(client, "WRONG-CODES")
    return response


def test_lock_after_five_wrong_codes(client, class_uuid):
    """The sixth attempt is 429, even with a valid code."""
    code = generate(client, [class_uuid]).get_json()["code"]
    login(client, ALEX)
    assert wrong_codes(client, 5).status_code == 404
    assert redeem(client, code).status_code == 429


def test_lock_clears_after_fifteen_minutes(client, class_uuid):
    """The lock ends 15 minutes after the last wrong code."""
    code = generate(client, [class_uuid]).get_json()["code"]
    login(client, ALEX)
    wrong_codes(client, 5)
    run_sql(
        "UPDATE users SET last_failed_code_attempt_at = ? WHERE email = ?",
        (db_time(-datetime.timedelta(minutes=16)), ALEX),
    )
    assert redeem(client, code).status_code == 200


def test_quiet_gap_restarts_count(client):
    """A gap of 15 minutes or more starts the count again at 1."""
    login(client, ALEX)
    wrong_codes(client, 4)
    run_sql(
        "UPDATE users SET last_failed_code_attempt_at = ? WHERE email = ?",
        (db_time(-datetime.timedelta(minutes=15)), ALEX),
    )
    wrong_codes(client, 1)
    attempts = query_one(
        "SELECT failed_code_attempts FROM users WHERE email = ?", (ALEX,)
    )[0]
    assert attempts == 1


def test_success_resets_count(client, class_uuid):
    """A successful redemption resets the wrong-code counter."""
    code = generate(client, [class_uuid]).get_json()["code"]
    login(client, ALEX)
    wrong_codes(client, 4)
    assert redeem(client, code).status_code == 200
    attempts = query_one(
        "SELECT failed_code_attempts FROM users WHERE email = ?", (ALEX,)
    )[0]
    assert attempts == 0


def test_recipient_mismatch_counts_as_wrong(client, class_uuid):
    """A code emailed to someone else counts as a wrong attempt."""
    access_code_id = insert_access_code([class_uuid], recipient_email=TAYLOR)
    login(client, ALEX)
    redeem(client, code_string(access_code_id))
    attempts = query_one(
        "SELECT failed_code_attempts FROM users WHERE email = ?", (ALEX,)
    )[0]
    assert attempts == 1


# Codes whose classes are deleted -----------------------------------------


def test_deleting_one_class_keeps_code_for_the_rest(client, class_uuid):
    """A code still covering another class keeps working for that class."""
    other = create_class(client, "Second Class")["class_uuid"]
    code = generate(client, [class_uuid, other]).get_json()["code"]
    client.delete(f"/api/v1/classes/{class_uuid}")
    login(client, ALEX)
    response = redeem(client, code)
    assert response.status_code == 200
    assert [c["class_uuid"] for c in response.get_json()["classes"]] == [other]


def test_code_left_without_classes_cannot_be_redeemed(client, class_uuid):
    """A code that lost its classes before this fix is refused, not redeemed."""
    access_code_id = insert_access_code([class_uuid])
    run_sql(
        "DELETE FROM access_code_classes WHERE access_code_id = ?", (access_code_id,)
    )
    login(client, ALEX)
    response = redeem(client, code_string(access_code_id))
    assert response.status_code == 403
    assert "no longer includes any classes" in response.get_json()["message"]


# Status -------------------------------------------------------------------


def test_status_values(client, class_uuid):
    """Teacher list reports each status."""
    insert_access_code([class_uuid], code="AAAAA-UNUSD")
    insert_access_code([class_uuid], code="AAAAA-ACTVE", redeemed_by=TAYLOR)
    insert_access_code(
        [class_uuid],
        code="AAAAA-SCHED",
        redeemed_by=TAYLOR,
        starts_at=db_time(HOUR),
        ends_at=db_time(2 * HOUR),
    )
    insert_access_code(
        [class_uuid],
        code="AAAAA-EXPRD",
        starts_at=db_time(-2 * HOUR),
        ends_at=db_time(-HOUR),
    )
    insert_access_code([class_uuid], code="AAAAA-RVKED", revoked_at=db_time())
    statuses = {
        c["code"]: c["status"] for c in client.get("/api/v1/access-codes").get_json()
    }
    assert statuses["AAAAA-UNUSD"] == "unused"
    assert statuses["AAAAA-ACTVE"] == "active"
    assert statuses["AAAAA-SCHED"] == "scheduled"
    assert statuses["AAAAA-EXPRD"] == "expired"
    assert statuses["AAAAA-RVKED"] == "revoked"
