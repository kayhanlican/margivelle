"""Profile photos: upload, remove, and serve.

Photos are files under UPLOAD_FOLDER/avatars named by a random identifier;
users.avatar_filename points at the current one.  The file type is decided by
the file's own signature bytes, never by its name.  Other signed-in users
see a photo only if its owner allows it (users.show_photo).
"""

import pathlib
import re
import secrets

import flask

import substitute_handoff
from substitute_handoff.api.accounts import get_user_json
from substitute_handoff.api.auth import require_login

AVATAR_NAME = re.compile(r"^[0-9a-f]{32}\.(png|jpg|webp)$")
MIMETYPES = {"png": "image/png", "jpg": "image/jpeg", "webp": "image/webp"}
WEBP_HEADER_END = 12


def avatar_folder():
    """Return the folder that holds profile photos, creating it if needed."""
    folder = pathlib.Path(substitute_handoff.app.config["UPLOAD_FOLDER"]) / "avatars"
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def image_extension(data):
    """Return png, jpg, or webp from the file's signature bytes, or None."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data[:4] == b"RIFF" and data[8:WEBP_HEADER_END] == b"WEBP":
        return "webp"
    return None


def remove_file(filename):
    """Delete a stored photo if it exists."""
    if filename and AVATAR_NAME.match(filename):
        (avatar_folder() / filename).unlink(missing_ok=True)


def current_avatar(connection, user_id):
    """Return the user's current photo filename, or None."""
    return connection.execute(
        "SELECT avatar_filename FROM users WHERE user_id = ?", (user_id,)
    ).fetchone()["avatar_filename"]


@substitute_handoff.app.route("/api/v1/accounts/me/avatar", methods=["POST"])
def upload_avatar():
    """Replace the logged-in user's profile photo (multipart field "photo")."""
    user = require_login()
    upload = flask.request.files.get("photo")
    if upload is None:
        flask.abort(400, description="Choose a photo to upload.")
    limit = substitute_handoff.app.config["AVATAR_MAX_BYTES"]
    data = upload.read(limit + 1)
    if len(data) > limit:
        flask.abort(
            413, description=f"Photos must be {limit // (1024 * 1024)} MB or smaller."
        )
    extension = image_extension(data)
    if extension is None:
        flask.abort(400, description="Photos must be PNG, JPEG, or WebP images.")

    filename = f"{secrets.token_hex(16)}.{extension}"
    (avatar_folder() / filename).write_bytes(data)

    connection = substitute_handoff.model.get_db()
    old = current_avatar(connection, user["user_id"])
    try:
        with connection:
            connection.execute(
                "UPDATE users SET avatar_filename = ? WHERE user_id = ?",
                (filename, user["user_id"]),
            )
    except Exception:
        remove_file(filename)
        raise
    remove_file(old)
    return flask.jsonify(get_user_json(connection, user["user_id"])), 200


@substitute_handoff.app.route("/api/v1/accounts/me/avatar", methods=["DELETE"])
def delete_avatar():
    """Remove the logged-in user's profile photo."""
    user = require_login()
    connection = substitute_handoff.model.get_db()
    old = current_avatar(connection, user["user_id"])
    with connection:
        connection.execute(
            "UPDATE users SET avatar_filename = NULL WHERE user_id = ?",
            (user["user_id"],),
        )
    remove_file(old)
    return flask.jsonify(get_user_json(connection, user["user_id"])), 200


@substitute_handoff.app.route("/api/v1/avatars/<filename>", methods=["GET"])
def get_avatar(filename):
    """Serve a profile photo to its owner, or to others if the owner allows."""
    viewer = require_login()
    if not AVATAR_NAME.match(filename):
        flask.abort(404, description="Photo not found.")
    connection = substitute_handoff.model.get_db()
    owner = connection.execute(
        "SELECT user_id, show_photo FROM users WHERE avatar_filename = ?",
        (filename,),
    ).fetchone()
    if owner is None or (
        owner["user_id"] != viewer["user_id"] and not owner["show_photo"]
    ):
        flask.abort(404, description="Photo not found.")

    response = flask.send_from_directory(
        avatar_folder(),
        filename,
        mimetype=MIMETYPES[filename.rsplit(".", 1)[1]],
        max_age=0,
    )
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Content-Security-Policy"] = "default-src 'none'"
    response.headers["Cache-Control"] = "private, no-cache"
    return response
