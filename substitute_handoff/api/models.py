"""REST API for models."""

import flask

import substitute_handoff


@substitute_handoff.app.route("/api/v1/models")
def list_models():
    """List available chat models (OpenAI-compatible format)."""
    data = [
        {"id": "echo-1"},
        {"id": "llama3.2:3b"},
    ]
    return flask.jsonify(data=data)
