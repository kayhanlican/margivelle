import { useState } from "react";
import { Trash2, Users } from "lucide-react";

import Modal from "../../components/Modal.jsx";
import SeatGrid from "./SeatGrid.jsx";

const DIMENSION_MAX = 100;
const SEATS_MAX = 1000;

// Create or edit a seating chart.  chart is null when creating.
// onSave({name, row_count, column_count, assignments}) saves all seats.
export default function SeatingChartEditor({
  chart,
  students,
  onClose,
  onSave,
}) {
  const [name, setName] = useState(chart?.name ?? "");
  const [rowCount, setRowCount] = useState(String(chart?.row_count ?? ""));
  const [columnCount, setColumnCount] = useState(
    String(chart?.column_count ?? ""),
  );
  const [seats, setSeats] = useState(() =>
    (chart?.assignments ?? []).map(({ student_id, row, column }) => ({
      student_id,
      row,
      column,
    })),
  );
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const rows = Number(rowCount);
  const columns = Number(columnCount);
  const validSize =
    Number.isInteger(rows) &&
    Number.isInteger(columns) &&
    rows >= 1 &&
    columns >= 1 &&
    rows <= DIMENSION_MAX &&
    columns <= DIMENSION_MAX &&
    rows * columns <= SEATS_MAX;
  const outsideSeats = seats.filter(
    (seat) => seat.row > rows || seat.column > columns,
  );
  const studentNames = new Map(
    students.map((student) => [student.student_id, student.fullname]),
  );
  const seatAt = (row, column) =>
    seats.find((seat) => seat.row === row && seat.column === column);
  const selectedSeat = selected && seatAt(selected.row, selected.column);

  // Put a student in the selected seat ("" empties it).  A student who
  // already sits elsewhere moves here.
  function assignStudent(value) {
    const { row, column } = selected;
    const studentId = Number(value);
    setSeats((previous) => {
      const remaining = previous.filter(
        (seat) =>
          !(seat.row === row && seat.column === column) &&
          seat.student_id !== studentId,
      );
      return value === ""
        ? remaining
        : [...remaining, { student_id: studentId, row, column }];
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave({
        name,
        row_count: rows,
        column_count: columns,
        assignments: seats,
      });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  function renderSeat(row, column) {
    const seat = seatAt(row, column);
    const isSelected = selected?.row === row && selected?.column === column;
    const studentName = seat && studentNames.get(seat.student_id);
    const classes = ["classroom-seat", "classroom-editable-seat"];
    if (!seat) classes.push("classroom-seat-empty");
    if (isSelected) classes.push("classroom-seat-selected");
    return (
      <button
        type="button"
        key={`${row}-${column}`}
        className={classes.join(" ")}
        onClick={() => setSelected({ row, column })}
        aria-pressed={isSelected}
        aria-label={`Row ${row}, column ${column}: ${studentName ?? "Empty"}`}
        disabled={saving}
      >
        <span className="classroom-seat-position">
          R{row} · C{column}
        </span>
        {seat && <Users size={17} />}
        <span className="classroom-seat-student">
          {studentName ?? "+ Assign"}
        </span>
      </button>
    );
  }

  return (
    <Modal
      title={chart ? "Edit Seating Chart" : "Create Seating Chart"}
      onClose={onClose}
      busy={saving}
      className="classroom-chart-editor-modal"
    >
      <form className="classroom-editor-form" onSubmit={handleSubmit}>
        <label>
          Chart Name
          <input
            required
            maxLength={200}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={saving}
          />
        </label>

        <div className="classroom-form-columns">
          <label>
            Rows
            <input
              type="number"
              min="1"
              max={DIMENSION_MAX}
              required
              placeholder="e.g. 5"
              value={rowCount}
              onChange={(event) => setRowCount(event.target.value)}
              disabled={saving}
            />
          </label>
          <label>
            Columns
            <input
              type="number"
              min="1"
              max={DIMENSION_MAX}
              required
              placeholder="e.g. 6"
              value={columnCount}
              onChange={(event) => setColumnCount(event.target.value)}
              disabled={saving}
            />
          </label>
        </div>

        {!validSize && (
          <p className="classroom-editor-hint">
            Use 1–{DIMENSION_MAX} rows and columns, with at most {SEATS_MAX}{" "}
            seats, to see the grid.
          </p>
        )}

        {validSize && (
          <>
            <div className="classroom-chart-editor-heading">
              <h3>Seat Layout</h3>
              <span>
                {rows} × {columns} · {seats.length} assigned
              </span>
            </div>
            <p className="classroom-editor-hint">
              Click a seat to assign or remove a student. Choosing a student who
              already has a seat moves them.
            </p>

            {selected && selected.row <= rows && selected.column <= columns && (
              <div className="classroom-seat-picker">
                <div>
                  <h3>
                    Row {selected.row}, Column {selected.column}
                  </h3>
                  <p>
                    All students are available, including those already seated.
                  </p>
                </div>
                <label>
                  Student
                  <select
                    value={selectedSeat?.student_id ?? ""}
                    onChange={(event) => assignStudent(event.target.value)}
                    disabled={saving}
                  >
                    <option value="">Empty seat</option>
                    {students.map((student) => (
                      <option
                        key={student.student_id}
                        value={student.student_id}
                      >
                        {student.fullname}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="classroom-secondary-button"
                  onClick={() => setSelected(null)}
                >
                  Done
                </button>
              </div>
            )}

            <div className="classroom-seating-scroll classroom-chart-editor-scroll">
              <SeatGrid
                rowCount={rows}
                columnCount={columns}
                seats={seats}
                renderSeat={renderSeat}
              />
            </div>

            {outsideSeats.length > 0 && (
              <div className="classroom-chart-resize-warning">
                <p>
                  {outsideSeats.length} seated student(s) fall outside this
                  grid. Restore the size or clear those seats.
                </p>
                <button
                  type="button"
                  className="classroom-danger-button"
                  onClick={() =>
                    setSeats((previous) =>
                      previous.filter(
                        (seat) => seat.row <= rows && seat.column <= columns,
                      ),
                    )
                  }
                >
                  <Trash2 size={15} /> Clear Outside Seats
                </button>
              </div>
            )}
          </>
        )}

        {error && (
          <p className="classroom-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="classroom-modal-actions">
          <button
            type="button"
            className="classroom-secondary-button"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="classroom-primary-button"
            disabled={saving || !validSize || outsideSeats.length > 0}
          >
            {saving ? "Saving..." : chart ? "Save Changes" : "Save Chart"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
