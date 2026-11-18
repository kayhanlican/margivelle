"""Simple Given/When/Then backend tests; no Cypress, browser, or server needed."""

import pytest

pytestmark = pytest.mark.integration


def test_simple_teacher_login(client):
    """Valid credentials create a session for the correct teacher."""
    # Given: an existing teacher with a known test password.
    credentials = {"email": "teacher1@example.com", "password": "password123"}

    # When: the teacher signs in through the backend API.
    response = client.post("/api/v1/accounts/sessions", json=credentials)

    # Then: login succeeds and the session identifies that teacher.
    assert response.status_code == 200
    session = client.get("/api/v1/accounts/sessions/me")
    assert session.status_code == 200
    assert session.get_json()["fullname"] == "Teacher One"
    assert session.get_json()["role"] == "teacher"


def test_simple_incorrect_password(client):
    """An incorrect password does not create an authenticated session."""
    # Given: a valid teacher email and an incorrect password.
    credentials = {"email": "teacher1@example.com", "password": "incorrect"}

    # When: the client attempts to sign in.
    response = client.post("/api/v1/accounts/sessions", json=credentials)

    # Then: the API rejects login and does not authenticate the client.
    assert response.status_code == 403
    assert response.get_json()["message"] == "Wrong email or password"
    assert client.get_cookie("session_id") is None
    assert client.get("/api/v1/accounts/sessions/me").status_code == 403


def test_simple_create_class(login):
    """A teacher can create a class and retrieve the saved classroom."""
    # Given: Teacher One is signed in.
    teacher = login(1)

    # When: the teacher creates a valid class.
    response = teacher.post(
        "/api/v1/classes",
        json={"name": "Simple Backend Class", "period": 4, "room": "104"},
    )

    # Then: a separate API request retrieves the saved values and edit permission.
    assert response.status_code == 201
    class_uuid = response.get_json()["class_uuid"]
    saved = teacher.get(f"/api/v1/classes/{class_uuid}")
    assert saved.status_code == 200
    assert saved.get_json()["class"]["name"] == "Simple Backend Class"
    assert saved.get_json()["class"]["period"] == 4
    assert saved.get_json()["class"]["room"] == "104"
    assert saved.get_json()["permissions"]["can_edit"] is True


def test_simple_save_classroom_note(login, class_url):
    """A saved classroom note is returned by a later classroom request."""
    # Given: the teacher owns the Math classroom.
    teacher = login(1)
    note = {"title": "Simple backend note", "content": "Use the blue folder."}

    # When: the teacher saves a note through the backend API.
    response = teacher.post(class_url() + "/notes", json=note)

    # Then: a separate read returns exactly that saved note.
    assert response.status_code == 201
    classroom = teacher.get(class_url())
    assert classroom.status_code == 200
    notes = classroom.get_json()["notes"]
    assert len(notes) == 1
    assert notes[0]["title"] == note["title"]
    assert notes[0]["content"] == note["content"]
    assert notes[0]["note_id"] == response.get_json()["note"]["note_id"]


def test_simple_substitute_cannot_edit_class(login, class_url):
    """A substitute's attempted edit is denied and does not change the class."""
    # Given: a substitute is signed in and Math belongs to Teacher One.
    substitute = login(3)

    # When: the substitute directly requests a classroom name change.
    response = substitute.patch(class_url(), json={"name": "Unauthorized edit"})

    # Then: the API denies the edit and the teacher still reads the original name.
    assert response.status_code == 403
    teacher = login(1)
    saved = teacher.get(class_url())
    assert saved.status_code == 200
    assert saved.get_json()["class"]["name"] == "Math"


def test_simple_logout(login, sql):
    """Logging out removes both the session cookie and its database record."""
    # Given: the teacher has an active session.
    teacher = login(1)
    session_id = teacher.get_cookie("session_id").value

    # When: the teacher logs out through the API.
    response = teacher.delete("/api/v1/accounts/sessions")

    # Then: the session is removed and authenticated requests are denied.
    assert response.status_code == 204
    assert teacher.get_cookie("session_id") is None
    assert sql("SELECT * FROM sessions WHERE session_id = ?", (session_id,)) == []
    assert teacher.get("/api/v1/accounts/sessions/me").status_code == 403
