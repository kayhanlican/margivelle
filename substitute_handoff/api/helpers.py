"""Helper functions."""

import flask

import substitute_handoff


def get_current_session():
    """Return the current session."""
    session_id = flask.request.cookies.get("session_id")

    if session_id is None:
        return None

    connection = substitute_handoff.model.get_db()

    cur = connection.execute(
        "SELECT session_id, user_id FROM sessions WHERE session_id = ?",
        (session_id,),
    )

    return cur.fetchone()
