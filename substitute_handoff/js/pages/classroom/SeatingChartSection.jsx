import { LayoutGrid } from "lucide-react";

import { EmptyState } from "../../components/Feedback.jsx";
import { AddButton, ItemActions, SectionHeader } from "./ContentSections.jsx";
import SeatGrid from "./SeatGrid.jsx";

// Read view of the class's seating charts, with a chart picker.
export default function SeatingChartSection({
  charts,
  selectedChartId,
  onSelect,
  canEdit,
  onAdd,
  onEdit,
  onDelete,
}) {
  const chart =
    charts.find((item) => item.seating_chart_id === selectedChartId) ??
    charts[0];

  return (
    <>
      <SectionHeader
        title="Seating"
        description="Where each student sits. The board is at the front."
        action={canEdit && <AddButton label="New chart" onClick={onAdd} />}
      />
      {!chart ? (
        <EmptyState icon={LayoutGrid} title="No seating charts yet">
          {canEdit
            ? "Create a chart and place students in their seats."
            : "The teacher hasn't made a seating chart."}
        </EmptyState>
      ) : (
        <>
          <div className="chart-bar">
            {charts.length > 1 ? (
              <div className="chips" role="group" aria-label="Seating charts">
                {charts.map((item) => (
                  <button
                    type="button"
                    key={item.seating_chart_id}
                    className="chip"
                    aria-pressed={
                      item.seating_chart_id === chart.seating_chart_id
                    }
                    onClick={() => onSelect(item.seating_chart_id)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            ) : (
              <h3 className="chart-name">{chart.name}</h3>
            )}
            <span className="muted chart-size">
              {chart.row_count} × {chart.column_count} ·{" "}
              {chart.assignments.length} seated
            </span>
            {canEdit && (
              <ItemActions
                name={chart.name}
                onEdit={() => onEdit(chart)}
                onDelete={() => onDelete(chart)}
              />
            )}
          </div>
          <SeatGrid
            rowCount={chart.row_count}
            columnCount={chart.column_count}
            seats={chart.assignments}
          />
        </>
      )}
    </>
  );
}
