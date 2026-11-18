import { LayoutGrid } from "lucide-react";

import { EmptyState, ItemActions, SectionHeading } from "./ContentSections.jsx";
import SeatGrid from "./SeatGrid.jsx";

// Read view of the class's seating charts with a chart picker.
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
      <SectionHeading
        title="Seating Charts"
        description="Classroom seating arrangements and student locations."
        canEdit={canEdit}
        addLabel="Create Seating Chart"
        onAdd={onAdd}
      />
      {!chart ? (
        <EmptyState
          icon={LayoutGrid}
          title="No seating charts available"
          text="Seating charts will appear here when created."
        />
      ) : (
        <div className="classroom-seating-container">
          <div className="classroom-chart-selector">
            <label htmlFor="classroom-chart-select">Select Seating Chart</label>
            <select
              id="classroom-chart-select"
              value={chart.seating_chart_id}
              onChange={(event) => onSelect(Number(event.target.value))}
            >
              {charts.map((item) => (
                <option
                  key={item.seating_chart_id}
                  value={item.seating_chart_id}
                >
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="classroom-chart-title-row">
            <h3 className="classroom-chart-title">{chart.name}</h3>
            {canEdit && (
              <ItemActions
                onEdit={() => onEdit(chart)}
                onDelete={() => onDelete(chart)}
              />
            )}
          </div>
          <div className="classroom-seating-scroll">
            <div className="classroom-chart-editor-heading">
              <span>
                {chart.row_count} rows × {chart.column_count} columns
              </span>
              <span>{chart.assignments.length} students seated</span>
            </div>
            <SeatGrid
              rowCount={chart.row_count}
              columnCount={chart.column_count}
              seats={chart.assignments}
            />
          </div>
        </div>
      )}
    </>
  );
}
