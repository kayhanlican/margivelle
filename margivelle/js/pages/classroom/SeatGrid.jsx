import { HeartHandshake } from "lucide-react";

// A rows x columns seating grid with the board at the front (bottom).
// renderSeat(row, column) returns one seat; the default is a read-only seat
// showing the student's name, marked if support has the student (they
// need support; the title names how).  With onSeatClick(studentId), a
// seated student's seat is a button that opens their details.
export default function SeatGrid({
  rowCount,
  columnCount,
  seats,
  renderSeat,
  support = new Map(),
  onSeatClick,
}) {
  const seatAt = new Map(
    seats.map((seat) => [`${seat.row}-${seat.column}`, seat]),
  );
  const draw =
    renderSeat ??
    ((row, column) => {
      const seat = seatAt.get(`${row}-${column}`);
      const needs = seat ? support.get(seat.student_id) : undefined;
      let className = seat ? "seat" : "seat seat--empty";
      if (needs) className += " seat--support";
      const content = (
        <>
          <span className="seat-position">
            {row}·{column}
            {needs && (
              <HeartHandshake
                className="support-mark"
                size={13}
                aria-label="Needs support"
              />
            )}
          </span>
          <span className="seat-name">
            {seat ? seat.student_name : "Empty"}
          </span>
        </>
      );
      const title = needs
        ? `Row ${row}, seat ${column}. Needs support: ${needs}`
        : `Row ${row}, seat ${column}`;
      if (seat && onSeatClick) {
        return (
          <button
            type="button"
            key={`${row}-${column}`}
            className={`${className} seat--button`}
            title={title}
            onClick={() => onSeatClick(seat.student_id)}
            data-cy={needs ? "support-seat" : "seat"}
          >
            {content}
          </button>
        );
      }
      return (
        <div
          key={`${row}-${column}`}
          className={className}
          title={title}
          data-cy={needs ? "support-seat" : undefined}
        >
          {content}
        </div>
      );
    });

  const cells = [];
  for (let row = 1; row <= rowCount; row += 1) {
    for (let column = 1; column <= columnCount; column += 1) {
      cells.push(draw(row, column));
    }
  }

  return (
    <div className="room">
      <div
        className="room-grid"
        style={{
          gridTemplateColumns: `repeat(${columnCount}, minmax(96px, 150px))`,
        }}
      >
        {cells}
      </div>
      <div className="room-front">Front of room</div>
    </div>
  );
}
