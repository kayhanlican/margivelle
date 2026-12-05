"""Serve the React single-page app shell for client-side routes."""

import margivelle


@margivelle.app.route("/")
@margivelle.app.route("/login")
@margivelle.app.route("/signup")
@margivelle.app.route("/signup/verify")
@margivelle.app.route("/request-account")
@margivelle.app.route("/support")
@margivelle.app.route("/dashboard")
@margivelle.app.route("/access-codes")
@margivelle.app.route("/requests")
@margivelle.app.route("/settings")
@margivelle.app.route("/settings/<section>")
@margivelle.app.route("/classes/<uuid:class_uuid>")
def show_index(class_uuid=None, section=None):  # noqa: ARG001 (React reads them)
    """Return static/index.html; React Router renders the page."""
    return margivelle.app.send_static_file("index.html")
