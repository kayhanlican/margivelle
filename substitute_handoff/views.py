"""Serve the React single-page app shell for client-side routes."""

import substitute_handoff


@substitute_handoff.app.route("/")
@substitute_handoff.app.route("/login")
@substitute_handoff.app.route("/signup")
@substitute_handoff.app.route("/request-account")
@substitute_handoff.app.route("/dashboard")
@substitute_handoff.app.route("/access-codes")
@substitute_handoff.app.route("/requests")
@substitute_handoff.app.route("/settings")
@substitute_handoff.app.route("/settings/<section>")
@substitute_handoff.app.route("/classes/<uuid:class_uuid>")
def show_index(class_uuid=None, section=None):  # noqa: ARG001 (React reads them)
    """Return static/index.html; React Router renders the page."""
    return substitute_handoff.app.send_static_file("index.html")
