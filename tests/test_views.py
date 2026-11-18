"""Tests that Flask serves the React app for every client-side route."""

import pytest

SPA_PATHS = [
    "/",
    "/login",
    "/signup",
    "/request-account",
    "/dashboard",
    "/access-codes",
    "/requests",
    "/settings/appearance",
    "/classes/23e00e8f-81f9-44a7-80c1-2a00bdefa507",
]


@pytest.mark.parametrize("path", SPA_PATHS)
def test_spa_path_serves_index(client, path):
    """Each SPA path, including a classroom URL on refresh, returns HTML."""
    response = client.get(path)
    assert response.status_code == 200
    assert response.mimetype == "text/html"
    assert b'id="reactEntry"' in response.data


def test_non_spa_path_is_html_404(client):
    """An unknown page outside /api/ keeps Flask's HTML 404."""
    response = client.get("/no-such-page")
    assert response.status_code == 404
    assert response.mimetype == "text/html"
