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

import margivelle
from margivelle.api.accounts import get_user_json
from margivelle.api.auth import require_login

AVATAR_NAME = re.compile(r"^[0-9a-f]{32}\.(png|jpg|webp)$")
MIMETYPES = {"png": "image/png", "jpg": "image/jpeg", "webp": "image/webp"}
WEBP_HEADER_END = 12


def avatar_folder():
    """Return the folder that holds profile photos, creating it if needed."""
    folder = pathlib.Path(margivelle.app.config["UPLOAD_FOLDER"]) / "avatars"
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


# JPEG start-of-frame markers, which carry the image size (C4, C8 and CC are
# other segment types in the same range).
JPEG_FRAME_MARKERS = set(range(0xC0, 0xD0)) - {0xC4, 0xC8, 0xCC}
JPEG_START_OF_SCAN = 0xDA


def png_size(data):
    """Width and height from a PNG that has its header and end chunk."""
    if data[12:16] != b"IHDR" or data[-8:-4] != b"IEND":
        return None
    return int.from_bytes(data[16:20]), int.from_bytes(data[20:24])


def jpeg_size(data):
    """Width and height from the first JPEG start-of-frame segment."""
    i = 2
    while i + 4 <= len(data):
        if data[i] != 0xFF:  # noqa: PLR2004 (marker prefix)
            return None
        marker = data[i + 1]
        if marker == 0xFF:  # noqa: PLR2004 (fill byte)
            i += 1
            continue
        if marker == JPEG_START_OF_SCAN:
            return None  # image data before any size: not a valid JPEG
        length = int.from_bytes(data[i + 2 : i + 4])
        if marker in JPEG_FRAME_MARKERS:
            frame = data[i + 5 : i + 9]
            if len(frame) < 4:  # noqa: PLR2004 (height and width)
                return None
            return int.from_bytes(frame[2:4]), int.from_bytes(frame[0:2])
        i += 2 + length
    return None


def webp_size(data):
    """Width and height from a WebP's first chunk (VP8, VP8L, or VP8X)."""
    chunk = data[12:16]
    if chunk == b"VP8 " and data[23:26] == b"\x9d\x01\x2a":
        return (
            int.from_bytes(data[26:28], "little") & 0x3FFF,
            int.from_bytes(data[28:30], "little") & 0x3FFF,
        )
    if chunk == b"VP8L" and data[20:21] == b"\x2f" and len(data) >= 25:  # noqa: PLR2004
        bits = int.from_bytes(data[21:25], "little")
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if chunk == b"VP8X" and len(data) >= 30:  # noqa: PLR2004
        return (
            int.from_bytes(data[24:27], "little") + 1,
            int.from_bytes(data[27:30], "little") + 1,
        )
    return None


def has_image_size(data, extension):
    """Return whether the file's header gives a real, nonzero image size.

    The signature alone (image_extension) is not enough: a file can start like
    a PNG and contain nothing else.  This reads the size from each format's
    header; it does not decode the pixels.
    """
    size = {"png": png_size, "jpg": jpeg_size, "webp": webp_size}[extension](data)
    return size is not None and size[0] > 0 and size[1] > 0


def remove_file(filename):
    """Delete a stored photo if it exists."""
    if filename and AVATAR_NAME.match(filename):
        (avatar_folder() / filename).unlink(missing_ok=True)


def current_avatar(connection, user_id):
    """Return the user's current photo filename, or None."""
    return connection.execute(
        "SELECT avatar_filename FROM users WHERE user_id = ?", (user_id,)
    ).fetchone()["avatar_filename"]


@margivelle.app.route("/api/v1/accounts/me/avatar", methods=["POST"])
def upload_avatar():
    """Replace the logged-in user's profile photo (multipart field "photo")."""
    user = require_login()
    upload = flask.request.files.get("photo")
    if upload is None:
        flask.abort(400, description="Choose a photo to upload.")
    limit = margivelle.app.config["AVATAR_MAX_BYTES"]
    data = upload.read(limit + 1)
    if len(data) > limit:
        flask.abort(
            413, description=f"Photos must be {limit // (1024 * 1024)} MB or smaller."
        )
    extension = image_extension(data)
    if extension is None:
        flask.abort(400, description="Photos must be PNG, JPEG, or WebP images.")
    if not has_image_size(data, extension):
        flask.abort(
            400,
            description="This photo looks damaged or incomplete. Choose another file.",
        )

    filename = f"{secrets.token_hex(16)}.{extension}"
    (avatar_folder() / filename).write_bytes(data)

    connection = margivelle.model.get_db()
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


@margivelle.app.route("/api/v1/accounts/me/avatar", methods=["DELETE"])
def delete_avatar():
    """Remove the logged-in user's profile photo."""
    user = require_login()
    connection = margivelle.model.get_db()
    old = current_avatar(connection, user["user_id"])
    with connection:
        connection.execute(
            "UPDATE users SET avatar_filename = NULL WHERE user_id = ?",
            (user["user_id"],),
        )
    remove_file(old)
    return flask.jsonify(get_user_json(connection, user["user_id"])), 200


@margivelle.app.route("/api/v1/avatars/<filename>", methods=["GET"])
def get_avatar(filename):
    """Serve a profile photo to its owner, or to others if the owner allows."""
    viewer = require_login()
    if not AVATAR_NAME.match(filename):
        flask.abort(404, description="Photo not found.")
    connection = margivelle.model.get_db()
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
