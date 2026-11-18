import { Users } from "lucide-react";

// Draws a rows x columns seating grid with the board at the front.
// renderSeat(row, column) returns the element for one seat; it defaults to a
// read-only seat that shows the seated student's name.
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
          className={
            seat ? "classroom-seat" : "classroom-seat classroom-seat-empty"
          }
          title={`Row ${row}, Column ${column}`}
        >
          <span className="classroom-seat-position">
            R{row} · C{column}
          </span>
          {seat ? (
            <>
              <Users size={17} />
              <span className="classroom-seat-student">
                {seat.student_name}
              </span>
            </>
          ) : (
            <span>Empty</span>
          )}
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
    <>
      <div
        className="classroom-seating-grid"
        style={{
          gridTemplateColumns: `repeat(${columnCount}, minmax(110px, 1fr))`,
        }}
      >
        {cells}
      </div>
      <div className="classroom-board">FRONT OF CLASSROOM</div>
    </>
  );
}
