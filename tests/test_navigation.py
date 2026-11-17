"""Check actual React-rendered navigation markup without a browser or server."""

import subprocess
from pathlib import Path

import pytest
from bs4 import BeautifulSoup

pytestmark = pytest.mark.frontend
ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def dashboard_markup():
    """Render each real dashboard once, with no network or database access."""
    pages = {}
    for page in ("TeacherDashboard", "SubstituteDashboard", "AdminDashboard"):
        result = subprocess.run(
            ["node", str(ROOT / "tests/frontend/render_dashboard.cjs"), page],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=True,
            timeout=30,
        )
        pages[page] = BeautifulSoup(result.stdout, "html.parser")
    return pages


@pytest.mark.exploratory
def test_teacher_navigation_links_have_real_destinations(dashboard_markup):
    """Every visible sidebar section link must target a rendered element."""
    page = dashboard_markup["TeacherDashboard"]
    missing = [
        (link.get_text(" ", strip=True), link["href"])
        for link in page.select("nav a[href^='#']")
        if page.find(id=link["href"][1:]) is None
    ]
    assert missing == [], f"Teacher sidebar links target absent sections: {missing}"


@pytest.mark.parametrize("page_name", ["SubstituteDashboard", "AdminDashboard"])
def test_other_dashboard_links_have_real_destinations(dashboard_markup, page_name):
    """Keep passing controls so the missing-target check is not teacher-specific."""
    page = dashboard_markup[page_name]
    for link in page.select("nav a[href^='#']"):
        assert page.find(id=link["href"][1:]) is not None, link["href"]


@pytest.mark.exploratory
@pytest.mark.integration
def test_substitute_resources_do_not_describe_working_seating_api_as_unavailable(
    dashboard_markup, login, make_code, class_url
):
    """Visible help must not claim that an already-working API is unconnected."""
    created = login(1).post(
        class_url() + "/seating-charts",
        json={"name": "Usable Chart", "row_count": 2, "column_count": 2},
    )
    assert created.status_code == 201
    substitute = login(3)
    code = make_code()
    assert (
        substitute.post(
            "/api/v1/access-codes/redeem", json={"code": code["code"]}
        ).status_code
        == 200
    )
    details = substitute.get(class_url())
    assert details.status_code == 200
    assert details.get_json()["seating_charts"][0]["name"] == "Usable Chart"
    help_text = (
        dashboard_markup["SubstituteDashboard"]
        .find(id="resources")
        .get_text(" ", strip=True)
    )
    assert "when the seating-chart API is connected" not in help_text, (
        "Substitute can already read seating charts, but the dashboard says "
        "they will be available when the seating-chart API is connected"
    )
