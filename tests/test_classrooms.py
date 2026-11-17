"""Classroom permissions, resource persistence, and scoped deletions."""

import pytest

pytestmark = pytest.mark.integration


@pytest.mark.parametrize(
    ("method", "suffix", "payload"),
    [
        ("get", "", None),
        ("patch", "", {"name": "Changed"}),
        ("delete", "", None),
        ("post", "/notes", {"title": "x", "content": "x"}),
        ("post", "/students", {"fullname": "New Student"}),
        (
            "post",
            "/seating-charts",
            {"name": "Chart", "row_count": 2, "column_count": 2},
        ),
    ],
)
def test_anonymous_classroom_access_is_denied(
    client, class_url, method, suffix, payload
):
    """Verify anonymous classroom access is denied."""
    assert (
        getattr(client, method)(class_url() + suffix, json=payload).status_code == 401
    )


@pytest.mark.parametrize(
    ("user_id", "expected"), [(1, [1, 2]), (2, [3]), (3, []), (5, [1, 2, 3]), (6, [])]
)
def test_class_list_is_scoped_to_owner_or_school(login, user_id, expected):
    """Verify class list is scoped to owner or school."""
    response = login(user_id).get("/api/v1/classes")
    assert response.status_code == 200
    assert sorted(row["class_id"] for row in response.get_json()["classes"]) == expected


@pytest.mark.parametrize(
    ("user_id", "status", "can_edit"),
    [(1, 200, True), (2, 404, None), (3, 404, None), (5, 200, False), (6, 404, None)],
)
@pytest.mark.parametrize("numeric", [False, True])
def test_detail_permissions_match_for_numeric_and_uuid_urls(  # noqa: PLR0913
    login, class_url, user_id, status, can_edit, numeric
):
    """Verify detail permissions match for numeric and uuid urls."""
    url = "/api/v1/classes/1" if numeric else class_url()
    response = login(user_id).get(url)
    assert response.status_code == status
    if status == 200:
        assert response.get_json()["permissions"]["can_edit"] is can_edit


@pytest.mark.parametrize(
    ("user_id", "status"), [(2, 404), (3, 403), (5, 403), (6, 403)]
)
@pytest.mark.parametrize(
    ("method", "suffix", "payload"),
    [
        ("patch", "", {"name": "Stolen"}),
        ("delete", "", None),
        ("post", "/notes", {"title": "Intruder", "content": "x"}),
        (
            "post",
            "/lesson-plans",
            {"title": "Intruder", "content": "x", "lesson_date": "2026-11-17"},
        ),
        ("post", "/students", {"fullname": "Intruder"}),
        (
            "post",
            "/seating-charts",
            {"name": "Intruder", "row_count": 1, "column_count": 1},
        ),
    ],
)
def test_nonowners_cannot_mutate_classroom(  # noqa: PLR0913
    login, class_url, sql, user_id, status, method, suffix, payload
):
    """Verify nonowners cannot mutate classroom."""
    before = sql("SELECT * FROM classes WHERE class_id = 1")
    response = getattr(login(user_id), method)(class_url() + suffix, json=payload)
    assert response.status_code == status
    assert sql("SELECT * FROM classes WHERE class_id = 1") == before
    assert sql("SELECT * FROM classroom_notes") == []
    assert sql("SELECT * FROM lesson_plans") == []
    assert sql("SELECT * FROM seating_charts") == []
    assert len(sql("SELECT * FROM students")) == 3


def test_class_create_sets_owner_and_teacher_membership(login, sql):
    """Verify class create sets owner and teacher membership."""
    teacher = login(1)
    response = teacher.post(
        "/api/v1/classes", json={"name": " New Class ", "period": 20}
    )
    assert response.status_code == 201
    created = response.get_json()
    assert created["name"] == "New Class"
    row = sql("SELECT * FROM classes WHERE class_id = ?", (created["class_id"],))[0]
    assert row["teacher_id"] == 1
    assert row["school_id"] == 1
    membership = sql(
        "SELECT * FROM class_members WHERE class_id = ?", (row["class_id"],)
    )
    assert len(membership) == 1
    assert membership[0]["access_role"] == "teacher"
    assert teacher.get(f"/api/v1/classes/{row['class_uuid']}").status_code == 200


@pytest.mark.parametrize("user_id", [3, 5])
def test_nonteachers_cannot_create_classes(login, user_id):
    """Verify nonteachers cannot create classes."""
    assert (
        login(user_id)
        .post("/api/v1/classes", json={"name": "Unauthorized"})
        .status_code
        == 403
    )


@pytest.mark.parametrize(
    ("resource", "key", "id_key"),
    [("notes", "note", "note_id"), ("lesson-plans", "lesson_plan", "lesson_plan_id")],
)
def test_material_crud_persists_and_rejects_cross_class_ids(
    login, class_url, resource, key, id_key
):
    """Verify material crud persists and rejects cross class ids."""
    teacher = login(1)
    collection = class_url() + "/" + resource
    payload = {"title": " Original ", "content": " Lesson text "}
    if resource == "lesson-plans":
        payload["lesson_date"] = "2026-11-17"
    response = teacher.post(collection, json=payload)
    assert response.status_code == 201
    material = response.get_json()[key]
    item_url = f"{collection}/{material[id_key]}"
    assert material["title"] == "Original"
    assert material["content"] == "Lesson text"
    assert (
        teacher.patch(
            f"{class_url(2)}/{resource}/{material[id_key]}",
            json={"title": "Wrong class"},
        ).status_code
        == 404
    )
    assert teacher.patch(item_url, json={"title": "Updated"}).status_code == 200
    detail_key = "notes" if resource == "notes" else "lesson_plans"
    assert teacher.get(class_url()).get_json()[detail_key][0]["title"] == "Updated"
    assert teacher.patch(item_url, json={"title": " "}).status_code == 400
    assert teacher.get(class_url()).get_json()[detail_key][0]["title"] == "Updated"
    assert teacher.delete(item_url).status_code == 200
    assert teacher.get(class_url()).get_json()[detail_key] == []
    assert teacher.delete(item_url).status_code == 404


@pytest.mark.parametrize(
    "payload",
    [{}, {"name": " "}, {"period": True}, {"teacher_id": 2}, {"name": "x" * 201}],
)
def test_rejected_class_update_preserves_all_fields(login, class_url, sql, payload):
    """Verify rejected class update preserves all fields."""
    before = sql("SELECT * FROM classes WHERE class_id = 1")
    assert login(1).patch(class_url(), json=payload).status_code == 400
    assert sql("SELECT * FROM classes WHERE class_id = 1") == before


@pytest.mark.parametrize(
    ("payload", "status"),
    [
        ({"student_id": 1}, 409),
        ({"student_id": 3}, 404),
        ({"student_id": True}, 400),
        ({"student_id": 9999}, 404),
        ({"student_id": 1, "fullname": "x"}, 400),
    ],
)
def test_invalid_student_enrollment_is_atomic(login, class_url, sql, payload, status):
    """Verify invalid student enrollment is atomic."""
    before = sql("SELECT * FROM class_enrollments")
    assert login(1).post(class_url() + "/students", json=payload).status_code == status
    assert sql("SELECT * FROM class_enrollments") == before


def test_student_removal_preserves_other_class_enrollment_and_seats(
    login, class_url, sql
):
    """Verify student removal preserves other class enrollment and seats."""
    teacher = login(1)
    for class_id in (1, 2):
        response = teacher.post(
            class_url(class_id) + "/seating-charts",
            json={
                "name": "Chart",
                "row_count": 1,
                "column_count": 1,
                "assignments": [{"student_id": 1, "row": 1, "column": 1}],
            },
        )
        assert response.status_code == 201
    assert teacher.delete(class_url() + "/students/1").status_code == 200
    assert (
        sql("SELECT * FROM class_enrollments WHERE class_id = 1 AND student_id = 1")
        == []
    )
    assert (
        len(
            sql("SELECT * FROM class_enrollments WHERE class_id = 2 AND student_id = 1")
        )
        == 1
    )
    assert len(sql("SELECT * FROM students WHERE student_id = 1")) == 1
    assert teacher.get(class_url()).get_json()["seating_charts"][0]["assignments"] == []
    assert (
        len(teacher.get(class_url(2)).get_json()["seating_charts"][0]["assignments"])
        == 1
    )


def test_class_delete_cascades_resources_but_preserves_students(
    login, class_url, make_code, sql
):
    """Verify class delete cascades resources but preserves students."""
    teacher = login(1)
    assert (
        teacher.post(
            class_url() + "/notes", json={"title": "Note", "content": "Text"}
        ).status_code
        == 201
    )
    assert (
        teacher.post(
            class_url() + "/lesson-plans",
            json={"title": "Lesson", "content": "Text", "lesson_date": "2026-11-17"},
        ).status_code
        == 201
    )
    assert (
        teacher.post(
            class_url() + "/seating-charts",
            json={
                "name": "Chart",
                "row_count": 1,
                "column_count": 1,
                "assignments": [{"student_id": 1, "row": 1, "column": 1}],
            },
        ).status_code
        == 201
    )
    code = make_code([1, 2])
    assert (
        login(3)
        .post("/api/v1/access-codes/redeem", json={"code": code["code"]})
        .status_code
        == 200
    )
    assert teacher.delete(class_url()).status_code == 200
    for table in (
        "classroom_notes",
        "lesson_plans",
        "seating_charts",
        "class_members",
        "class_enrollments",
        "access_code_classes",
    ):
        assert sql(f"SELECT * FROM {table} WHERE class_id = 1") == []
    assert sql("SELECT * FROM seating_assignments") == []
    assert len(sql("SELECT * FROM students")) == 3
    assert teacher.get(class_url(2)).status_code == 200


@pytest.mark.parametrize("payload", [None, [], "not an object", 12, True])
def test_malformed_json_shapes_are_client_errors(login, class_url, payload):
    """Verify malformed json shapes are client errors."""
    teacher = login(1)
    assert teacher.patch(class_url(), json=payload).status_code == 400
    assert teacher.post(class_url() + "/notes", json=payload).status_code == 400


def test_invalid_json_bytes_are_rejected(login, class_url):
    """Verify invalid json bytes are rejected."""
    response = login(1).post(
        class_url() + "/notes", data="{broken", content_type="application/json"
    )
    assert response.status_code == 400
