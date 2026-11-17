"""Seating updates must preserve valid charts when requests fail."""

import pytest

pytestmark = pytest.mark.integration


@pytest.fixture
def chart(login, class_url):
    """Verify chart."""
    teacher = login(1)
    collection = class_url() + "/seating-charts"
    response = teacher.post(
        collection,
        json={
            "name": "Original",
            "row_count": 2,
            "column_count": 2,
            "assignments": [{"student_id": 1, "row": 2, "column": 2}],
        },
    )
    assert response.status_code == 201
    return teacher, f"{collection}/{response.get_json()['seating_chart_id']}"


@pytest.mark.parametrize(
    "assignments",
    [
        None,
        {},
        [None],
        [
            {"student_id": 1, "row": 1, "column": 1},
            {"student_id": 1, "row": 2, "column": 2},
        ],
        [
            {"student_id": 1, "row": 1, "column": 1},
            {"student_id": 2, "row": 1, "column": 1},
        ],
        [{"student_id": 3, "row": 1, "column": 1}],
        [{"student_id": 1, "row": 3, "column": 1}],
        [{"student_id": True, "row": 1, "column": 1}],
        [{"student_id": 1, "row": 0, "column": 1}],
        [{"student_id": 1, "row": 1, "column": 1, "extra": 1}],
    ],
)
def test_invalid_replacement_preserves_chart_and_assignments(
    chart, class_url, assignments
):
    """Verify invalid replacement preserves chart and assignments."""
    teacher, url = chart
    before = teacher.get(class_url()).get_json()["seating_charts"]
    response = teacher.patch(
        url, json={"name": "Should not save", "assignments": assignments}
    )
    assert response.status_code == 400
    assert teacher.get(class_url()).get_json()["seating_charts"] == before


def test_shrinking_occupied_chart_is_rejected_atomically(chart, class_url):
    """Verify shrinking occupied chart is rejected atomically."""
    teacher, url = chart
    before = teacher.get(class_url()).get_json()["seating_charts"]
    assert teacher.patch(url, json={"row_count": 1}).status_code == 400
    assert teacher.get(class_url()).get_json()["seating_charts"] == before


def test_resize_with_replacement_and_clear(chart, class_url):
    """Verify resize with replacement and clear."""
    teacher, url = chart
    assert (
        teacher.patch(
            url,
            json={
                "row_count": 1,
                "assignments": [{"student_id": 1, "row": 1, "column": 1}],
            },
        ).status_code
        == 200
    )
    saved = teacher.get(class_url()).get_json()["seating_charts"][0]
    assert saved["row_count"] == 1
    assert saved["assignments"][0]["row"] == 1
    assert teacher.patch(url, json={"assignments": []}).status_code == 200
    assert teacher.get(class_url()).get_json()["seating_charts"][0]["assignments"] == []


def test_seats_can_be_swapped_atomically(chart, class_url):
    """Verify seats can be swapped atomically."""
    teacher, url = chart
    initial = [
        {"student_id": 1, "row": 1, "column": 1},
        {"student_id": 2, "row": 2, "column": 2},
    ]
    assert teacher.patch(url, json={"assignments": initial}).status_code == 200
    swapped = [
        {"student_id": 1, "row": 2, "column": 2},
        {"student_id": 2, "row": 1, "column": 1},
    ]
    assert teacher.patch(url, json={"assignments": swapped}).status_code == 200
    saved = teacher.get(class_url()).get_json()["seating_charts"][0]["assignments"]
    assert {(s["student_id"], s["row"], s["column"]) for s in saved} == {
        (1, 2, 2),
        (2, 1, 1),
    }


def test_chart_id_cannot_be_used_through_different_class(chart, class_url):
    """Verify chart id cannot be used through different class."""
    teacher, url = chart
    other_url = url.replace(class_url(), class_url(2))
    assert teacher.patch(other_url, json={"name": "Wrong class"}).status_code == 404
    assert teacher.delete(other_url).status_code == 404
    assert (
        teacher.get(class_url()).get_json()["seating_charts"][0]["name"] == "Original"
    )


def test_chart_deletion_cascades_seats(chart, sql):
    """Verify chart deletion cascades seats."""
    teacher, url = chart
    assert teacher.delete(url).status_code == 200
    assert sql("SELECT * FROM seating_assignments") == []
    assert sql("SELECT * FROM seating_charts") == []
    assert len(sql("SELECT * FROM students")) == 3


def test_database_failure_rolls_back_seat_deletion_and_chart_metadata(
    chart, class_url, sql
):
    """A failure after deleting old seats must restore the entire chart."""
    teacher, url = chart
    before = teacher.get(class_url()).get_json()["seating_charts"]
    sql("""CREATE TRIGGER reject_new_seat BEFORE INSERT ON seating_assignments
        BEGIN SELECT RAISE(ABORT, 'injected failure'); END""")
    response = teacher.patch(
        url,
        json={
            "name": "Must roll back",
            "assignments": [{"student_id": 2, "row": 1, "column": 1}],
        },
    )
    assert response.status_code == 409
    assert teacher.get(class_url()).get_json()["seating_charts"] == before
