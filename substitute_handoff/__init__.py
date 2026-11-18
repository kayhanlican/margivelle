"""Substitute Handoff package initializer."""

import flask

# app is a single object used by all the code modules in this package
app = flask.Flask(__name__)

# Read settings from config module (substitute_handoff/config.py)
app.config.from_object("substitute_handoff.config")

# Tell our app about views, model, and API routes.  These imports register
# routes on app, so they must come after app is created.
# (Reference https://flask.palletsprojects.com/en/latest/patterns/packages/)
import substitute_handoff.api  # noqa: E402
import substitute_handoff.mail  # noqa: E402
import substitute_handoff.model  # noqa: E402
import substitute_handoff.views  # noqa: E402
