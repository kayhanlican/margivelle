"""Tests for lesson plans, notes, students, and seating charts."""

import pytest
from conftest import JORDAN, add_student, create_class, login


@pytest.fixture(name="class_uuid")
def class_uuid_fixture(client):
    """Log in as Jordan and create an empty class."""
    login(client, JORDAN)
    return create_class(client, "Content Class")["class_uuid"]


def detail(client, class_uuid):
    """Return the class detail JSON."""
    return client.get(f"/api/v1/classes/{class_uuid}").get_json()


# Lesson plans ------------------------------------------------------------


def test_lesson_plan_crud(client, class_uuid):
    """Create, update, and delete a lesson plan."""
    url = f"/api/v1/classes/{class_uuid}/lesson-plans"
    response = client.post(
        url,
        json={"title": "Fractions", "content": "Do p. 1", "lesson_date": "2030-01-02"},
    )
    assert response.status_code == 201
    plan = response.get_json()
    assert plan["title"] == "Fractions"
    assert plan["lesson_date"] == "2030-01-02"

    plan_url = f"{url}/{plan['lesson_plan_id']}"
    response = client.patch(plan_url, json={"title": "Decimals"})
    assert response.status_code == 200
    assert response.get_json()["title"] == "Decimals"
    assert response.get_json()["content"] == "Do p. 1"

    assert client.delete(plan_url).status_code == 204
    assert detail(client, class_uuid)["lesson_plans"] == []


def test_lesson_plan_validation(client, class_uuid):
    """Lesson plans need all fields, a valid date, and no unknown fields."""
    url = f"/api/v1/classes/{class_uuid}/lesson-plans"
    good = {"title": "T", "content": "C", "lesson_date": "2030-01-02"}
    assert client.post(url, json={"title": "T"}).status_code == 400
    assert (
        client.post(url, json={**good, "lesson_date": "01/02/2030"}).status_code == 400
    )
    assert (
        client.post(url, json={**good, "lesson_date": "2030-02-30"}).status_code == 400
    )
    assert client.post(url, json={**good, "title": "   "}).status_code == 400
    assert client.post(url, json={**good, "title": "x" * 201}).status_code == 400
    assert client.post(url, json={**good, "extra": 1}).status_code == 400


def test_missing_lesson_plan_is_404(client, class_uuid):
    """Updating a lesson plan that does not exist returns 404."""
    url = f"/api/v1/classes/{class_uuid}/lesson-plans/999999"
    assert client.patch(url, json={"title": "X"}).status_code == 404


# Notes -------------------------------------------------------------------


def test_note_crud(client, class_uuid):
    """Create, update, and delete a classroom note."""
    url = f"/api/v1/classes/{class_uuid}/notes"
    response = client.post(url, json={"title": "Fire drill", "content": "Exit left"})
    assert response.status_code == 201
    note = response.get_json()

    note_url = f"{url}/{note['note_id']}"
    response = client.patch(note_url, json={"content": "Exit right"})
    assert response.status_code == 200
    assert response.get_json()["content"] == "Exit right"

    assert client.delete(note_url).status_code == 204
    assert detail(client, class_uuid)["notes"] == []


def test_note_validation(client, class_uuid):
    """Notes need a title and content and reject lesson_date."""
    url = f"/api/v1/classes/{class_uuid}/notes"
    assert client.post(url, json={"title": "T"}).status_code == 400
    assert (
        client.post(
            url, json={"title": "T", "content": "C", "lesson_date": "2030-01-01"}
        ).status_code
        == 400
    )


# Students ----------------------------------------------------------------


def test_add_rename_remove_student(client, class_uuid):
    """Add a new student, rename them, and remove them."""
    student_id = add_student(client, class_uuid, "Ada Lovelace")
    url = f"/api/v1/classes/{class_uuid}/students/{student_id}"

    response = client.patch(url, json={"fullname": "Ada King"})
    assert response.status_code == 200
    assert response.get_json()["fullname"] == "Ada King"
    assert detail(client, class_uuid)["students"] == [
        {
            "student_id": student_id,
            "fullname": "Ada King",
            "support_needs": [],
            "support_note": None,
            "note": None,
        }
    ]

    assert client.delete(url).status_code == 204
    assert detail(client, class_uuid)["students"] == []


def test_student_support_needs_and_notes(client, class_uuid):
    """A teacher records what support a student needs and other notes."""
    url = f"/api/v1/classes/{class_uuid}/students"
    response = client.post(
        url,
        json={
            "fullname": "Ben Ortiz",
            "support_needs": ["medical", "plan"],
            "support_note": "Peanut allergy: EpiPen in the top drawer. Extra time.",
            "note": "Loves to hand out papers.",
        },
    )
    assert response.status_code == 201
    student = response.get_json()
    # Needs come back in a fixed order, whatever order they were sent in.
    assert student["support_needs"] == ["plan", "medical"]
    assert student["support_note"].startswith("Peanut allergy")

    student_url = f"{url}/{student['student_id']}"
    response = client.patch(
        student_url, json={"support_needs": ["behavior"], "note": "  "}
    )
    assert response.status_code == 200
    student = response.get_json()
    assert student["support_needs"] == ["behavior"]
    assert student["note"] is None
    assert student["support_note"].startswith("Peanut allergy")
    assert detail(client, class_uuid)["students"] == [student]

    response = client.patch(student_url, json={"support_needs": []})
    assert response.get_json()["support_needs"] == []


@pytest.mark.parametrize(
    "fields",
    [
        {"support_needs": ["wheelchair"]},
        {"support_needs": "medical"},
        {"support_needs": [1]},
        {"support_note": "x" * 10001},
        {"note": 5},
    ],
)
def test_bad_student_support_fields(client, class_uuid, fields):
    """Unknown needs and bad notes are rejected."""
    url = f"/api/v1/classes/{class_uuid}/students"
    assert client.post(url, json={"fullname": "Kim", **fields}).status_code == 400


def test_removing_student_removes_their_seat(client, class_uuid):
    """Removing a student also removes their seat in the class's charts."""
    student_id = add_student(client, class_uuid, "Ada")
    client.post(
        f"/api/v1/classes/{class_uuid}/seating-charts",
        json={
            "name": "Chart",
            "row_count": 2,
            "column_count": 2,
            "assignments": [{"student_id": student_id, "row": 1, "column": 1}],
        },
    )
    client.delete(f"/api/v1/classes/{class_uuid}/students/{student_id}")
    assert detail(client, class_uuid)["seating_charts"][0]["assignments"] == []


def test_student_validation(client, class_uuid):
    """A student needs a non-empty fullname."""
    url = f"/api/v1/classes/{class_uuid}/students"
    assert client.post(url, json={"fullname": "  "}).status_code == 400
    assert client.post(url, json={"nickname": "A"}).status_code == 400


# Seating charts ----------------------------------------------------------


def make_chart(client, class_uuid, **fields):
    """POST a seating chart and return the response."""
    body = {"name": "Chart", "row_count": 2, "column_count": 3, **fields}
    return client.post(f"/api/v1/classes/{class_uuid}/seating-charts", json=body)


def test_seating_chart_crud(client, class_uuid):
    """Create, update seats, and delete a seating chart."""
    ada = add_student(client, class_uuid, "Ada")
    bob = add_student(client, class_uuid, "Bob")
    response = make_chart(
        client, class_uuid, assignments=[{"student_id": ada, "row": 1, "column": 1}]
    )
    assert response.status_code == 201
    chart_id = response.get_json()["seating_chart_id"]
    url = f"/api/v1/classes/{class_uuid}/seating-charts/{chart_id}"

    response = client.patch(
        url,
        json={
            "name": "Moved",
            "assignments": [
                {"student_id": ada, "row": 2, "column": 3},
                {"student_id": bob, "row": 1, "column": 1},
            ],
        },
    )
    assert response.status_code == 200
    chart = detail(client, class_uuid)["seating_charts"][0]
    assert chart["name"] == "Moved"
    seats = {(a["student_id"], a["row"], a["column"]) for a in chart["assignments"]}
    assert seats == {(ada, 2, 3), (bob, 1, 1)}

    assert client.delete(url).status_code == 204
    assert detail(client, class_uuid)["seating_charts"] == []


def test_seating_validation(client, class_uuid):
    """Seat conflicts, bounds, foreign students, and size limits are rejected."""
    ada = add_student(client, class_uuid, "Ada")
    bob = add_student(client, class_uuid, "Bob")
    other_uuid = create_class(client, "Other")["class_uuid"]
    stranger = add_student(client, other_uuid, "Stranger")

    def seat(student_id, row, column):
        return {"student_id": student_id, "row": row, "column": column}

    same_seat = [seat(ada, 1, 1), seat(bob, 1, 1)]
    two_seats = [seat(ada, 1, 1), seat(ada, 1, 2)]
    outside = [seat(ada, 3, 1)]
    foreign = [seat(stranger, 1, 1)]
    for assignments in (same_seat, two_seats, outside, foreign):
        response = make_chart(client, class_uuid, assignments=assignments)
        assert response.status_code == 400

    too_big = make_chart(client, class_uuid, row_count=40, column_count=40)
    assert too_big.status_code == 400
    assert make_chart(client, class_uuid, row_count=0).status_code == 400
    assert make_chart(client, class_uuid, row_count=101).status_code == 400


def test_shrinking_chart_over_occupied_seat_rejected(client, class_uuid):
    """Shrinking the grid may not drop occupied seats."""
    ada = add_student(client, class_uuid, "Ada")
    response = make_chart(
        client, class_uuid, assignments=[{"student_id": ada, "row": 2, "column": 3}]
    )
    chart_id = response.get_json()["seating_chart_id"]
    url = f"/api/v1/classes/{class_uuid}/seating-charts/{chart_id}"
    assert client.patch(url, json={"row_count": 1}).status_code == 400
    assert client.patch(url, json={"column_count": 4}).status_code == 200


def test_rename_affects_only_this_class(client, class_uuid):
    """Students belong to one class; renaming one changes nothing elsewhere."""
    student_id = add_student(client, class_uuid, "Same Name")
    other_uuid = create_class(client, "Other")["class_uuid"]
    other_id = add_student(client, other_uuid, "Same Name")
    client.patch(
        f"/api/v1/classes/{class_uuid}/students/{student_id}",
        json={"fullname": "Renamed"},
    )
    [other] = detail(client, other_uuid)["students"]
    assert (other["student_id"], other["fullname"]) == (other_id, "Same Name")


def test_student_from_other_class_is_404(client, class_uuid):
    """A student id in the URL must belong to the class in the URL."""
    other_uuid = create_class(client, "Other")["class_uuid"]
    other_id = add_student(client, other_uuid, "Elsewhere")
    url = f"/api/v1/classes/{class_uuid}/students/{other_id}"
    assert client.patch(url, json={"fullname": "X"}).status_code == 404
    assert client.delete(url).status_code == 404
