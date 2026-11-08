"""
Substitute Handoff index (main) view.

URLs include:
/
"""

import substitute_handoff


@substitute_handoff.app.route("/")
def show_index():
    """Serve the React single-page app shell."""
    return substitute_handoff.app.send_static_file("index.html")
