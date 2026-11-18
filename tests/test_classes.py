"""Tests for creating, reading, updating, and deleting classes."""

import pytest
from conftest import JORDAN, create_class, login


def test_create_class(client):
    """A teacher can create a class."""
    login(client, JORDAN)
    body = create_class(client, "Geometry", 3, "Room 9")
    assert body["name"] == "Geometry"
    assert body["period"] == 3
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
    """The owner can rename a class and change its period and room."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Geometry")["class_uuid"]
    response = client.patch(
        f"/api/v1/classes/{class_uuid}",
        json={"name": "Geometry II", "period": 4, "room": "Room 10"},
    )
    assert response.status_code == 200
    detail = client.get(f"/api/v1/classes/{class_uuid}").get_json()["class"]
    assert detail["name"] == "Geometry II"
    assert detail["period"] == 4
    assert detail["room"] == "Room 10"


def test_delete_class(client):
    """The owner can delete a class; it is then gone."""
    login(client, JORDAN)
    class_uuid = create_class(client, "Geometry")["class_uuid"]
    assert client.delete(f"/api/v1/classes/{class_uuid}").status_code == 204
    assert client.get(f"/api/v1/classes/{class_uuid}").status_code == 404


def test_create_class_rejects_bad_fields(client):
    """Missing name, bad period, and unknown fields are rejected."""
    login(client, JORDAN)
    assert client.post("/api/v1/classes", json={"period": 1}).status_code == 400
    assert (
        client.post("/api/v1/classes", json={"name": "A", "period": 0}).status_code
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


CLASS_LIMIT_CASES = [
    {"name": ""},
    {"name": "x" * 201},
    {"name": 5},
    {"period": 0},
    {"period": 21},
    {"period": True},
    {"period": "3"},
    {"room": "x" * 101},
    {"room": 7},
    {"color": "red"},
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
    fields = {"name": "x" * 200, "period": 20, "room": "r" * 100}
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
