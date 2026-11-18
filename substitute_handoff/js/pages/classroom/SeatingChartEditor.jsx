import { useState } from "react";
import { Eraser, Trash2 } from "lucide-react";

import Dialog from "../../components/Dialog.jsx";
import SeatGrid from "./SeatGrid.jsx";

const DIMENSION_MAX = 100;
const SEATS_MAX = 1000;

// Create or edit a seating chart.  chart is null when creating.
// Pick a seat, then pick a student; a student who already has a seat moves.
// onSave({name, row_count, column_count, assignments}) saves all seats.
export default function SeatingChartEditor({
  chart,
  students,
  onClose,
  onSave,
}) {
  const [name, setName] = useState(chart?.name ?? "");
  const [rowCount, setRowCount] = useState(String(chart?.row_count ?? 5));
  const [columnCount, setColumnCount] = useState(
    String(chart?.column_count ?? 6),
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
  const names = new Map(
    students.map((student) => [student.student_id, student.fullname]),
  );
  const seatAt = (row, column) =>
    seats.find((seat) => seat.row === row && seat.column === column);
  const seatOf = (studentId) =>
    seats.find((seat) => seat.student_id === studentId);
  const selectedSeat =
    selected && validSize && selected.row <= rows && selected.column <= columns
      ? selected
      : null;
  const occupant =
    selectedSeat && seatAt(selectedSeat.row, selectedSeat.column);
  const ordered = [
    ...students.filter((student) => !seatOf(student.student_id)),
    ...students.filter((student) => seatOf(student.student_id)),
  ];

  function place(studentId) {
    const { row, column } = selectedSeat;
    setSeats((previous) => [
      ...previous.filter(
        (seat) =>
          !(seat.row === row && seat.column === column) &&
          seat.student_id !== studentId,
      ),
      { student_id: studentId, row, column },
    ]);
  }

  function clearSeat() {
    const { row, column } = selectedSeat;
    setSeats((previous) =>
      previous.filter((seat) => !(seat.row === row && seat.column === column)),
    );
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
    const isSelected =
      selectedSeat?.row === row && selectedSeat?.column === column;
    const studentName = seat && names.get(seat.student_id);
    const classes = ["seat", "seat--editable"];
    if (!seat) classes.push("seat--empty");
    if (isSelected) classes.push("seat--selected");
    return (
      <button
        type="button"
        key={`${row}-${column}`}
        className={classes.join(" ")}
        onClick={() => setSelected({ row, column })}
        aria-pressed={isSelected}
        aria-label={`Row ${row}, seat ${column}: ${studentName ?? "empty"}`}
        disabled={saving}
      >
        <span className="seat-position">
          {row}·{column}
        </span>
        <span className="seat-name">{studentName ?? "Empty"}</span>
      </button>
    );
  }

  return (
    <Dialog
      title={chart ? "Edit seating chart" : "New seating chart"}
      description="Choose a seat, then the student who sits there."
      size="wide"
      onClose={onClose}
      busy={saving}
      onSubmit={handleSubmit}
      footer={
        <>
          <span className="muted dialog-footer-start">
            {validSize
              ? `${seats.length} of ${students.length} students seated`
              : ""}
          </span>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={saving || !validSize || outsideSeats.length > 0}
          >
            {saving ? "Saving…" : chart ? "Save changes" : "Create chart"}
          </button>
        </>
      }
    >
      <div className="form-row chart-fields">
        <div className="field">
          <label className="field-label" htmlFor="chart-name">
            Chart name
          </label>
          <input
            id="chart-name"
            className="input"
            required
            maxLength={200}
            placeholder="e.g., Fall seating"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={saving}
          />
        </div>
        <div className="form-row">
          <div className="field">
            <label className="field-label" htmlFor="chart-rows">
              Rows
            </label>
            <input
              id="chart-rows"
              className="input"
              type="number"
              min="1"
              max={DIMENSION_MAX}
              required
              value={rowCount}
              onChange={(event) => setRowCount(event.target.value)}
              disabled={saving}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="chart-columns">
              Seats per row
            </label>
            <input
              id="chart-columns"
              className="input"
              type="number"
              min="1"
              max={DIMENSION_MAX}
              required
              value={columnCount}
              onChange={(event) => setColumnCount(event.target.value)}
              disabled={saving}
            />
          </div>
        </div>
      </div>

      {!validSize ? (
        <p className="field-error">
          Use 1–{DIMENSION_MAX} rows and seats per row, with at most {SEATS_MAX}{" "}
          seats.
        </p>
      ) : (
        <div className="seat-editor">
          <div className="seat-editor-room">
            <SeatGrid
              rowCount={rows}
              columnCount={columns}
              seats={seats}
              renderSeat={renderSeat}
            />
          </div>
          <aside className="seat-editor-side" aria-live="polite">
            {!selectedSeat ? (
              <p className="muted">Select a seat to place a student.</p>
            ) : (
              <>
                <div className="seat-editor-heading">
                  <span className="eyebrow">
                    Row {selectedSeat.row} · Seat {selectedSeat.column}
                  </span>
                  <strong>
                    {occupant ? names.get(occupant.student_id) : "Empty seat"}
                  </strong>
                </div>
                {occupant && (
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={clearSeat}
                  >
                    <Eraser size={14} /> Clear seat
                  </button>
                )}
                <ul className="student-picker" aria-label="Students">
                  {ordered.map((student) => {
                    const seat = seatOf(student.student_id);
                    const here = occupant?.student_id === student.student_id;
                    return (
                      <li key={student.student_id}>
                        <button
                          type="button"
                          className={
                            here
                              ? "picker-item picker-item--here"
                              : "picker-item"
                          }
                          onClick={() => place(student.student_id)}
                          disabled={here}
                        >
                          <span>{student.fullname}</span>
                          <span className="muted">
                            {here
                              ? "Here"
                              : seat
                                ? `Moves from ${seat.row}·${seat.column}`
                                : "Unseated"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {students.length === 0 && (
                  <p className="muted">Add students to the roster first.</p>
                )}
              </>
            )}
          </aside>
        </div>
      )}

      {validSize && outsideSeats.length > 0 && (
        <div className="notice notice--error chart-outside">
          <div className="notice-body">
            {outsideSeats.length} seated{" "}
            {outsideSeats.length === 1 ? "student is" : "students are"} outside
            this size. Make the room bigger or clear those seats.
          </div>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() =>
              setSeats((previous) =>
                previous.filter(
                  (seat) => seat.row <= rows && seat.column <= columns,
                ),
              )
            }
          >
            <Trash2 size={14} /> Clear them
          </button>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}
