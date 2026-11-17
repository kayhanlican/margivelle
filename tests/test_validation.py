"""Boundary checks for pure validation helpers."""

from datetime import UTC, datetime

import pytest

from substitute_handoff.api.access_codes import parse_utc_datetime
from substitute_handoff.api.classes import validate_new_class
from substitute_handoff.api.classroom import (
    validate_chart_dimensions,
    validate_material,
    validate_seat_entry,
)

pytestmark = pytest.mark.unit


@pytest.mark.parametrize(
    "value", [None, 123, "", "garbage", "2026-02-30T12:00:00Z", "2026-11-17T12:00:00"]
)
def test_invalid_or_naive_datetimes_are_rejected(value):
    """Verify invalid or naive datetimes are rejected."""
    assert parse_utc_datetime(value) is None


def test_timezone_offsets_represent_the_same_instant():
    """Verify timezone offsets represent the same instant."""
    expected = datetime(2026, 11, 17, 17, tzinfo=UTC)
    assert parse_utc_datetime("2026-11-17T12:00:00-05:00") == expected
    assert parse_utc_datetime("2026-11-17T17:00:00Z") == expected


@pytest.mark.parametrize(
    "payload",
    [
        None,
        [],
        {},
        {"name": " "},
        {"name": "x" * 201},
        {"name": "Math", "period": True},
        {"name": "Math", "period": 0},
        {"name": "Math", "period": 21},
        {"name": "Math", "period": "1"},
        {"name": "Math", "room": "x" * 101},
        {"name": "Math", "teacher_id": 2},
    ],
)
def test_invalid_new_class_fields(payload):
    """Verify invalid new class fields."""
    cleaned, message = validate_new_class(payload)
    assert cleaned is None
    assert message


@pytest.mark.parametrize("period", [None, 1, 20])
def test_valid_new_class_fields_are_normalized(period):
    """Verify valid new class fields are normalized."""
    cleaned, message = validate_new_class(
        {"name": " Math ", "period": period, "room": " "}
    )
    assert message is None
    assert cleaned == {"name": "Math", "period": period, "room": None}


@pytest.mark.parametrize(
    ("rows", "columns"), [(0, 1), (True, 2), (1, "2"), (101, 1), (100, 11), (-1, 2)]
)
def test_invalid_chart_dimensions(rows, columns):
    """Verify invalid chart dimensions."""
    assert validate_chart_dimensions(rows, columns)


def test_chart_capacity_boundary():
    """Verify chart capacity boundary."""
    assert validate_chart_dimensions(100, 10) is None


@pytest.mark.parametrize(
    "seat",
    [
        None,
        {},
        {"student_id": 1, "row": True, "column": 1},
        {"student_id": 1, "row": 3, "column": 1},
    ],
)
def test_malformed_seat_entries(seat):
    """Verify malformed seat entries."""
    cleaned, message = validate_seat_entry(seat, set(), set(), 2, 2)
    assert cleaned is None
    assert message


@pytest.mark.parametrize(
    "payload",
    [
        {"title": " "},
        {"content": 123},
        {"title": "x" * 201},
        {"content": "x" * 10001},
        {"lesson_date": "2026-02-30"},
        {"lesson_date": "2026-2-01"},
    ],
)
def test_invalid_material_fields(payload):
    """Verify invalid material fields."""
    cleaned, message = validate_material(payload)
    assert cleaned is None
    assert message
