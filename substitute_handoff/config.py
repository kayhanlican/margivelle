"""Substitute Handoff development configuration."""

import pathlib

# Root of this application, useful if it doesn't occupy an entire domain
APPLICATION_ROOT = "/"

# Database file is var/substitute_handoff.sqlite3
SUBSTITUTE_HANDOFF_ROOT = pathlib.Path(__file__).resolve().parent.parent
DATABASE_FILENAME = SUBSTITUTE_HANDOFF_ROOT / "var" / "substitute_handoff.sqlite3"
