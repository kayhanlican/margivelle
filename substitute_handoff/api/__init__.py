"""Substitute Handoff REST API.

Importing each module registers its routes on substitute_handoff.app.
"""

from substitute_handoff.api import (
    access_codes,
    accounts,
    auth,
    classes,
    classroom,
    common,
    seating,
)
