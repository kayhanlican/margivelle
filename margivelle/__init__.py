"""Margivelle package initializer."""

import logging

import flask

# app is a single object used by all the code modules in this package
app = flask.Flask(__name__)

# Read settings from config module (margivelle/config.py)
app.config.from_object("margivelle.config")

# Show INFO messages, including emails captured while MAIL_SUPPRESS is on.
app.logger.setLevel(logging.INFO)

# Tell our app about views, model, and API routes.  These imports register
# routes on app, so they must come after app is created.
# (Reference https://flask.palletsprojects.com/en/latest/patterns/packages/)
import margivelle.api  # noqa: E402
import margivelle.mail  # noqa: E402
import margivelle.model  # noqa: E402
import margivelle.views  # noqa: E402
