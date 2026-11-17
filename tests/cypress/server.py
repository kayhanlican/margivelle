"""Serve unmodified application code with test-only paths and a loopback port."""

import argparse
import json
from pathlib import Path

from database import guarded_workspace
from werkzeug.serving import make_server

from substitute_handoff import app


def main():
    """Bind an available port and publish readiness for the launcher."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace")
    args = parser.parse_args()
    workspace = guarded_workspace(args.workspace)
    app.config.update(
        DATABASE_FILENAME=workspace / "test.sqlite3",
        TESTING=False,
        DEBUG=False,
        PROPAGATE_EXCEPTIONS=False,
        SEND_FILE_MAX_AGE_DEFAULT=0,
    )
    app.static_folder = str(workspace / "static")
    server = make_server("127.0.0.1", 0, app, threaded=True)
    ready = {"baseUrl": f"http://127.0.0.1:{server.server_port}"}
    (Path(workspace) / "ready.json").write_text(json.dumps(ready))
    server.serve_forever()


if __name__ == "__main__":
    main()
