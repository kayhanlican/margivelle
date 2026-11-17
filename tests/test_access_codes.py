"""Temporary grants, role boundaries, and multi-class transaction integrity."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest

pytestmark = pytest.mark.integration
COLLECTION = "/api/v1/access-codes"
REDEEM = f"{COLLECTION}/redeem"


def redeem(client, code):
    """Redeem through the public API."""
    return client.post(REDEEM, json={"code": code["code"]})


def test_complete_handoff_grants_only_selected_classes(login, make_code, class_url):
    """Verify complete handoff grants only selected classes."""
    teacher = login(1)
    response = teacher.post(
        class_url() + "/notes",
        json={"title": "Instructions", "content": "Read this first"},
    )
    assert response.status_code == 201
    substitute = login(3)
    assert substitute.get(class_url()).status_code == 404
    code = make_code([1])
    assert redeem(substitute, code).status_code == 200
    detail = substitute.get(class_url()).get_json()
    assert detail["notes"][0]["content"] == "Read this first"
    assert detail["permissions"]["can_edit"] is False
    assert substitute.get(class_url(2)).status_code == 404
    assert [
        c["class_id"] for c in substitute.get("/api/v1/classes").get_json()["classes"]
    ] == [1]
    assert substitute.patch(class_url(), json={"name": "Changed"}).status_code == 403
    windows = substitute.get(f"{COLLECTION}/mine").get_json()["access_windows"]
    assert len(windows) == 1
    assert windows[0]["teacher_name"] == "Teacher One"
    assert [c["class_id"] for c in windows[0]["classes"]] == [1]
    assert login(4).get(f"{COLLECTION}/mine").get_json()["access_windows"] == []


def test_multiclass_code_deduplicates_class_ids(login, make_code, sql):
    """Verify multiclass code deduplicates class ids."""
    code = make_code([1, 2, 1])
    assert code["class_ids"] == [1, 2]
    assert redeem(login(3), code).status_code == 200
    assert len(sql("SELECT * FROM class_members WHERE user_id = 3")) == 2
    assert len(sql("SELECT * FROM access_code_classes")) == 2


@pytest.mark.parametrize(
    ("class_ids", "status"),
    [([], 400), ([True], 400), (["1"], 400), ([0], 400), ([1, 3], 403), ([9999], 403)],
)
def test_invalid_selection_creates_no_partial_code(login, sql, class_ids, status):
    """Verify invalid selection creates no partial code."""
    now = datetime.now(UTC)
    response = login(1).post(
        COLLECTION,
        json={
            "class_ids": class_ids,
            "access_starts_at": now.isoformat(),
            "access_ends_at": (now + timedelta(hours=1)).isoformat(),
        },
    )
    assert response.status_code == status
    assert sql("SELECT * FROM access_codes") == []
    assert sql("SELECT * FROM access_code_classes") == []


@pytest.mark.parametrize(
    "window",
    [
        {"access_starts_at": "invalid", "access_ends_at": "2099-01-02T00:00:00Z"},
        {
            "access_starts_at": "2099-01-01T00:00:00",
            "access_ends_at": "2099-01-02T00:00:00Z",
        },
        {
            "access_starts_at": "2099-01-02T00:00:00Z",
            "access_ends_at": "2099-01-01T00:00:00Z",
        },
        {
            "access_starts_at": "2099-01-01T00:00:00Z",
            "access_ends_at": "2099-01-01T00:00:00Z",
        },
        {
            "access_starts_at": "2000-01-01T00:00:00Z",
            "access_ends_at": "2000-01-02T00:00:00Z",
        },
    ],
)
def test_invalid_windows_are_rejected_without_writes(login, sql, window):
    """Verify invalid windows are rejected without writes."""
    assert (
        login(1).post(COLLECTION, json={"class_ids": [1], **window}).status_code == 400
    )
    assert sql("SELECT * FROM access_codes") == []


@pytest.mark.parametrize("user_id", [3, 5])
def test_only_teachers_can_create_codes(login, user_id):
    """Verify only teachers can create codes."""
    assert login(user_id).post(COLLECTION, json={}).status_code == 403


@pytest.mark.parametrize("user_id", [1, 5])
def test_only_substitutes_can_redeem_codes(login, make_code, user_id):
    """Verify only substitutes can redeem codes."""
    code = make_code()
    assert redeem(login(user_id), code).status_code == 403


@pytest.mark.parametrize(
    ("method", "path"),
    [("post", COLLECTION), ("post", REDEEM), ("get", f"{COLLECTION}/mine")],
)
def test_anonymous_code_requests_are_denied(client, method, path):
    """Verify anonymous code requests are denied."""
    assert getattr(client, method)(path, json={}).status_code == 401


@pytest.mark.parametrize(
    ("payload", "status"),
    [
        ({}, 400),
        ({"code": " "}, 400),
        ({"code": 123}, 400),
        ({"code": "does-not-exist"}, 404),
    ],
)
def test_invalid_redemption_creates_no_membership(login, sql, payload, status):
    """Verify invalid redemption creates no membership."""
    assert login(3).post(REDEEM, json=payload).status_code == status
    assert sql("SELECT * FROM class_members WHERE user_id = 3") == []


def test_code_normalization_and_one_substitute_limit(login, make_code, sql):
    """Verify code normalization and one substitute limit."""
    code = make_code()
    first = login(3)
    assert (
        first.post(REDEEM, json={"code": " " + code["code"].lower() + " "}).status_code
        == 200
    )
    assert redeem(first, code).status_code == 409
    assert redeem(login(4), code).status_code == 409
    assert len(sql("SELECT * FROM class_members")) == 1
    assert sql("SELECT redeemed_by FROM access_codes")[0]["redeemed_by"] == 3


def test_future_code_can_be_redeemed_without_early_access(
    login, make_code, class_url, sql
):
    """Verify future code can be redeemed without early access."""
    now = datetime.now(UTC)
    code = make_code(start=now + timedelta(days=1), end=now + timedelta(days=2))
    substitute = login(3)
    assert redeem(substitute, code).status_code == 200
    assert substitute.get(class_url()).status_code == 404
    assert substitute.get("/api/v1/classes").get_json()["classes"] == []
    teacher_classes = login(1).get("/api/v1/classes").get_json()["classes"]
    math = next(c for c in teacher_classes if c["class_id"] == 1)
    assert math["substitute_access"][0]["status"] == "upcoming"
    # Move both independent grant windows to an active interval, without sleeping.
    sql("UPDATE access_codes SET access_starts_at = datetime('now', '-1 hour')")
    sql("UPDATE class_members SET starts_at = datetime('now', '-1 hour')")
    assert substitute.get(class_url()).status_code == 200


@pytest.mark.parametrize(
    "change",
    [
        "UPDATE access_codes SET revoked_at = CURRENT_TIMESTAMP",
        "UPDATE class_members SET revoked_at = CURRENT_TIMESTAMP",
        "UPDATE access_codes SET access_ends_at = CURRENT_TIMESTAMP",
        "UPDATE class_members SET expires_at = CURRENT_TIMESTAMP",
        "UPDATE access_codes SET access_starts_at = datetime('now', '+10 minutes')",
        "UPDATE class_members SET starts_at = datetime('now', '+10 minutes')",
        "UPDATE access_codes SET redeemed_by = 4",
    ],
)
def test_each_grant_condition_is_enforced_on_every_read(
    login, make_code, class_url, sql, change
):
    """Verify each grant condition is enforced on every read."""
    substitute = login(3)
    assert redeem(substitute, make_code()).status_code == 200
    assert substitute.get(class_url()).status_code == 200
    sql(change)
    assert substitute.get(class_url()).status_code == 404
    assert substitute.get("/api/v1/classes/1").status_code == 404
    assert substitute.get("/api/v1/classes").get_json()["classes"] == []


@pytest.mark.parametrize(
    "change",
    [
        "UPDATE access_codes SET revoked_at = CURRENT_TIMESTAMP",
        "UPDATE access_codes SET access_ends_at = CURRENT_TIMESTAMP",
    ],
)
def test_expired_or_revoked_code_cannot_be_redeemed(login, make_code, sql, change):
    """Verify expired or revoked code cannot be redeemed."""
    code = make_code()
    sql(change)
    assert redeem(login(3), code).status_code == 403
    assert sql("SELECT * FROM class_members") == []
    assert sql("SELECT redeemed_by FROM access_codes")[0]["redeemed_by"] is None


def test_second_membership_failure_rolls_back_entire_redemption(login, make_code, sql):
    """Verify second membership failure rolls back entire redemption."""
    code = make_code([1, 2])
    sql("""CREATE TRIGGER reject_second_membership BEFORE INSERT ON class_members
        WHEN NEW.class_id = 2 BEGIN SELECT RAISE(ABORT, 'injected failure'); END""")
    assert redeem(login(3), code).status_code == 500
    assert sql("SELECT * FROM class_members") == []
    row = sql("SELECT redeemed_by, redeemed_at FROM access_codes")[0]
    assert row == {"redeemed_by": None, "redeemed_at": None}
    sql("DROP TRIGGER reject_second_membership")
    assert redeem(login(3), code).status_code == 200


def test_second_class_link_failure_rolls_back_code_creation(login, sql):
    """Verify second class link failure rolls back code creation."""
    sql("""CREATE TRIGGER reject_second_link BEFORE INSERT ON access_code_classes
        WHEN NEW.class_id = 2 BEGIN SELECT RAISE(ABORT, 'injected failure'); END""")
    now = datetime.now(UTC)
    response = login(1).post(
        COLLECTION,
        json={
            "class_ids": [1, 2],
            "access_starts_at": now.isoformat(),
            "access_ends_at": (now + timedelta(hours=1)).isoformat(),
        },
    )
    assert response.status_code == 500
    assert sql("SELECT * FROM access_codes") == []
    assert sql("SELECT * FROM access_code_classes") == []


def test_overlapping_codes_do_not_duplicate_dashboard_classes(login, make_code):
    """Verify overlapping codes do not duplicate dashboard classes."""
    substitute = login(3)
    assert redeem(substitute, make_code()).status_code == 200
    assert redeem(substitute, make_code()).status_code == 200
    assert [
        c["class_id"] for c in substitute.get("/api/v1/classes").get_json()["classes"]
    ] == [1]


def test_simultaneous_redemption_has_exactly_one_winner(login, make_code, sql):
    """Concurrent substitutes must never both acquire the same code."""
    code = make_code([1, 2])
    clients = [login(3), login(4)]
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(
            pool.map(lambda client: redeem(client, code).status_code, clients)
        )
    assert sorted(results) == [200, 409]
    winner = sql("SELECT redeemed_by FROM access_codes")[0]["redeemed_by"]
    memberships = sql("SELECT user_id, class_id FROM class_members")
    assert len(memberships) == 2
    assert {m["user_id"] for m in memberships} == {winner}
    assert {m["class_id"] for m in memberships} == {1, 2}
