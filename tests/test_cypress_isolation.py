"""Verify browser fixture guards without starting a browser or server."""

import importlib.util
import json
import sqlite3
import tempfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location(
    "browser_fixture_database", ROOT / "tests/cypress/database.py"
)
database = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(database)


@pytest.fixture
def workspace():
    """Make a disposable workspace with the same marker as the launcher."""
    with tempfile.TemporaryDirectory(prefix="substitute-handoff-cypress-") as name:
        directory = Path(name)
        (directory / ".cypress-workspace.json").write_text(
            json.dumps({"project": str(ROOT)})
        )
        yield directory


@pytest.mark.parametrize("directory", [ROOT, ROOT / "var", Path(tempfile.gettempdir())])
def test_browser_fixture_rejects_nonworkspace_paths(directory):
    """Refuse repo/demo paths and the temporary root before opening SQLite."""
    with pytest.raises(ValueError, match="Refusing a database"):
        database.guarded_workspace(directory)


def test_browser_fixture_rejects_symlink_database(workspace, tmp_path):
    """A marked directory must not redirect its database to another location."""
    (workspace / "test.sqlite3").symlink_to(tmp_path / "unrelated.sqlite3")
    with pytest.raises(ValueError, match="Refusing a database"):
        database.guarded_workspace(workspace)
    assert not (tmp_path / "unrelated.sqlite3").exists()


def test_browser_fixture_reset_restores_only_test_data(workspace):
    """Seed the real schema, mutate a fixture, then verify a clean reset."""
    guarded = database.guarded_workspace(workspace)
    database.reset_database(guarded)
    before = database.snapshot_database(guarded)
    assert len(before["users"]) == 6
    assert len(before["classes"]) == 3
    assert before["sessions"] == []
    with sqlite3.connect(workspace / "test.sqlite3") as connection:
        connection.execute("UPDATE classes SET name = 'Temporary edit'")
    database.reset_database(guarded)
    after = database.snapshot_database(guarded)
    assert {key: len(rows) for key, rows in after.items()} == {
        key: len(rows) for key, rows in before.items()
    }
    assert [(row["class_id"], row["name"]) for row in after["classes"]] == [
        (row["class_id"], row["name"]) for row in before["classes"]
    ]
