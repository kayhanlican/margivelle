import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Clock3,
  GraduationCap,
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  School,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";

const TABS = [
  { id: "overview", label: "Overview", icon: School },
  { id: "lesson-plans", label: "Lesson Plans", icon: BookOpen },
  { id: "notes", label: "Classroom Notes", icon: ClipboardList },
  { id: "students", label: "Students", icon: Users },
  { id: "seating", label: "Seating Charts", icon: LayoutGrid },
];

const RESOURCE_PATHS = {
  lesson: { path: "lesson-plans", id: "lesson_plan_id" },
  note: { path: "notes", id: "note_id" },
  student: { path: "students", id: "student_id" },
  chart: { path: "seating-charts", id: "seating_chart_id" },
};

const EDITOR_TITLES = {
  classroom: "Classroom Settings",
  lesson: "Lesson Plan",
  note: "Classroom Note",
  student: "Student",
  chart: "Seating Chart",
};

async function classroomRequest(url, method = "GET", body) {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || `Request failed (${response.status}).`);
  }
  return result;
}

function formatDate(value) {
  if (!value) return "No date";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function chartDimensions(chart) {
  const assignments = chart?.assignments ?? [];
  const assignedRows = Math.max(1, ...assignments.map((seat) => seat.row));
  const assignedColumns = Math.max(
    1,
    ...assignments.map((seat) => seat.column),
  );
  return {
    rows: chart?.row_count ?? assignedRows,
    columns: chart?.column_count ?? assignedColumns,
  };
}

function SeatingChart({ chart }) {
  const { rows, columns } = chartDimensions(chart);
  const seats = new Map(
    (chart.assignments ?? []).map((seat) => [
      `${seat.row}-${seat.column}`,
      seat,
    ]),
  );

  return (
    <div className="classroom-seating-scroll">
      <div className="classroom-chart-editor-heading">
        <span>
          {rows} rows × {columns} columns
        </span>
        <span>{chart.assignments?.length ?? 0} students seated</span>
      </div>
      <div
        className="classroom-seating-grid"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(110px, 1fr))`,
        }}
      >
        {Array.from({ length: rows * columns }, (_, index) => {
          const row = Math.floor(index / columns) + 1;
          const column = (index % columns) + 1;
          const seat = seats.get(`${row}-${column}`);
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
        })}
      </div>
      <div className="classroom-board">FRONT OF CLASSROOM</div>
    </div>
  );
}

function initialEditorValues(kind, item) {
  switch (kind) {
    case "classroom":
      return {
        name: item?.name ?? "",
        period: item?.period == null ? "" : String(item.period),
        room: item?.room ?? "",
      };
    case "lesson":
      return {
        title: item?.title ?? "",
        content: item?.content ?? "",
        lesson_date: item?.lesson_date ?? "",
      };
    case "note":
      return { title: item?.title ?? "", content: item?.content ?? "" };
    case "student":
      return {
        fullname: item?.fullname ?? "",
        studentMode: "new",
        student_id: "",
      };
    default:
      return {};
  }
}

function ClassroomEditor({ editor, onClose, onSave }) {
  const { kind, item } = editor;
  const editing = Boolean(item);
  const [values, setValues] = useState(() => initialEditorValues(kind, item));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  function setField(field, value) {
    setValues((previous) => ({ ...previous, [field]: value }));
  }

  function buildPayload() {
    switch (kind) {
      case "classroom":
        return {
          name: values.name,
          period: values.period.trim() === "" ? null : Number(values.period),
          room: values.room.trim() || null,
        };
      case "lesson":
        return {
          title: values.title,
          content: values.content,
          lesson_date: values.lesson_date,
        };
      case "note":
        return { title: values.title, content: values.content };
      case "student":
        if (!editing && values.studentMode === "existing") {
          return { student_id: Number(values.student_id) };
        }
        return { fullname: values.fullname };
      default:
        return {};
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(editor, buildPayload());
    } catch (err) {
      setError(err.message || "Unable to save changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="classroom-modal-backdrop" role="presentation">
      <section
        className="classroom-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="classroom-editor-title"
      >
        <div className="classroom-modal-header">
          <h2 id="classroom-editor-title">
            {kind === "classroom"
              ? EDITOR_TITLES[kind]
              : `${editing ? "Edit" : "Add"} ${EDITOR_TITLES[kind]}`}
          </h2>
          <button
            type="button"
            className="classroom-icon-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close editor"
          >
            <X size={20} />
          </button>
        </div>

        <form className="classroom-editor-form" onSubmit={handleSubmit}>
          {kind === "classroom" && (
            <>
              <label>
                Class Name
                <input
                  required
                  maxLength={200}
                  value={values.name}
                  onChange={(event) => setField("name", event.target.value)}
                />
              </label>
              <div className="classroom-form-columns">
                <label>
                  Period
                  <input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="Optional"
                    value={values.period}
                    onChange={(event) => setField("period", event.target.value)}
                  />
                </label>
                <label>
                  Room
                  <input
                    maxLength={200}
                    placeholder="Optional"
                    value={values.room}
                    onChange={(event) => setField("room", event.target.value)}
                  />
                </label>
              </div>
            </>
          )}

          {(kind === "lesson" || kind === "note") && (
            <>
              <label>
                Title
                <input
                  required
                  maxLength={200}
                  value={values.title}
                  onChange={(event) => setField("title", event.target.value)}
                />
              </label>
              {kind === "lesson" && (
                <label>
                  Lesson Date
                  <input
                    type="date"
                    required
                    value={values.lesson_date}
                    onChange={(event) =>
                      setField("lesson_date", event.target.value)
                    }
                  />
                </label>
              )}
              <label>
                Content
                <textarea
                  required
                  rows={7}
                  maxLength={10000}
                  value={values.content}
                  onChange={(event) => setField("content", event.target.value)}
                />
              </label>
            </>
          )}

          {kind === "student" && (
            <>
              {!editing && (
                <label>
                  Add Student By
                  <select
                    value={values.studentMode}
                    onChange={(event) =>
                      setField("studentMode", event.target.value)
                    }
                  >
                    <option value="new">Create a new student</option>
                    <option value="existing">
                      Enroll an existing student ID
                    </option>
                  </select>
                </label>
              )}
              {!editing && values.studentMode === "existing" ? (
                <label>
                  Existing Student ID (same school)
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={values.student_id}
                    onChange={(event) =>
                      setField("student_id", event.target.value)
                    }
                  />
                </label>
              ) : (
                <label>
                  Student Name
                  <input
                    required
                    maxLength={200}
                    value={values.fullname}
                    onChange={(event) =>
                      setField("fullname", event.target.value)
                    }
                  />
                </label>
              )}
              {editing && (
                <p className="classroom-editor-hint">
                  Changing this name also changes it in other classrooms where
                  the same student is enrolled.
                </p>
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
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function SeatingChartEditor({ editor, students, onClose, onSave }) {
  const { item } = editor;
  const editing = Boolean(item);
  const dimensions = chartDimensions(item);
  const [name, setName] = useState(item?.name ?? "");
  const [rowCount, setRowCount] = useState(
    editing ? String(dimensions.rows) : "",
  );
  const [columnCount, setColumnCount] = useState(
    editing ? String(dimensions.columns) : "",
  );
  const [gridReady, setGridReady] = useState(editing);
  const [assignments, setAssignments] = useState(() =>
    (item?.assignments ?? []).map(({ student_id, row, column }) => ({
      student_id,
      row,
      column,
    })),
  );
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, saving]);

  const rows = Number(rowCount);
  const columns = Number(columnCount);
  const validDimensions =
    rowCount.trim() !== "" &&
    columnCount.trim() !== "" &&
    Number.isInteger(rows) &&
    Number.isInteger(columns) &&
    rows >= 1 &&
    columns >= 1 &&
    rows <= 100 &&
    columns <= 100 &&
    rows * columns <= 1000;

  const outsideSeats = validDimensions
    ? assignments.filter((seat) => seat.row > rows || seat.column > columns)
    : [];
  const studentNames = new Map(
    students.map((student) => [student.student_id, student.fullname]),
  );
  const seatMap = new Map(
    assignments.map((seat) => [`${seat.row}-${seat.column}`, seat]),
  );
  const selectedAssignment = selectedSeat
    ? seatMap.get(`${selectedSeat.row}-${selectedSeat.column}`)
    : null;

  function createGrid() {
    setError("");
    if (!name.trim()) {
      setError("Enter a chart name before creating the grid.");
      return;
    }
    if (!validDimensions) {
      setError("Use 1–100 rows and columns, with no more than 1000 seats.");
      return;
    }
    setGridReady(true);
    setSelectedSeat(null);
  }

  function assignStudent(studentId) {
    if (!selectedSeat) return;
    const { row, column } = selectedSeat;
    const id = Number(studentId);
    setAssignments((previous) => {
      // Remove whoever occupied the clicked seat and the student's old seat.
      const remaining = previous.filter(
        (seat) =>
          !(seat.row === row && seat.column === column) &&
          (studentId === "" || seat.student_id !== id),
      );
      return studentId === ""
        ? remaining
        : [...remaining, { student_id: id, row, column }];
    });
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!gridReady || !validDimensions) {
      setError("Create a valid seating grid before saving.");
      return;
    }
    if (outsideSeats.length > 0) {
      setError(
        "Some students are outside the resized grid. Restore the dimensions or clear those assignments.",
      );
      return;
    }
    setSaving(true);
    try {
      await onSave(editor, {
        name: name.trim(),
        row_count: rows,
        column_count: columns,
        assignments,
      });
    } catch (err) {
      setError(err.message || "Unable to save seating chart.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="classroom-modal-backdrop" role="presentation">
      <section
        className="classroom-modal classroom-chart-editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="classroom-chart-editor-title"
      >
        <div className="classroom-modal-header">
          <h2 id="classroom-chart-editor-title">
            {editing ? "Edit Seating Chart" : "Create Seating Chart"}
          </h2>
          <button
            type="button"
            className="classroom-icon-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close editor"
          >
            <X size={20} />
          </button>
        </div>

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
                max="100"
                step="1"
                required
                placeholder="e.g. 8"
                value={rowCount}
                onChange={(event) => {
                  setRowCount(event.target.value);
                  setSelectedSeat(null);
                }}
                disabled={saving}
              />
            </label>
            <label>
              Columns
              <input
                type="number"
                min="1"
                max="100"
                step="1"
                required
                placeholder="e.g. 3"
                value={columnCount}
                onChange={(event) => {
                  setColumnCount(event.target.value);
                  setSelectedSeat(null);
                }}
                disabled={saving}
              />
            </label>
          </div>

          {!gridReady ? (
            <div className="classroom-chart-setup">
              <LayoutGrid size={34} />
              <h3>Choose your classroom layout</h3>
              <p>
                Enter the number of rows and columns, then create the empty
                grid. You can assign students before saving it.
              </p>
              <button
                type="button"
                className="classroom-primary-button"
                onClick={createGrid}
                disabled={saving}
              >
                <Plus size={17} /> Create Grid
              </button>
            </div>
          ) : (
            <>
              <div className="classroom-chart-editor-heading">
                <h3>Seat Layout</h3>
                <span>
                  {validDimensions
                    ? `${rows} × ${columns}`
                    : "Invalid dimensions"}
                  {` · ${assignments.length} assigned`}
                </span>
              </div>
              <p className="classroom-editor-hint">
                Click a seat to assign or remove a student. Selecting a student
                who already has a seat moves them here automatically.
              </p>

              {selectedSeat && validDimensions && (
                <div className="classroom-seat-picker">
                  <div>
                    <h3>
                      Row {selectedSeat.row}, Column {selectedSeat.column}
                    </h3>
                    <p>
                      All enrolled students are available, including those
                      already seated.
                    </p>
                  </div>
                  <label>
                    Student
                    <select
                      value={selectedAssignment?.student_id ?? ""}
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
                    onClick={() => setSelectedSeat(null)}
                    disabled={saving}
                  >
                    Done
                  </button>
                </div>
              )}

              {validDimensions && (
                <div className="classroom-seating-scroll classroom-chart-editor-scroll">
                  <div
                    className="classroom-seating-grid"
                    style={{
                      gridTemplateColumns: `repeat(${columns}, minmax(110px, 1fr))`,
                    }}
                  >
                    {Array.from({ length: rows * columns }, (_, index) => {
                      const row = Math.floor(index / columns) + 1;
                      const column = (index % columns) + 1;
                      const seat = seatMap.get(`${row}-${column}`);
                      const selected =
                        selectedSeat?.row === row &&
                        selectedSeat?.column === column;
                      return (
                        <button
                          type="button"
                          key={`${row}-${column}`}
                          className={[
                            "classroom-seat",
                            "classroom-editable-seat",
                            seat ? "" : "classroom-seat-empty",
                            selected ? "classroom-seat-selected" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          onClick={() => setSelectedSeat({ row, column })}
                          aria-pressed={selected}
                          aria-label={`Row ${row}, column ${column}: ${
                            seat
                              ? (studentNames.get(seat.student_id) ??
                                "Unknown student")
                              : "Empty"
                          }`}
                          disabled={saving}
                        >
                          <span className="classroom-seat-position">
                            R{row} · C{column}
                          </span>
                          {seat ? (
                            <>
                              <Users size={17} />
                              <span className="classroom-seat-student">
                                {studentNames.get(seat.student_id) ??
                                  "Unknown student"}
                              </span>
                            </>
                          ) : (
                            <span className="classroom-seat-student">
                              + Assign
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="classroom-board">FRONT OF CLASSROOM</div>
                </div>
              )}

              {outsideSeats.length > 0 && validDimensions && (
                <div className="classroom-chart-resize-warning">
                  <p>
                    {outsideSeats.length} assignment(s) fall outside this grid.
                    Restore the previous size, or remove those assignments.
                  </p>
                  <button
                    type="button"
                    className="classroom-danger-button"
                    onClick={() => {
                      setAssignments((previous) =>
                        previous.filter(
                          (seat) => seat.row <= rows && seat.column <= columns,
                        ),
                      );
                      setError("");
                    }}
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
            {gridReady && (
              <button
                type="submit"
                className="classroom-primary-button"
                disabled={saving || !validDimensions || outsideSeats.length > 0}
              >
                {saving ? "Saving..." : editing ? "Save Changes" : "Save Chart"}
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}

function DeleteConfirmation({
  kind,
  item,
  deleting,
  error,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape" && !deleting) onCancel();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [deleting, onCancel]);

  const titles = {
    lesson: "Delete lesson plan?",
    note: "Delete classroom note?",
    student: "Remove student?",
    chart: "Delete seating chart?",
  };
  const itemName =
    kind === "student" ? item.fullname : (item.title ?? item.name);
  const message =
    kind === "student"
      ? `Are you sure you want to remove ${itemName} from this classroom? The student will remain in the school's records.`
      : `Are you sure you want to delete “${itemName}”? This action cannot be undone.`;

  return (
    <div className="classroom-modal-backdrop" role="presentation">
      <section
        className="classroom-modal classroom-confirm-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="classroom-confirm-title"
        aria-describedby="classroom-confirm-description"
      >
        <div className="classroom-confirm-icon" aria-hidden="true">
          <Trash2 size={23} />
        </div>
        <h2 id="classroom-confirm-title">{titles[kind]}</h2>
        <p id="classroom-confirm-description">{message}</p>
        {error && (
          <p className="classroom-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="classroom-confirm-actions">
          <button
            type="button"
            className="classroom-secondary-button"
            onClick={onCancel}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="classroom-confirm-delete-button"
            onClick={onConfirm}
            disabled={deleting}
          >
            <Trash2 size={16} />
            {deleting
              ? "Deleting..."
              : kind === "student"
                ? "Remove Student"
                : "Delete"}
          </button>
        </div>
      </section>
    </div>
  );
}

function SectionHeading({ title, description, canEdit, onAdd, addLabel }) {
  return (
    <div className="classroom-section-heading classroom-heading-with-actions">
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {canEdit && (
        <button
          type="button"
          className="classroom-primary-button"
          onClick={onAdd}
        >
          <Plus size={17} /> {addLabel}
        </button>
      )}
    </div>
  );
}

function ItemActions({ onEdit, onDelete }) {
  return (
    <div className="classroom-inline-actions">
      <button
        type="button"
        className="classroom-action-button"
        onClick={onEdit}
      >
        <Pencil size={15} /> Edit
      </button>
      <button
        type="button"
        className="classroom-danger-button"
        onClick={onDelete}
      >
        <Trash2 size={15} /> Delete
      </button>
    </div>
  );
}

export default function ClassroomPage() {
  const navigate = useNavigate();
  const { classUuid } = useParams();
  const baseUrl = `/api/v1/classes/${encodeURIComponent(classUuid)}`;

  const [classroomData, setClassroomData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedChartId, setSelectedChartId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [editor, setEditor] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadClassroom() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(baseUrl, {
          signal: controller.signal,
          credentials: "same-origin",
        });

        if (response.status === 401) {
          navigate("/login", { replace: true });
          return;
        }
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load classroom information.",
          );
        }
        if (!controller.signal.aborted) {
          setClassroomData(data);
          setSelectedChartId((previous) =>
            data.seating_charts?.some(
              (chart) => chart.seating_chart_id === previous,
            )
              ? previous
              : (data.seating_charts?.[0]?.seating_chart_id ?? null),
          );
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Unable to load classroom.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadClassroom();
    return () => controller.abort();
  }, [baseUrl, navigate, refreshKey]);

  function refresh() {
    setRefreshKey((previous) => previous + 1);
  }

  function openEditor(kind, item = null) {
    setActionError("");
    setEditor({ kind, item });
  }

  async function saveEditor(currentEditor, payload) {
    const { kind, item } = currentEditor;
    let url = baseUrl;
    let method = "PATCH";

    if (kind !== "classroom") {
      const resource = RESOURCE_PATHS[kind];
      url += `/${resource.path}`;
      if (item) {
        url += `/${item[resource.id]}`;
      } else {
        method = "POST";
      }
    }

    const result = await classroomRequest(url, method, payload);
    if (kind === "chart" && !item && result.seating_chart_id != null) {
      setSelectedChartId(result.seating_chart_id);
    }
    setEditor(null);
    setActionError("");
    refresh();
  }

  function deleteItem(kind, item) {
    setDeleteError("");
    setPendingDelete({ kind, item });
  }

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;

    const { kind, item } = pendingDelete;
    const resource = RESOURCE_PATHS[kind];
    setDeleting(true);
    setDeleteError("");
    setActionError("");
    try {
      await classroomRequest(
        `${baseUrl}/${resource.path}/${item[resource.id]}`,
        "DELETE",
      );
      setPendingDelete(null);
      refresh();
    } catch (err) {
      setDeleteError(err.message || "Unable to delete item.");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="classroom-page">
        <div className="classroom-loading">
          <RefreshCw size={30} className="classroom-spin" />
          <h2>Loading classroom...</h2>
          <p>Preparing your classroom information.</p>
        </div>
      </div>
    );
  }

  if (error || !classroomData) {
    return (
      <div className="classroom-page">
        <div className="classroom-loading">
          <School size={36} />
          <h2>Unable to open classroom</h2>
          <p>{error || "Classroom information is unavailable."}</p>
          <button
            type="button"
            className="classroom-primary-button"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft size={18} /> Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const classroom = classroomData.class;
  const students = classroomData.students ?? [];
  const lessonPlans = classroomData.lesson_plans ?? [];
  const notes = classroomData.notes ?? [];
  const seatingCharts = classroomData.seating_charts ?? [];
  const canEdit = classroomData.permissions?.can_edit === true;
  const selectedChart = seatingCharts.find(
    (chart) => chart.seating_chart_id === selectedChartId,
  );

  return (
    <div className="classroom-page">
      <header className="classroom-header">
        <div className="classroom-header-inner">
          <button
            type="button"
            className="classroom-back"
            onClick={() => navigate("/dashboard")}
          >
            <ArrowLeft size={19} /> Back to Dashboard
          </button>
          <div className="classroom-brand">
            <GraduationCap size={25} /> <span>Substitute Handoff</span>
          </div>
        </div>
      </header>

      <main className="classroom-main">
        <section className="classroom-hero">
          <div className="classroom-hero-content">
            <span className="classroom-eyebrow">CLASSROOM WORKSPACE</span>
            <h1>{classroom.name}</h1>
            <div className="classroom-hero-meta">
              <span>
                <School size={17} /> {classroom.school_name}
              </span>
              <span>
                <Clock3 size={17} /> Period {classroom.period ?? "—"}
              </span>
              <span>
                <MapPin size={17} /> {classroom.room || "Room not assigned"}
              </span>
            </div>
          </div>
          <div className="classroom-hero-actions">
            <div className="classroom-permission-badge">
              <ShieldCheck size={17} />
              {canEdit ? "Teacher Access" : "Read-Only Access"}
            </div>
            {canEdit && (
              <button
                type="button"
                className="classroom-action-button"
                onClick={() => openEditor("classroom", classroom)}
              >
                <Pencil size={17} /> Edit Classroom
              </button>
            )}
            <button
              type="button"
              className="classroom-refresh-button"
              onClick={refresh}
            >
              <RefreshCw size={17} /> Refresh
            </button>
          </div>
        </section>

        {actionError && (
          <p className="classroom-form-error" role="alert">
            {actionError}
          </p>
        )}

        <section className="classroom-stats">
          {[
            { label: "Students", count: students.length, icon: Users },
            {
              label: "Lesson Plans",
              count: lessonPlans.length,
              icon: BookOpen,
            },
            {
              label: "Classroom Notes",
              count: notes.length,
              icon: ClipboardList,
            },
            {
              label: "Seating Charts",
              count: seatingCharts.length,
              icon: LayoutGrid,
            },
          ].map(({ label, count, icon: Icon }) => (
            <div className="classroom-stat-card" key={label}>
              <div className="classroom-stat-icon">
                <Icon size={23} />
              </div>
              <span>{label}</span>
              <strong>{count}</strong>
            </div>
          ))}
        </section>

        <nav className="classroom-tabs" aria-label="Classroom sections">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={
                  activeTab === tab.id
                    ? "classroom-tab classroom-tab-active"
                    : "classroom-tab"
                }
                onClick={() => setActiveTab(tab.id)}
                aria-current={activeTab === tab.id ? "page" : undefined}
              >
                <Icon size={18} /> {tab.label}
              </button>
            );
          })}
        </nav>

        {activeTab === "overview" && (
          <section className="classroom-content">
            <div className="classroom-section-heading">
              <h2>Classroom Overview</h2>
              <p>Everything you need to know about this classroom.</p>
            </div>
            <div className="classroom-overview-grid">
              {[
                {
                  id: "lesson-plans",
                  label: "Lesson Plans",
                  count: lessonPlans.length,
                  icon: BookOpen,
                  description:
                    "Review upcoming lessons, activities, and instructions.",
                },
                {
                  id: "notes",
                  label: "Classroom Notes",
                  count: notes.length,
                  icon: ClipboardList,
                  description:
                    "Read classroom routines, expectations, and important information.",
                },
                {
                  id: "students",
                  label: "Student Roster",
                  count: students.length,
                  icon: Users,
                  description: "Find the students enrolled in this classroom.",
                },
                {
                  id: "seating",
                  label: "Seating Charts",
                  count: seatingCharts.length,
                  icon: LayoutGrid,
                  description:
                    "See where students sit and review classroom arrangements.",
                },
              ].map(({ id, label, count, icon: Icon, description }) => (
                <button
                  key={id}
                  type="button"
                  className="classroom-overview-card"
                  onClick={() => setActiveTab(id)}
                >
                  <Icon size={27} />
                  <h3>{label}</h3>
                  <p>{description}</p>
                  <span>
                    View {count} <ArrowRight size={17} />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {activeTab === "lesson-plans" && (
          <section className="classroom-content">
            <SectionHeading
              title="Lesson Plans"
              description="Daily lessons, instructions, and classroom activities."
              canEdit={canEdit}
              addLabel="Add Lesson Plan"
              onAdd={() => openEditor("lesson")}
            />
            {lessonPlans.length === 0 ? (
              <div className="classroom-empty">
                <BookOpen size={32} />
                <h3>No lesson plans yet</h3>
                <p>Lesson plans will appear here when added by the teacher.</p>
              </div>
            ) : (
              <div className="classroom-content-list">
                {lessonPlans.map((plan) => (
                  <article
                    className="classroom-content-card"
                    key={plan.lesson_plan_id}
                  >
                    <div className="classroom-card-top">
                      <div className="classroom-card-icon">
                        <BookOpen size={22} />
                      </div>
                      <span className="classroom-date">
                        <CalendarDays size={16} />{" "}
                        {formatDate(plan.lesson_date)}
                      </span>
                    </div>
                    <h3>{plan.title}</h3>
                    <p className="classroom-card-body">{plan.content}</p>
                    {canEdit && (
                      <ItemActions
                        onEdit={() => openEditor("lesson", plan)}
                        onDelete={() => deleteItem("lesson", plan)}
                      />
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "notes" && (
          <section className="classroom-content">
            <SectionHeading
              title="Classroom Notes"
              description="Important instructions and classroom expectations."
              canEdit={canEdit}
              addLabel="Add Note"
              onAdd={() => openEditor("note")}
            />
            {notes.length === 0 ? (
              <div className="classroom-empty">
                <ClipboardList size={32} />
                <h3>No classroom notes yet</h3>
                <p>Notes will appear here when added by the teacher.</p>
              </div>
            ) : (
              <div className="classroom-content-list">
                {notes.map((note) => (
                  <article
                    className="classroom-content-card"
                    key={note.note_id}
                  >
                    <div className="classroom-card-top">
                      <div className="classroom-card-icon">
                        <ClipboardList size={22} />
                      </div>
                    </div>
                    <h3>{note.title}</h3>
                    <p className="classroom-card-body">{note.content}</p>
                    {canEdit && (
                      <ItemActions
                        onEdit={() => openEditor("note", note)}
                        onDelete={() => deleteItem("note", note)}
                      />
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "students" && (
          <section className="classroom-content">
            <SectionHeading
              title="Student Roster"
              description={`${students.length} students enrolled in this classroom.`}
              canEdit={canEdit}
              addLabel="Add Student"
              onAdd={() => openEditor("student")}
            />
            {students.length === 0 ? (
              <div className="classroom-empty">
                <Users size={32} />
                <h3>No students enrolled</h3>
                <p>Students will appear here when added to the class.</p>
              </div>
            ) : (
              <div className="classroom-roster">
                {students.map((student, index) => (
                  <div
                    className="classroom-student-row"
                    key={student.student_id}
                  >
                    <div className="classroom-student-avatar">
                      <Users size={19} />
                    </div>
                    <div className="classroom-student-info">
                      <strong>{student.fullname}</strong>
                      <span>Student</span>
                    </div>
                    {canEdit && (
                      <ItemActions
                        onEdit={() => openEditor("student", student)}
                        onDelete={() => deleteItem("student", student)}
                      />
                    )}
                    <span className="classroom-student-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "seating" && (
          <section className="classroom-content">
            <SectionHeading
              title="Seating Charts"
              description="View classroom seating arrangements and student locations."
              canEdit={canEdit}
              addLabel="Create Seating Chart"
              onAdd={() => openEditor("chart")}
            />
            {seatingCharts.length === 0 ? (
              <div className="classroom-empty">
                <LayoutGrid size={32} />
                <h3>No seating charts available</h3>
                <p>Seating charts will appear here when created.</p>
              </div>
            ) : (
              <div className="classroom-seating-container">
                <div className="classroom-chart-selector">
                  <label htmlFor="classroom-chart-select">
                    Select Seating Chart
                  </label>
                  <select
                    id="classroom-chart-select"
                    value={selectedChartId ?? ""}
                    onChange={(event) =>
                      setSelectedChartId(Number(event.target.value))
                    }
                  >
                    {seatingCharts.map((chart) => (
                      <option
                        key={chart.seating_chart_id}
                        value={chart.seating_chart_id}
                      >
                        {chart.name}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedChart && (
                  <>
                    <div className="classroom-chart-title-row">
                      <h3 className="classroom-chart-title">
                        {selectedChart.name}
                      </h3>
                      {canEdit && (
                        <ItemActions
                          onEdit={() => openEditor("chart", selectedChart)}
                          onDelete={() => deleteItem("chart", selectedChart)}
                        />
                      )}
                    </div>
                    <SeatingChart chart={selectedChart} />
                  </>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      {pendingDelete && (
        <DeleteConfirmation
          kind={pendingDelete.kind}
          item={pendingDelete.item}
          deleting={deleting}
          error={deleteError}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
        />
      )}

      {editor?.kind === "chart" && (
        <SeatingChartEditor
          key={editor.item?.seating_chart_id ?? "new-chart"}
          editor={editor}
          students={students}
          onClose={() => setEditor(null)}
          onSave={saveEditor}
        />
      )}

      {editor && editor.kind !== "chart" && (
        <ClassroomEditor
          key={`${editor.kind}-${editor.item?.lesson_plan_id ?? editor.item?.note_id ?? editor.item?.student_id ?? "new"}`}
          editor={editor}
          onClose={() => setEditor(null)}
          onSave={saveEditor}
        />
      )}
    </div>
  );
}
