"""Authorization matrix: who can read and write a class.

The class under test is created by Jordan in each test, so seed codes do not
affect it.  Substitute access comes from codes inserted with chosen windows.
"""

import datetime

import pytest
from conftest import (
    ALEX,
    JORDAN,
    MORGAN,
    PAT,
    RILEY,
    SAM,
    TAYLOR,
    create_class,
    insert_access_code,
    login,
)

from margivelle.api.common import db_time

HOUR = datetime.timedelta(hours=1)
ALL_CATEGORIES = ("lesson_plans", "notes", "roster", "seating_chart")
CATEGORY_KEYS = {
    "lesson_plans": "lesson_plans",
    "notes": "notes",
    "roster": "students",
    "seating_chart": "seating_charts",
}


@pytest.fixture(name="class_uuid")
def class_uuid_fixture(client):
    """Create a class owned by Jordan, then log out."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Matrix Class")["class_uuid"]
    client.delete("/api/v1/accounts/sessions")
    return class_uuid


def code_for(class_uuid, case):
    """Insert a code for Taylor matching one access case."""
    if case == "active":
        insert_access_code([class_uuid], redeemed_by=TAYLOR, shared=ALL_CATEGORIES)
    elif case == "unused":
        insert_access_code([class_uuid], shared=ALL_CATEGORIES)
    elif case == "scheduled":
        insert_access_code(
            [class_uuid],
            redeemed_by=TAYLOR,
            starts_at=db_time(HOUR),
            ends_at=db_time(2 * HOUR),
        )
    elif case == "expired":
        insert_access_code(
            [class_uuid],
            redeemed_by=TAYLOR,
            starts_at=db_time(-2 * HOUR),
            ends_at=db_time(-HOUR),
        )
    elif case == "revoked":
        insert_access_code([class_uuid], redeemed_by=TAYLOR, revoked_at=db_time())


READ_CASES = [
    (JORDAN, None, 200),
    (RILEY, None, 404),  # other teacher, same school
    (SAM, None, 404),  # other teacher, other school
    (MORGAN, None, 404),  # admin of the class's school
    (PAT, None, 404),
    (TAYLOR, "active", 200),
    (TAYLOR, "unused", 404),
    (TAYLOR, "scheduled", 404),
    (TAYLOR, "expired", 404),
    (TAYLOR, "revoked", 404),
    (ALEX, None, 404),  # substitute without a code
]


@pytest.mark.parametrize(("email", "case", "status"), READ_CASES)
def test_read_class_detail(client, class_uuid, email, case, status):
    """Only the owner and a substitute with an active code can read a class."""
    code_for(class_uuid, case)
    login(client, email)
    assert client.get(f"/api/v1/classes/{class_uuid}").status_code == status


def test_anonymous_read_is_401(client, class_uuid):
    """Reading a class requires login."""
    assert client.get(f"/api/v1/classes/{class_uuid}").status_code == 401


def write_requests(class_uuid):
    """Return (method, url, body) for every class write route."""
    base = f"/api/v1/classes/{class_uuid}"
    return [
        ("patch", base, {"name": "Hacked"}),
        ("delete", base, None),
        (
            "post",
            f"{base}/lesson-plans",
            {"title": "T", "content": "C", "lesson_date": "2030-01-01"},
        ),
        ("patch", f"{base}/lesson-plans/1", {"title": "T"}),
        ("delete", f"{base}/lesson-plans/1", None),
        ("post", f"{base}/notes", {"title": "T", "content": "C"}),
        ("patch", f"{base}/notes/1", {"title": "T"}),
        ("delete", f"{base}/notes/1", None),
        ("post", f"{base}/students", {"fullname": "S"}),
        ("patch", f"{base}/students/1", {"fullname": "S"}),
        ("delete", f"{base}/students/1", None),
        (
            "post",
            f"{base}/seating-charts",
            {"name": "C", "row_count": 1, "column_count": 1},
        ),
        ("patch", f"{base}/seating-charts/1", {"name": "C"}),
        ("delete", f"{base}/seating-charts/1", None),
    ]


@pytest.mark.parametrize("email", [RILEY, SAM, MORGAN, TAYLOR, ALEX])
def test_non_owner_writes_are_404(client, class_uuid, email):
    """Everyone but the owner gets 404 on every write route.

    Taylor holds an active code, so this also shows a substitute who can
    read a class still cannot write to it.
    """
    insert_access_code([class_uuid], redeemed_by=TAYLOR, shared=ALL_CATEGORIES)
    login(client, email)
    for method, url, body in write_requests(class_uuid):
        response = getattr(client, method)(url, json=body)
        assert response.status_code == 404, (method, url)


def test_anonymous_writes_are_401(client, class_uuid):
    """Write routes require login."""
    for method, url, body in write_requests(class_uuid):
        response = getattr(client, method)(url, json=body)
        assert response.status_code == 401, (method, url)


def test_substitute_sees_only_shared_categories(client, class_uuid):
    """Categories not shared are omitted from the detail."""
    insert_access_code([class_uuid], redeemed_by=TAYLOR, shared=("notes",))
    login(client, TAYLOR)
    body = client.get(f"/api/v1/classes/{class_uuid}").get_json()
    assert body["can_edit"] is False
    assert body["shared"] == {
        "lesson_plans": False,
        "notes": True,
        "roster": False,
        "seating_chart": False,
    }
    assert "notes" in body
    for key in ("lesson_plans", "students", "seating_charts"):
        assert key not in body
    assert body["class"]["teacher_name"] == "Jordan Lee"
    assert "class_id" not in body["class"]


def test_substitute_sees_union_of_two_codes(client, class_uuid):
    """Two active codes for one class give the union of their categories."""
    insert_access_code([class_uuid], redeemed_by=TAYLOR, shared=("notes",))
    insert_access_code(
        [class_uuid], redeemed_by=TAYLOR, shared=("roster", "seating_chart")
    )
    login(client, TAYLOR)
    body = client.get(f"/api/v1/classes/{class_uuid}").get_json()
    assert body["shared"] == {
        "lesson_plans": False,
        "notes": True,
        "roster": True,
        "seating_chart": True,
    }
    for category in ("notes", "roster", "seating_chart"):
        assert CATEGORY_KEYS[category] in body


def test_substitute_class_list(client, class_uuid):
    """A substitute's class list has only active classes and their shares."""
    insert_access_code([class_uuid], redeemed_by=TAYLOR, shared=("notes",))
    login(client, ALEX)
    assert client.get("/api/v1/classes").get_json() == []

    login(client, TAYLOR)
    classes = {c["class_uuid"]: c for c in client.get("/api/v1/classes").get_json()}
    ours = classes[class_uuid]
    assert ours["teacher_name"] == "Jordan Lee"
    assert ours["shared"]["notes"] is True
    assert ours["lesson_plan_count"] is None  # lesson plans not shared
    assert ours["access_ends_at"].endswith("Z")


def test_admin_lists_only_own_school_without_rosters(client):
    """The admin directory lists only the admin's school, with counts only."""
    login(client, PAT)
    classes = client.get("/api/v1/classes").get_json()
    assert [c["name"] for c in classes] == ["English 8"]
    assert set(classes[0]) == {
        "class_uuid",
        "name",
        "meetings",
        "room",
        "teacher_name",
        "school_name",
        "student_count",
    }

    login(client, MORGAN)
    names = {c["name"] for c in client.get("/api/v1/classes").get_json()}
    assert "English 8" not in names
    assert "Science 7" in names


def test_admin_cannot_list_access_codes(client):
    """Admins have no access-code endpoints."""
    login(client, MORGAN)
    assert client.get("/api/v1/access-codes").status_code == 403


@pytest.mark.parametrize("email", [TAYLOR, MORGAN])
def test_only_teachers_create_classes(client, email):
    """Substitutes and admins cannot create classes."""
    login(client, email)
    response = client.post("/api/v1/classes", json={"name": "Nope"})
    assert response.status_code == 403


@pytest.mark.parametrize("email", [JORDAN, MORGAN])
def test_only_substitutes_redeem(client, email):
    """Teachers and admins cannot redeem codes."""
    login(client, email)
    response = client.post("/api/v1/access-codes/redeem", json={"code": "CPYMX-SEED4"})
    assert response.status_code == 403


@pytest.mark.parametrize(
    ("shared", "visible"), [(("roster",), True), (("notes",), False)]
)
def test_student_needs_travel_with_the_roster(client, class_uuid, shared, visible):
    """A substitute sees students' needs and notes only if the roster is shared."""
    login(client, JORDAN)
    client.post(
        f"/api/v1/classes/{class_uuid}/students",
        json={
            "fullname": "Ben",
            "support_needs": ["medical"],
            "support_note": "EpiPen in the top drawer.",
        },
    )
    client.delete("/api/v1/accounts/sessions")
    insert_access_code([class_uuid], redeemed_by=TAYLOR, shared=shared)
    login(client, TAYLOR)
    body = client.get(f"/api/v1/classes/{class_uuid}").get_json()
    if visible:
        [student] = body["students"]
        assert student["support_needs"] == ["medical"]
        assert student["support_note"] == "EpiPen in the top drawer."
    else:
        assert "students" not in body
        assert "EpiPen" not in str(body)
