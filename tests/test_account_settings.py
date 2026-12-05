"""Tests for profile, security, settings, profile photos, and migration."""

import datetime
import io
import os
import pathlib
import sqlite3
import subprocess
import sys

import pytest
from conftest import (
    ALEX,
    JORDAN,
    MORGAN,
    TAYLOR,
    insert_access_code,
    login,
    query_one,
    run_sql,
    verify_email,
)

import margivelle
from margivelle.api.common import db_time

PASSWORD = "password123"
REPO = pathlib.Path(__file__).resolve().parent.parent
# Real 1x1 images (tests/fixtures/photo.*).
PNG = (REPO / "tests/fixtures/photo.png").read_bytes()
JPEG = (REPO / "tests/fixtures/photo.jpg").read_bytes()
WEBP = (REPO / "tests/fixtures/photo.webp").read_bytes()


def me(client):
    """Return the logged-in user."""
    return client.get("/api/v1/accounts/sessions/me").get_json()


# Profile ---------------------------------------------------------------


def test_update_name(client):
    """Users edit their own name."""
    login(client, TAYLOR)
    response = client.patch("/api/v1/accounts/me", json={"fullname": "Taylor B."})
    assert response.status_code == 200
    assert me(client)["fullname"] == "Taylor B."


def test_profile_cannot_change_role_or_school(client):
    """Role and school are not editable profile fields."""
    login(client, JORDAN)
    assert (
        client.patch("/api/v1/accounts/me", json={"role": "admin"}).status_code == 400
    )
    assert (
        client.patch("/api/v1/accounts/me/settings", json={"school_id": 2}).status_code
        == 400
    )


def test_me_requires_login(client):
    """Account routes need a session."""
    assert (
        client.patch("/api/v1/accounts/me", json={"fullname": "X"}).status_code == 401
    )


# Email -------------------------------------------------------------------


def change_email(client, email, password=PASSWORD):
    """POST an email change."""
    return client.post(
        "/api/v1/accounts/me/email",
        json={"email": email, "current_password": password},
    )


def test_change_email_requires_current_password(client):
    """A wrong current password is refused."""
    login(client, TAYLOR)
    assert change_email(client, "t@example.com", "wrong-password").status_code == 403
    assert me(client)["email"] == TAYLOR


def test_change_email_notifies_both_addresses(client):
    """Both the old and the new address get a security notice."""
    login(client, TAYLOR)
    margivelle.mail.SENT_EMAILS.clear()
    assert change_email(client, "taylor.new@example.com").status_code == 200
    assert me(client)["email"] == "taylor.new@example.com"
    recipients = {e["to"] for e in margivelle.mail.SENT_EMAILS}
    assert recipients == {TAYLOR, "taylor.new@example.com"}


def test_change_email_duplicate(client):
    """Another account's email cannot be taken."""
    login(client, TAYLOR)
    assert change_email(client, ALEX.upper()).status_code == 409


def test_email_change_cannot_claim_code_sent_earlier(client):
    """Changing your email to a code's recipient doesn't let you redeem it.

    The code was emailed to Alex; Taylor switches to Alex's old address
    after Alex moves away from it.
    """
    login(client, JORDAN)
    class_uuid = client.post("/api/v1/classes", json={"name": "Bound"}).get_json()[
        "class_uuid"
    ]
    code_id = insert_access_code([class_uuid], recipient_email="free@example.com")
    code = query_one(
        "SELECT code FROM access_codes WHERE access_code_id = ?", (code_id,)
    )[0]

    login(client, TAYLOR)
    assert change_email(client, "free@example.com").status_code == 200
    verify_email(client, "free@example.com")
    response = client.post("/api/v1/access-codes/redeem", json={"code": code})
    assert response.status_code == 403
    assert "changed your email" in response.get_json()["message"]


def test_code_shared_after_email_change_works(client):
    """A code emailed after the change is redeemable as usual."""
    login(client, TAYLOR)
    change_email(client, "taylor.new@example.com")
    verify_email(client, "taylor.new@example.com")
    # The change happened an hour before the teacher shares the code.
    run_sql(
        "UPDATE users SET email_changed_at = ? WHERE email = ?",
        (db_time(-datetime.timedelta(hours=1)), "taylor.new@example.com"),
    )
    login(client, JORDAN)
    class_uuid = client.post("/api/v1/classes", json={"name": "Later"}).get_json()[
        "class_uuid"
    ]
    code_id = insert_access_code([class_uuid])
    client.post(
        f"/api/v1/access-codes/{code_id}/share",
        json={"email": "taylor.new@example.com"},
    )
    code = query_one(
        "SELECT code FROM access_codes WHERE access_code_id = ?", (code_id,)
    )[0]
    client.post(
        "/api/v1/accounts/sessions",
        json={"email": "taylor.new@example.com", "password": PASSWORD},
    )
    response = client.post("/api/v1/access-codes/redeem", json={"code": code})
    assert response.status_code == 200


# Password ----------------------------------------------------------------


def test_change_password_signs_out_other_sessions(client):
    """The new password works, the old one doesn't, other sessions end."""
    other = margivelle.app.test_client()
    login(other, TAYLOR)
    login(client, TAYLOR)
    margivelle.mail.SENT_EMAILS.clear()
    response = client.post(
        "/api/v1/accounts/me/password",
        json={"current_password": PASSWORD, "new_password": "brand-new-pass"},
    )
    assert response.status_code == 204
    assert other.get("/api/v1/accounts/sessions/me").status_code == 401
    assert client.get("/api/v1/accounts/sessions/me").status_code == 200
    assert login(client, TAYLOR).status_code == 403
    assert login(client, TAYLOR, "brand-new-pass").status_code == 200
    assert [e["to"] for e in margivelle.mail.SENT_EMAILS] == [TAYLOR]


def test_change_password_validation(client):
    """Wrong current password is 403; a short new one is 400."""
    login(client, TAYLOR)
    url = "/api/v1/accounts/me/password"
    wrong = client.post(url, json={"current_password": "nope", "new_password": "x" * 9})
    short = client.post(url, json={"current_password": PASSWORD, "new_password": "x"})
    assert wrong.status_code == 403
    assert short.status_code == 400


def test_sessions_info_and_sign_out_others(client):
    """Users see their session and can end the others."""
    other = margivelle.app.test_client()
    login(other, JORDAN)
    login(client, JORDAN)
    info = client.get("/api/v1/accounts/me/sessions").get_json()
    assert info["other_sessions"] == 1
    assert info["current"]["expires_at"].endswith("Z")
    assert client.delete("/api/v1/accounts/me/sessions/others").status_code == 204
    assert other.get("/api/v1/accounts/sessions/me").status_code == 401
    assert client.get("/api/v1/accounts/me/sessions").get_json()["other_sessions"] == 0


# Settings ----------------------------------------------------------------


def test_settings_persist(client):
    """Appearance, accessibility, notification, and privacy settings save."""
    login(client, TAYLOR)
    assert me(client)["preferences"] == {
        "theme": "system",
        "text_size": "default",
        "contrast": "standard",
        "motion": "system",
    }
    response = client.patch(
        "/api/v1/accounts/me/settings",
        json={
            "theme": "dark",
            "text_size": "xlarge",
            "contrast": "high",
            "motion": "reduced",
            "notify_request_updates": False,
            "show_photo": False,
        },
    )
    assert response.status_code == 200
    client.delete("/api/v1/accounts/sessions")
    login(client, TAYLOR)
    user = me(client)
    assert user["preferences"] == {
        "theme": "dark",
        "text_size": "xlarge",
        "contrast": "high",
        "motion": "reduced",
    }
    assert user["notifications"]["request_updates"] is False
    assert user["privacy"]["show_photo"] is False


@pytest.mark.parametrize(
    "body",
    [{"theme": "neon"}, {"text_size": "huge"}, {"show_photo": 1}, {"motion": None}],
)
def test_settings_validation(client, body):
    """Unknown values and non-booleans are rejected."""
    login(client, TAYLOR)
    assert client.patch("/api/v1/accounts/me/settings", json=body).status_code == 400


# Profile photos -----------------------------------------------------------


def upload(client, data, name="photo.png"):
    """Upload bytes as the profile photo."""
    return client.post(
        "/api/v1/accounts/me/avatar",
        data={"photo": (io.BytesIO(data), name)},
        content_type="multipart/form-data",
    )


@pytest.mark.parametrize("data", [PNG, JPEG, WEBP])
def test_upload_photo(client, data):
    """PNG, JPEG, and WebP photos are accepted and served to the owner."""
    login(client, TAYLOR)
    response = upload(client, data)
    assert response.status_code == 200
    url = response.get_json()["avatar_url"]
    assert url.startswith("/api/v1/avatars/")
    served = client.get(url)
    assert served.status_code == 200
    assert served.data == data
    assert served.headers["X-Content-Type-Options"] == "nosniff"


@pytest.mark.parametrize(
    ("data", "name"),
    [
        (b"<svg xmlns='http://www.w3.org/2000/svg'></svg>", "photo.png"),
        (b"GIF89a" + b"\x00" * 20, "photo.gif"),
        (b"just text pretending", "photo.jpg"),
    ],
)
def test_upload_rejects_non_images(client, data, name):
    """The file's content decides, not its name."""
    login(client, TAYLOR)
    assert upload(client, data, name).status_code == 400
    assert me(client)["avatar_url"] is None


@pytest.mark.parametrize(
    "data",
    [
        PNG[:-12],  # PNG cut off before its end chunk
        b"\xff\xd8\xff\xe0" + b"\x00" * 64,  # JPEG signature, no frame
        b"RIFF\x00\x00\x00\x00WEBPVP8 " + b"\x00" * 64,  # WebP, no image header
    ],
)
def test_upload_rejects_incomplete_images(client, data):
    """A file that only starts like an image is refused and not stored."""
    login(client, TAYLOR)
    response = upload(client, data, "me.png")
    assert response.status_code == 400
    assert "damaged or incomplete" in response.get_json()["message"]
    assert me(client)["avatar_url"] is None


def test_upload_size_limit(client, monkeypatch):
    """Photos over the limit are refused."""
    monkeypatch.setitem(margivelle.app.config, "AVATAR_MAX_BYTES", 32)
    login(client, TAYLOR)
    assert upload(client, PNG).status_code == 413


def test_replace_and_remove_photo_deletes_files(client):
    """Replacing or removing a photo deletes the old file."""
    login(client, TAYLOR)
    first = upload(client, PNG).get_json()["avatar_url"].rsplit("/", 1)[1]
    second = upload(client, JPEG).get_json()["avatar_url"].rsplit("/", 1)[1]
    folder = pathlib.Path(margivelle.app.config["UPLOAD_FOLDER"]) / "avatars"
    assert not (folder / first).exists()
    assert (folder / second).exists()
    response = client.delete("/api/v1/accounts/me/avatar")
    assert response.get_json()["avatar_url"] is None
    assert not (folder / second).exists()


def test_photo_privacy(client):
    """Others see a photo only when its owner allows it."""
    login(client, TAYLOR)
    url = upload(client, PNG).get_json()["avatar_url"]
    login(client, ALEX)
    assert client.get(url).status_code == 200
    login(client, TAYLOR)
    client.patch("/api/v1/accounts/me/settings", json={"show_photo": False})
    assert client.get(url).status_code == 200  # owner still sees it
    login(client, ALEX)
    assert client.get(url).status_code == 404
    client.delete("/api/v1/accounts/sessions")
    assert client.get(url).status_code == 401


@pytest.mark.parametrize(
    "path",
    ["../../schema.sql", "..%2f..%2fsql%2fschema.sql", "abc.png", "x" * 32 + ".exe"],
)
def test_photo_route_rejects_bad_names(client, path):
    """Only generated photo names are served; no path traversal."""
    login(client, TAYLOR)
    assert client.get(f"/api/v1/avatars/{path}").status_code == 404


def test_admin_sees_photo_of_requesting_teacher_only_if_allowed(client):
    """Request lists include a teacher's photo only with their consent."""
    login(client, "casey.morgan@example.com")
    upload(client, PNG)
    login(client, MORGAN)
    assert client.get("/api/v1/school-requests").get_json()[0]["teacher"]["avatar_url"]
    login(client, "casey.morgan@example.com")
    client.patch("/api/v1/accounts/me/settings", json={"show_photo": False})
    login(client, MORGAN)
    teacher = client.get("/api/v1/school-requests").get_json()[0]["teacher"]
    assert teacher["avatar_url"] is None


def test_upload_folder_can_be_set_by_environment(tmp_path):
    """MARGIVELLE_UPLOAD_FOLDER moves uploads out of the development folder."""
    folder = tmp_path / "e2e-uploads"
    printed = subprocess.run(
        [
            sys.executable,
            "-c",
            "import margivelle; print(margivelle.app.config['UPLOAD_FOLDER'])",
        ],
        capture_output=True,
        check=True,
        cwd=REPO,
        env={**os.environ, "MARGIVELLE_UPLOAD_FOLDER": str(folder)},
        text=True,
    ).stdout.strip()
    assert printed == str(folder)


def test_browser_tests_use_their_own_upload_folder():
    """The end-to-end run uploads into a folder that each test empties."""
    script = (REPO / "bin/margivelle_test").read_text()
    seed_task = (REPO / "cypress.config.js").read_text()
    assert "export MARGIVELLE_UPLOAD_FOLDER=var/cypress-uploads" in script
    assert '"var/cypress-uploads"' in seed_task


# Migration ------------------------------------------------------------------

MIGRATIONS = sorted((REPO / "sql/migrations").glob("*.sql"))


def apply_migrations(connection):
    """Apply every migration in order, as bin/margivelle_db migrate does."""
    for migration in MIGRATIONS:
        connection.executescript(migration.read_text())


def test_migrations_upgrade_previous_schema_to_current_version(tmp_path):
    """Migrating the previous schema reaches schema.sql's version."""
    fresh = sqlite3.connect(tmp_path / "fresh.sqlite3")
    fresh.executescript((REPO / "sql/schema.sql").read_text())
    migrated = sqlite3.connect(tmp_path / "migrated.sqlite3")
    migrated.executescript((REPO / "tests/fixtures/schema_v1.sql").read_text())
    apply_migrations(migrated)
    version = "PRAGMA user_version"
    assert migrated.execute(version).fetchone() == fresh.execute(version).fetchone()
    assert fresh.execute(version).fetchone()[0] == len(MIGRATIONS)


def test_migration_preserves_existing_data(tmp_path):
    """The migrations upgrade the previous schema without losing data."""
    path = tmp_path / "old.sqlite3"
    connection = sqlite3.connect(path)
    connection.executescript((REPO / "tests/fixtures/schema_v1.sql").read_text())
    connection.executescript((REPO / "tests/fixtures/data_v1.sql").read_text())
    before_users = connection.execute(
        "SELECT user_id, email, role, school_id, password_hash FROM users ORDER BY 1"
    ).fetchall()
    before_classes = connection.execute("SELECT COUNT(*) FROM classes").fetchone()
    periods = connection.execute(
        "SELECT class_id, period FROM classes WHERE period IS NOT NULL ORDER BY 1"
    ).fetchall()
    apply_migrations(connection)
    connection.execute("PRAGMA foreign_keys = ON")
    after_users = connection.execute(
        "SELECT user_id, email, role, school_id, password_hash FROM users ORDER BY 1"
    ).fetchall()
    assert after_users == before_users
    assert (
        connection.execute("SELECT COUNT(*) FROM classes").fetchone() == before_classes
    )
    assert connection.execute("PRAGMA user_version").fetchone()[0] == len(MIGRATIONS)
    assert connection.execute("PRAGMA foreign_key_check").fetchall() == []
    # A class's old period becomes its period every weekday.
    assert periods
    assert (
        connection.execute(
            "SELECT class_id, MIN(period) FROM class_meetings "
            "GROUP BY class_id HAVING COUNT(*) = 5 AND MIN(period) = MAX(period) "
            "ORDER BY 1"
        ).fetchall()
        == periods
    )
    # Defaults for the new columns, and teachers may now lack a school.
    assert connection.execute(
        "SELECT DISTINCT theme, show_photo, failed_login_attempts FROM users"
    ).fetchall() == [("system", 1, 0)]
    # Accounts that existed before email verification count as verified.
    assert connection.execute(
        "SELECT COUNT(*) FROM users WHERE email_verified_at IS NULL"
    ).fetchone() == (0,)
    connection.execute(
        "INSERT INTO users (fullname, email, password_hash, role) "
        "VALUES ('T', 't@example.com', 'x', 'teacher')"
    )
    connection.close()


def test_new_schema_matches_migrated_schema(tmp_path):
    """A fresh database and a migrated one have the same tables and columns."""

    def columns(connection):
        tables = [
            row[0]
            for row in connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table' "
                "AND name NOT LIKE 'sqlite_%' ORDER BY name"
            )
        ]
        return {
            table: [row[1] for row in connection.execute(f"PRAGMA table_info({table})")]
            for table in tables
        }

    fresh = sqlite3.connect(tmp_path / "fresh.sqlite3")
    fresh.executescript((REPO / "sql/schema.sql").read_text())
    migrated = sqlite3.connect(tmp_path / "migrated.sqlite3")
    migrated.executescript((REPO / "tests/fixtures/schema_v1.sql").read_text())
    apply_migrations(migrated)
    fresh_columns = columns(fresh)
    migrated_columns = columns(migrated)
    for table, names in fresh_columns.items():
        assert sorted(names) == sorted(migrated_columns[table]), table
    assert set(fresh_columns) == set(migrated_columns)


def test_expired_session_does_not_reach_settings(client):
    """Expired sessions cannot change settings."""
    login(client, TAYLOR)
    db = margivelle.app.config["DATABASE_FILENAME"]
    with sqlite3.connect(db) as connection:
        connection.execute(
            "UPDATE sessions SET created_at = ?",
            (db_time(-datetime.timedelta(hours=25)),),
        )
    response = client.patch("/api/v1/accounts/me/settings", json={"theme": "dark"})
    assert response.status_code == 401
