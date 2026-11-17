"""Validate existing runner references without starting or resetting demo data."""

import json
import os
import shlex
import shutil
import subprocess
from pathlib import Path

import pytest

pytestmark = [pytest.mark.infrastructure, pytest.mark.exploratory]
ROOT = Path(__file__).resolve().parents[1]


def test_combined_runner_references_an_existing_start_command():
    """The server command supplied to start-server-and-test must exist."""
    script = (ROOT / "bin/substitute_handoff_test").read_text()
    launch_line = next(
        line for line in script.splitlines() if "npx start-server-and-test" in line
    )
    arguments = shlex.split(launch_line)
    command = next(argument for argument in arguments if argument.startswith("./bin/"))
    executable = ROOT / command
    assert executable.is_file(), f"Combined runner references missing script: {command}"
    assert os.access(executable, os.X_OK), f"Server script is not executable: {command}"


def test_cypress_seed_task_runs_against_disposable_database(tmp_path):
    """Invoke the configured seed task in a sandbox copy, never in the demo repo."""
    for directory in ("bin", "sql"):
        shutil.copytree(ROOT / directory, tmp_path / directory)
    # Import the real configuration, capture the registered task, and call it.
    # PWD and cwd both point to the disposable copy even if the path gets fixed.
    script = """
        import configuration from './cypress.config.js';
        let tasks;
        configuration.e2e.setupNodeEvents((event, value) => {
            if (event === 'task') tasks = value;
        }, { env: {} });
        try {
            const result = await tasks.seedDb();
            console.log(JSON.stringify({ ok: true, result }));
        } catch (error) {
            console.log(JSON.stringify({ ok: false, code: error.code,
                message: error.message }));
        }
    """
    environment = {**os.environ, "PWD": str(tmp_path)}
    result = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=ROOT,
        env=environment,
        capture_output=True,
        text=True,
        check=True,
        timeout=30,
    )
    outcome = json.loads(result.stdout.splitlines()[-1])
    assert outcome["ok"], f"Configured Cypress seed task failed: {outcome}"
    assert (tmp_path / "var/substitute_handoff.sqlite3").is_file()
