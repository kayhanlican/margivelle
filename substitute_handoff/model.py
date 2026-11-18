"""Substitute Handoff model (database) API."""

import sqlite3

import flask

import substitute_handoff


def dict_factory(cursor, row):
    """Convert database row objects to a dictionary keyed on column name.

    This is useful for building dictionaries which are then serialized to
    JSON for the REST API.
    """
    return {col[0]: row[idx] for idx, col in enumerate(cursor.description)}


def get_db():
    """Open a new database connection."""
    if "sqlite_db" not in flask.g:
        db_filename = substitute_handoff.app.config["DATABASE_FILENAME"]
        flask.g.sqlite_db = sqlite3.connect(str(db_filename))
        flask.g.sqlite_db.row_factory = dict_factory

        # Foreign keys have to be enabled per-connection. This is an sqlite3
        # backwards compatibility thing.
        flask.g.sqlite_db.execute("PRAGMA foreign_keys = ON")

    return flask.g.sqlite_db


@substitute_handoff.app.teardown_appcontext
def close_db(_error):
    """Close the database at the end of a request.

    This never commits.  Every write runs inside a ``with connection:`` block,
    which is the only place anything is committed.  Closing the connection
    discards any write that was not committed that way.
    """
    sqlite_db = flask.g.pop("sqlite_db", None)
    if sqlite_db is not None:
        sqlite_db.close()
