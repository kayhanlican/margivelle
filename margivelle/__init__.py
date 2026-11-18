"""Margivelle package initializer."""

import logging

import flask
from werkzeug.routing import IntegerConverter

# app is a single object used by all the code modules in this package
app = flask.Flask(__name__)


class RecordIdConverter(IntegerConverter):
    """<int:...> limited to numbers SQLite can store.

    Larger numbers would overflow when bound to a query.  The limit is in the
    pattern (at most 18 digits, always below SQLite's 2**63 - 1), not a max
    check, so a longer number matches no route for any method and the API
    answers 404 rather than 405.
    """

    regex = r"\d{1,18}"


# Registered before any route below is defined, so every <int:...> uses it.
app.url_map.converters["int"] = RecordIdConverter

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
