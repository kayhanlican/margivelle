// A rows x columns seating grid with the board at the front (bottom).
// renderSeat(row, column) returns one seat; the default is a read-only seat
// showing the student's name.
export default function SeatGrid({ rowCount, columnCount, seats, renderSeat }) {
  const seatAt = new Map(
    seats.map((seat) => [`${seat.row}-${seat.column}`, seat]),
  );
  const draw =
    renderSeat ??
    ((row, column) => {
      const seat = seatAt.get(`${row}-${column}`);
      return (
        <div
          key={`${row}-${column}`}
          className={seat ? "seat" : "seat seat--empty"}
          title={`Row ${row}, seat ${column}`}
        >
          <span className="seat-position">
            {row}·{column}
          </span>
          <span className="seat-name">
            {seat ? seat.student_name : "Empty"}
          </span>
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
