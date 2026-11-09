"""
Substitute Handoff index (main) view.

URLs include:
/
/login
/signup
/request-account
/dashboard
"""

import substitute_handoff


@substitute_handoff.app.route("/")
@substitute_handoff.app.route("/login")
@substitute_handoff.app.route("/signup")
@substitute_handoff.app.route("/request-account")
@substitute_handoff.app.route("/dashboard")
def show_index():
    """Serve the React single-page app shell."""
    return substitute_handoff.app.send_static_file("index.html")
