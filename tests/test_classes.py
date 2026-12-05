"""Tests for creating, reading, updating, and deleting classes."""

import pytest
from conftest import JORDAN, create_class, login


def test_create_class(client):
    """A teacher can create a class."""
    login(client, JORDAN)
    body = create_class(client, "Geometry", 3, "Room 9")
    assert body["name"] == "Geometry"
    assert [m["period"] for m in body["meetings"]] == [3, 3, 3, 3, 3]
    assert body["room"] == "Room 9"
    assert body["class_uuid"]

    listing = client.get("/api/v1/classes").get_json()
    assert body["class_uuid"] in [c["class_uuid"] for c in listing]
    assert "class_id" not in body


def test_read_class_detail(client):
    """The owner can read a class's detail."""
    login(client, JORDAN)
    created = create_class(client, "Geometry", 3, "Room 9")
    response = client.get(f"/api/v1/classes/{created['class_uuid']}")
    assert response.status_code == 200
    body = response.get_json()
    assert body["class"]["name"] == "Geometry"
    assert body["lesson_plans"] == []
    assert body["notes"] == []
    assert body["students"] == []
    assert body["seating_charts"] == []


def test_update_class(client):
    """The owner can rename a class and change its room and meetings."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Geometry")["class_uuid"]
    response = client.patch(
        f"/api/v1/classes/{class_uuid}",
        json={
            "name": "Geometry II",
            "room": "Room 10",
            "meetings": [{"weekday": "tue", "period": 4}],
        },
    )
    assert response.status_code == 200
    detail = client.get(f"/api/v1/classes/{class_uuid}").get_json()["class"]
    assert detail["name"] == "Geometry II"
    assert detail["meetings"] == [
        {"weekday": "tue", "period": 4, "start_time": None, "end_time": None}
    ]
    assert detail["room"] == "Room 10"


def test_delete_class(client):
    """The owner can delete a class; it is then gone."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Geometry")["class_uuid"]
    assert client.delete(f"/api/v1/classes/{class_uuid}").status_code == 204
    assert client.get(f"/api/v1/classes/{class_uuid}").status_code == 404


def test_create_class_rejects_bad_fields(client):
    """Missing name, a class-wide period, and unknown fields are rejected."""
    login(client, JORDAN)
    assert client.post("/api/v1/classes", json={"room": "1"}).status_code == 400
    assert (
        client.post("/api/v1/classes", json={"name": "A", "period": 1}).status_code
        == 400
    )
    assert (
        client.post("/api/v1/classes", json={"name": "A", "color": "red"}).status_code
        == 400
    )


def test_unknown_class_is_404(client):
    """A class that does not exist returns 404."""
    login(client, JORDAN)
    response = client.get("/api/v1/classes/00000000-0000-0000-0000-000000000000")
    assert response.status_code == 404


def meets(**fields):
    """Return class fields with one Monday meeting holding fields."""
    return {"meetings": [{"weekday": "mon", **fields}]}


CLASS_LIMIT_CASES = [
    {"name": ""},
    {"name": "x" * 201},
    {"name": 5},
    {"room": "x" * 101},
    {"room": 7},
    {"color": "red"},
    {"period": 3},
    {"meetings": "mon"},
    {"meetings": ["mon"]},
    {"meetings": [{"period": 1}]},
    {"meetings": [{"weekday": "monday"}]},
    {"meetings": [{"weekday": "sat"}]},
    {"meetings": [{"weekday": "sun"}]},
    {"meetings": [{"weekday": "mon"}, {"weekday": "mon", "period": 2}]},
    meets(room="1"),
    meets(period=0),
    meets(period=21),
    meets(period=True),
    meets(period="3"),
    meets(start_time="8:00", end_time="09:00"),
    meets(start_time="24:00", end_time="24:30"),
    meets(start_time="09:00"),
    meets(start_time="09:00", end_time="09:00"),
    meets(start_time="10:00", end_time="09:15"),
]


@pytest.mark.parametrize("fields", CLASS_LIMIT_CASES)
def test_create_and_update_share_limits(client, fields):
    """Create and update reject exactly the same invalid class fields."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Limits")["class_uuid"]
    create = client.post("/api/v1/classes", json={"name": "A", **fields})
    update = client.patch(f"/api/v1/classes/{class_uuid}", json=fields)
    assert create.status_code == 400
    assert update.status_code == 400


def test_limits_accept_boundaries(client):
    """Period 20 and a 100-character room are accepted by create and update."""
    login(client, JORDAN)
    fields = {"name": "x" * 200, "room": "r" * 100, **meets(period=20)}
    created = client.post("/api/v1/classes", json=fields)
    assert created.status_code == 201
    class_uuid = created.get_json()["class_uuid"]
    assert client.patch(f"/api/v1/classes/{class_uuid}", json=fields).status_code == 200


def test_unknown_api_path_is_json_404(client):
    """Unknown API paths return the JSON error shape."""
    response = client.get("/api/v1/nothing-here")
    assert response.status_code == 404
    assert response.get_json() == {
        "message": response.get_json()["message"],
        "status_code": 404,
    }


def test_malformed_uuid_is_json_404(client):
    """A malformed class UUID returns a JSON 404."""
    login(client, JORDAN)
    response = client.get("/api/v1/classes/not-a-uuid")
    assert response.status_code == 404
    assert response.get_json()["status_code"] == 404


def test_not_logged_in_is_401(client):
    """Class routes require login."""
    response = client.get("/api/v1/classes")
    assert response.status_code == 401
    assert response.get_json() == {"message": "Login required.", "status_code": 401}


def test_class_meets_in_different_periods_on_different_days(client):
    """Each weekday has its own period and times."""
    login(client, JORDAN)
    meetings = [
        {"weekday": "thu", "period": 5, "start_time": "12:15", "end_time": "13:05"},
        {"weekday": "mon", "period": 3, "start_time": "09:50", "end_time": "10:40"},
        {"weekday": "wed"},
    ]
    response = client.post(
        "/api/v1/classes", json={"name": "Biology", "meetings": meetings}
    )
    assert response.status_code == 201
    body = response.get_json()
    # Meetings come back in weekday order, with missing parts as null.
    assert [m["weekday"] for m in body["meetings"]] == ["mon", "wed", "thu"]
    assert body["meetings"][1] == {
        "weekday": "wed",
        "period": None,
        "start_time": None,
        "end_time": None,
    }
    class_uuid = body["class_uuid"]

    detail = client.get(f"/api/v1/classes/{class_uuid}").get_json()["class"]
    assert detail["meetings"] == body["meetings"]
    listed = next(
        c
        for c in client.get("/api/v1/classes").get_json()
        if c["class_uuid"] == class_uuid
    )
    assert listed["meetings"] == body["meetings"]

    # Changing only the name keeps the meetings; an empty list clears them.
    url = f"/api/v1/classes/{class_uuid}"
    renamed = client.patch(url, json={"name": "Biology I"}).get_json()
    assert renamed["meetings"] == body["meetings"]
    assert client.patch(url, json={"meetings": []}).get_json()["meetings"] == []
    assert client.get(url).get_json()["class"]["meetings"] == []


def test_new_class_has_no_meetings(client):
    """Meetings are optional."""
    login(client, JORDAN)
    assert create_class(client, "Plain")["meetings"] == []


def test_seed_section_moves_on_fridays(client):
    """The seed's second Mathematics 7 meets later, in another period, on Fridays."""
    login(client, JORDAN)
    detail = client.get("/api/v1/classes/f1c31b5c-9949-4cde-96ef-0a5e46588811")
    meetings = detail.get_json()["class"]["meetings"]
    assert {m["weekday"]: (m["period"], m["start_time"]) for m in meetings} == {
        "mon": (3, "10:30"),
        "wed": (3, "10:30"),
        "fri": (5, "13:00"),
    }
