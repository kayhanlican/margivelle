"""REST API for seating charts.

A seating chart is a named rows x columns grid for a class.  Seats are
replaced as a whole on every update.  Only the owning teacher may write.
"""

import sqlite3

import flask

import substitute_handoff
from substitute_handoff.api.auth import get_owned_class, require_login
from substitute_handoff.api.common import (
    CHART_DIMENSION_MAX,
    CHART_SEATS_MAX,
    NAME_MAX_LENGTH,
    clean_text,
    is_int,
    read_json,
)

CHART_FIELDS = ("name", "row_count", "column_count", "assignments")


def list_seats(connection, chart_id):
    """Return the assigned seats of one chart."""
    return connection.execute(
        """
        SELECT
            seating_assignments.student_id,
            students.fullname AS student_name,
            seating_assignments.row,
            seating_assignments.column
        FROM seating_assignments
        JOIN students ON students.student_id = seating_assignments.student_id
        WHERE seating_assignments.seating_chart_id = ?
        ORDER BY seating_assignments.row, seating_assignments.column
        """,
        (chart_id,),
    ).fetchall()


def list_seating_charts(connection, class_id):
    """Return a class's seating charts, each with its assigned seats."""
    charts = connection.execute(
        """
        SELECT seating_chart_id, name, row_count, column_count
        FROM seating_charts
        WHERE class_id = ?
        ORDER BY seating_chart_id
        """,
        (class_id,),
    ).fetchall()
    for chart in charts:
        chart["assignments"] = list_seats(connection, chart["seating_chart_id"])
    return charts


def clean_chart_dimensions(row_count, column_count):
    """Check that the grid is 1-100 by 1-100 with at most CHART_SEATS_MAX seats."""
    for field, value in (("row_count", row_count), ("column_count", column_count)):
        if not is_int(value) or not 1 <= value <= CHART_DIMENSION_MAX:
            flask.abort(
                400,
                description=(
                    f"{field} must be an integer from 1 to {CHART_DIMENSION_MAX}."
                ),
            )
    if row_count * column_count > CHART_SEATS_MAX:
        flask.abort(
            400,
            description=f"A chart can have at most {CHART_SEATS_MAX} seats.",
        )


def clean_seat(seat, row_count, column_count):
    """Return (student_id, row, column) for one seat inside the grid."""
    if not isinstance(seat, dict) or set(seat) != {"student_id", "row", "column"}:
        flask.abort(400, description="Each seat needs student_id, row, and column.")
    values = (seat["student_id"], seat["row"], seat["column"])
    if not all(is_int(value) and value >= 1 for value in values):
        flask.abort(400, description="Seat values must be positive integers.")
    if seat["row"] > row_count or seat["column"] > column_count:
        flask.abort(400, description="A seat is outside the seating chart.")
    return values


def clean_assignments(connection, class_id, assignments, row_count, column_count):
    """Validate a full list of seats for a chart of the given size.

    No two students share a seat, no student has two seats, every seat is in
    the grid, and every student belongs to this class.
    """
    if not isinstance(assignments, list):
        flask.abort(400, description="assignments must be a list.")

    seats = [clean_seat(seat, row_count, column_count) for seat in assignments]
    student_ids = {student_id for student_id, _, _ in seats}
    positions = {(row, column) for _, row, column in seats}
    if len(student_ids) != len(seats):
        flask.abort(400, description="A student cannot occupy two seats.")
    if len(positions) != len(seats):
        flask.abort(400, description="Two students cannot share a seat.")

    if student_ids:
        placeholders = ", ".join("?" for _ in student_ids)
        found = connection.execute(
            f"""
            SELECT student_id FROM students
            WHERE class_id = ? AND student_id IN ({placeholders})
            """,
            (class_id, *student_ids),
        ).fetchall()
        if len(found) != len(student_ids):
            flask.abort(
                400, description="Every seated student must belong to this class."
            )
    return seats


def replace_assignments(connection, chart_id, seats):
    """Replace all seats of a chart.  Call inside a ``with connection:`` block."""
    connection.execute(
        "DELETE FROM seating_assignments WHERE seating_chart_id = ?", (chart_id,)
    )
    connection.executemany(
        """
        INSERT INTO seating_assignments (seating_chart_id, student_id, row, column)
        VALUES (?, ?, ?, ?)
        """,
        [(chart_id, student_id, row, column) for student_id, row, column in seats],
    )


def get_chart(connection, class_id, chart_id):
    """Return a seating chart of this class, or abort 404."""
    chart = connection.execute(
        """
        SELECT seating_chart_id, name, row_count, column_count
        FROM seating_charts
        WHERE seating_chart_id = ? AND class_id = ?
        """,
        (chart_id, class_id),
    ).fetchone()
    if chart is None:
        flask.abort(404, description="Seating chart not found.")
    return chart


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>/seating-charts", methods=["POST"]
)
def create_seating_chart(class_uuid):
    """Create a seating chart, optionally with seats."""
    classroom = get_owned_class(require_login(), class_uuid)
    data = read_json(CHART_FIELDS, ("name", "row_count", "column_count"))
    name = clean_text(data["name"], "name", NAME_MAX_LENGTH)
    row_count = data["row_count"]
    column_count = data["column_count"]
    clean_chart_dimensions(row_count, column_count)
    connection = substitute_handoff.model.get_db()
    seats = clean_assignments(
        connection,
        classroom["class_id"],
        data.get("assignments", []),
        row_count,
        column_count,
    )

    try:
        with connection:
            cursor = connection.execute(
                """
                INSERT INTO seating_charts (class_id, name, row_count, column_count)
                VALUES (?, ?, ?, ?)
                """,
                (classroom["class_id"], name, row_count, column_count),
            )
            replace_assignments(connection, cursor.lastrowid, seats)
    except sqlite3.IntegrityError:
        flask.abort(409, description="Unable to save the seats.")

    chart = get_chart(connection, classroom["class_id"], cursor.lastrowid)
    chart["assignments"] = list_seats(connection, cursor.lastrowid)
    return flask.jsonify(chart), 201


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>/seating-charts/<int:chart_id>",
    methods=["PATCH"],
)
def update_seating_chart(class_uuid, chart_id):
    """Change a chart's name or size, or replace all of its seats."""
    classroom = get_owned_class(require_login(), class_uuid)
    connection = substitute_handoff.model.get_db()
    chart = get_chart(connection, classroom["class_id"], chart_id)
    data = read_json(CHART_FIELDS)

    if "name" in data:
        chart["name"] = clean_text(data["name"], "name", NAME_MAX_LENGTH)
    row_count = data.get("row_count", chart["row_count"])
    column_count = data.get("column_count", chart["column_count"])
    clean_chart_dimensions(row_count, column_count)

    seats = None
    if "assignments" in data:
        seats = clean_assignments(
            connection,
            classroom["class_id"],
            data["assignments"],
            row_count,
            column_count,
        )
    else:
        outside = connection.execute(
            """
            SELECT COUNT(*) AS count FROM seating_assignments
            WHERE seating_chart_id = ? AND (row > ? OR column > ?)
            """,
            (chart_id, row_count, column_count),
        ).fetchone()
        if outside["count"]:
            flask.abort(
                400,
                description=(
                    "The new size leaves out occupied seats. "
                    "Move or clear those seats first."
                ),
            )

    try:
        with connection:
            connection.execute(
                """
                UPDATE seating_charts
                SET name = ?, row_count = ?, column_count = ?
                WHERE seating_chart_id = ?
                """,
                (chart["name"], row_count, column_count, chart_id),
            )
            if seats is not None:
                replace_assignments(connection, chart_id, seats)
    except sqlite3.IntegrityError:
        flask.abort(409, description="Unable to save the seats.")

    chart = get_chart(connection, classroom["class_id"], chart_id)
    chart["assignments"] = list_seats(connection, chart_id)
    return flask.jsonify(chart), 200


@substitute_handoff.app.route(
    "/api/v1/classes/<uuid:class_uuid>/seating-charts/<int:chart_id>",
    methods=["DELETE"],
)
def delete_seating_chart(class_uuid, chart_id):
    """Delete a seating chart and its seats."""
    classroom = get_owned_class(require_login(), class_uuid)
    connection = substitute_handoff.model.get_db()
    get_chart(connection, classroom["class_id"], chart_id)
    with connection:
        connection.execute(
            "DELETE FROM seating_charts WHERE seating_chart_id = ?", (chart_id,)
        )
    return "", 204
