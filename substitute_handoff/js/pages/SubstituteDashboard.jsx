import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  LayoutDashboard,
  KeyRound,
  School,
  BookOpen,
  ClipboardList,
  LogOut,
  ArrowRight,
  ArrowLeft,
  Clock3,
  UserRound,
  Users,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";

function parseUtc(value) {
  if (!value) return null;

  // SQLite stores UTC timestamps without timezone suffixes.
  const iso = value.includes("T") ? value : value.replace(" ", "T");

  const date = new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(iso) ? iso : `${iso}Z`);

  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateTime(value) {
  const date = parseUtc(value);

  if (!date) return "Unknown";

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

function getWindowStatus(window, now = new Date()) {
  if (window.revoked_at) return "Revoked";

  const start = parseUtc(window.access_starts_at);
  const end = parseUtc(window.access_ends_at);

  if (!start || !end) return "Unknown";
  if (now >= end) return "Expired";
  if (now < start) return "Upcoming";

  return "Active";
}

export default function SubstituteDashboard({ user }) {
  const navigate = useNavigate();

  const [error, setError] = useState("");
  const [accessError, setAccessError] = useState("");
  const [accessSuccess, setAccessSuccess] = useState("");

  const [classes, setClasses] = useState([]);
  const [classDetails, setClassDetails] = useState({});
  const [accessWindows, setAccessWindows] = useState([]);

  const [loading, setLoading] = useState(true);
  const [redeeming, setRedeeming] = useState(false);
  const [accessCode, setAccessCode] = useState("");

  const [selectedClassId, setSelectedClassId] = useState(null);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);

    try {
      const [classesResponse, windowsResponse] = await Promise.all([
        fetch("/api/v1/classes"),
        fetch("/api/v1/access-codes/mine"),
      ]);

      if (!classesResponse.ok) {
        throw new Error("Unable to load your classrooms.");
      }

      if (!windowsResponse.ok) {
        throw new Error("Unable to load your access windows.");
      }

      const classesData = await classesResponse.json();
      const windowsData = await windowsResponse.json();

      const accessibleClasses = classesData.classes ?? [];

      // Fetch details only for currently accessible classes.
      const detailResults = await Promise.all(
        accessibleClasses.map(async (classroom) => {
          try {
            const response = await fetch(
              `/api/v1/classes/${classroom.class_id}`,
            );

            if (!response.ok) return null;

            return await response.json();
          } catch {
            return null;
          }
        }),
      );

      const details = {};

      accessibleClasses.forEach((classroom, index) => {
        if (detailResults[index]) {
          details[classroom.class_id] = detailResults[index];
        }
      });

      setClasses(accessibleClasses);
      setClassDetails(details);
      setAccessWindows(windowsData.access_windows ?? []);
      setError("");
    } catch (err) {
      if (!silent) {
        setError(err.message || "Unable to load dashboard.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();

    // Refresh periodically so newly active or expired
    // access windows are reflected in the interface.
    const interval = setInterval(() => {
      loadDashboard(true);
    }, 60000);

    return () => clearInterval(interval);
  }, [loadDashboard]);

  async function handleLogout() {
    try {
      const response = await fetch("/api/v1/accounts/sessions", {
        method: "DELETE",
      });

      if (!response.ok) {
        setError("Unable to log out.");
        return;
      }

      navigate("/login", { replace: true });
    } catch {
      setError("Unable to connect to the server.");
    }
  }

  async function handleRedeemCode(event) {
    event.preventDefault();

    setAccessError("");
    setAccessSuccess("");

    const code = accessCode.trim().toUpperCase();

    if (!code) {
      setAccessError("Enter an access code.");
      return;
    }

    setRedeeming(true);

    try {
      const response = await fetch("/api/v1/access-codes/redeem", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to redeem access code.");
      }

      setAccessCode("");

      setAccessSuccess(
        `Access granted for ${data.class_ids.length} classroom(s). ` +
          "Your classrooms will be available during the assigned access window.",
      );

      await loadDashboard(true);
    } catch (err) {
      setAccessError(err.message || "Unable to redeem access code.");
    } finally {
      setRedeeming(false);
    }
  }

  const now = new Date();

  const activeWindows = accessWindows.filter(
    (window) => getWindowStatus(window, now) === "Active",
  );

  const upcomingWindows = accessWindows.filter(
    (window) => getWindowStatus(window, now) === "Upcoming",
  );

  const lessonPlanCount = Object.values(classDetails).reduce(
    (total, detail) => total + (detail.lesson_plans?.length ?? 0),
    0,
  );

  const selectedClass = selectedClassId ? classDetails[selectedClassId] : null;

  return (
    <div className="sub-dashboard">
      {/* Sidebar */}
      <aside className="sub-sidebar">
        <div className="sub-brand">
          <GraduationCap size={28} />
          <span>Substitute Handoff</span>
        </div>

        <div className="sub-sidebar-label">WORKSPACE</div>

        <nav className="sub-nav">
          <a href="#overview" className="sub-nav-active">
            <LayoutDashboard size={19} />
            Dashboard
          </a>

          <a href="#classroom-access">
            <KeyRound size={19} />
            Classroom Access
          </a>

          <a href="#my-classrooms">
            <School size={19} />
            My Classrooms
          </a>

          <a href="#resources">
            <BookOpen size={19} />
            Resources
          </a>
        </nav>

        <div className="sub-sidebar-bottom">
          <div className="sub-profile">
            <div className="sub-avatar">
              <UserRound size={21} />
            </div>

            <div className="sub-profile-info">
              <strong>{user.fullname}</strong>
              <span>Substitute Teacher</span>
            </div>
          </div>

          <button type="button" className="sub-logout" onClick={handleLogout}>
            <LogOut size={18} />
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="sub-main" id="overview">
        <header className="sub-topbar">
          <div>
            <span className="sub-eyebrow">SUBSTITUTE WORKSPACE</span>

            <h1>Welcome, {user.fullname}!</h1>

            <p>Everything you need for a successful day in the classroom.</p>
          </div>

          <div className="sub-topbar-profile">
            <UserRound size={20} />
            <span>{user.fullname}</span>
          </div>
        </header>

        {error && (
          <p className="sub-error" role="alert">
            {error}
          </p>
        )}

        {/* Overview Statistics */}
        <section className="sub-stats">
          <div className="sub-stat-card">
            <div className="sub-stat-icon">
              <School size={23} />
            </div>

            <span>My Classrooms</span>
            <strong>{loading ? "—" : classes.length}</strong>
            <small>Classrooms you can access now</small>
          </div>

          <div className="sub-stat-card">
            <div className="sub-stat-icon">
              <BookOpen size={23} />
            </div>

            <span>Lesson Plans</span>
            <strong>{loading ? "—" : lessonPlanCount}</strong>
            <small>Currently accessible lesson plans</small>
          </div>

          <div className="sub-stat-card">
            <div className="sub-stat-icon">
              <Clock3 size={23} />
            </div>

            <span>Active Access Windows</span>
            <strong>{loading ? "—" : activeWindows.length}</strong>
            <small>{upcomingWindows.length} upcoming access window(s)</small>
          </div>
        </section>

        {/* Classroom Access */}
        <section className="sub-section" id="classroom-access">
          <div className="sub-section-heading">
            <div>
              <h2>Classroom Access</h2>
              <p>Use a teacher-provided access code to join a classroom.</p>
            </div>
          </div>

          <div className="sub-access-card">
            <div className="sub-access-heading">
              <div className="sub-access-icon">
                <KeyRound size={24} />
              </div>

              <div>
                <h3>Enter an Access Code</h3>
                <p>Your teacher will provide a code for your assignment.</p>
              </div>
            </div>

            <form className="sub-access-form" onSubmit={handleRedeemCode}>
              <input
                type="text"
                placeholder="Enter classroom access code"
                aria-label="Classroom access code"
                autoComplete="off"
                value={accessCode}
                onChange={(event) => setAccessCode(event.target.value)}
                disabled={redeeming}
                required
              />

              <button type="submit" disabled={redeeming || !accessCode.trim()}>
                {redeeming ? "Joining..." : "Join Classroom"}
                <ArrowRight size={18} />
              </button>
            </form>

            {accessError && (
              <p className="sub-error" role="alert">
                {accessError}
              </p>
            )}

            {accessSuccess && (
              <div className="sub-success" role="status">
                <CheckCircle2 size={19} />
                <span>{accessSuccess}</span>
              </div>
            )}

            <p className="sub-access-note">
              Each access code can be redeemed once. Classroom access is
              available only during the dates and times specified by the
              teacher.
            </p>
          </div>
        </section>

        {/* Access Windows */}
        {accessWindows.length > 0 && (
          <section className="sub-section">
            <div className="sub-section-heading">
              <div>
                <h2>My Access Windows</h2>
                <p>
                  View current and upcoming classroom access granted by
                  teachers.
                </p>
              </div>
            </div>

            <div className="sub-windows-list">
              {accessWindows.map((window) => {
                const status = getWindowStatus(window, now);

                return (
                  <div className="sub-window-card" key={window.access_code_id}>
                    <div className="sub-window-heading">
                      <div>
                        <h3>
                          {status === "Active"
                            ? "Current Classroom Access"
                            : status === "Upcoming"
                              ? "Upcoming Classroom Access"
                              : status === "Expired"
                                ? "Past Classroom Access"
                                : "Classroom Access"}
                        </h3>
                        <span>{window.classes.length} classroom(s)</span>
                      </div>

                      <span
                        className={`sub-window-status sub-status-${status.toLowerCase()}`}
                      >
                        {status}
                      </span>
                    </div>

                    <div className="sub-window-dates">
                      <div>
                        <span>Access Starts</span>
                        <strong>
                          {formatDateTime(window.access_starts_at)}
                        </strong>
                      </div>

                      <div>
                        <span>Access Ends</span>
                        <strong>{formatDateTime(window.access_ends_at)}</strong>
                      </div>
                    </div>

                    <div className="sub-window-classes">
                      {window.classes.map((classroom) => (
                        <span key={classroom.class_id}>
                          {classroom.name}
                          {classroom.period != null
                            ? ` · Period ${classroom.period}`
                            : ""}
                        </span>
                      ))}
                    </div>

                    {status === "Upcoming" && (
                      <p className="sub-window-note">
                        Your access has been granted, but classroom materials
                        will become available when this window starts.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* My Classrooms */}
        <section className="sub-section" id="my-classrooms">
          <div className="sub-section-heading">
            <div>
              <h2>My Classrooms</h2>
              <p>View classrooms currently shared with you by teachers.</p>
            </div>

            <button
              type="button"
              className="sub-refresh-button"
              onClick={() => loadDashboard()}
              disabled={loading}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {loading ? (
            <p>Loading classrooms...</p>
          ) : classes.length === 0 ? (
            <div className="sub-empty-state">
              <div className="sub-empty-icon">
                <School size={29} />
              </div>

              <h3>No classrooms currently available</h3>

              <p>
                {upcomingWindows.length > 0
                  ? "You have upcoming classroom access. Your classrooms will appear here when the access window begins."
                  : "Enter a teacher-provided access code to receive classroom access."}
              </p>
            </div>
          ) : (
            <div className="sub-class-grid">
              {classes.map((classroom) => (
                <button
                  type="button"
                  className="sub-class-card"
                  key={classroom.class_id}
                  onClick={() => setSelectedClassId(classroom.class_id)}
                >
                  <div className="sub-class-card-top">
                    <School size={24} />
                    <ArrowRight size={18} />
                  </div>

                  <h3>{classroom.name}</h3>
                  <p>{classroom.school_name}</p>

                  <div className="sub-class-meta">
                    <span>Period {classroom.period ?? "—"}</span>
                    <span>{classroom.room || "No room"}</span>
                    <span>{classroom.student_count} students</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Selected Class Details */}
          {selectedClass && (
            <div className="sub-class-details">
              <button
                type="button"
                className="sub-back-button"
                onClick={() => setSelectedClassId(null)}
              >
                <ArrowLeft size={17} />
                Close Class Details
              </button>

              <h2>{selectedClass.class.name}</h2>

              <p>
                {selectedClass.class.school_name} · Period{" "}
                {selectedClass.class.period ?? "—"} ·{" "}
                {selectedClass.class.room || "No room"}
              </p>

              <div className="sub-detail-block">
                <h3>
                  <Users size={19} />
                  Students
                </h3>

                {selectedClass.students.length === 0 ? (
                  <p>No students enrolled.</p>
                ) : (
                  <ul>
                    {selectedClass.students.map((student) => (
                      <li key={student.student_id}>{student.fullname}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="sub-detail-block">
                <h3>
                  <BookOpen size={19} />
                  Lesson Plans
                </h3>

                {selectedClass.lesson_plans.length === 0 ? (
                  <p>No lesson plans available.</p>
                ) : (
                  selectedClass.lesson_plans.map((plan) => (
                    <div className="sub-detail-entry" key={plan.lesson_plan_id}>
                      <h4>{plan.title}</h4>
                      <small>{plan.lesson_date}</small>
                      <p>{plan.content}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="sub-detail-block">
                <h3>
                  <ClipboardList size={19} />
                  Classroom Notes
                </h3>

                {selectedClass.notes.length === 0 ? (
                  <p>No classroom notes available.</p>
                ) : (
                  selectedClass.notes.map((note) => (
                    <div className="sub-detail-entry" key={note.note_id}>
                      <h4>{note.title}</h4>
                      <p>{note.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>

        {/* Resources */}
        <section className="sub-section" id="resources">
          <div className="sub-section-heading">
            <div>
              <h2>Classroom Resources</h2>
              <p>Access materials shared by your classroom teachers.</p>
            </div>
          </div>

          <div className="sub-resource-grid">
            <div className="sub-resource-card">
              <BookOpen size={25} />
              <h3>Lesson Plans</h3>
              <p>
                Open a classroom above to review its lessons and activities.
              </p>
            </div>

            <div className="sub-resource-card">
              <ClipboardList size={25} />
              <h3>Classroom Notes</h3>
              <p>
                Open a classroom to read instructions, routines, and important
                information.
              </p>
            </div>

            <div className="sub-resource-card">
              <School size={25} />
              <h3>Seating Charts</h3>
              <p>
                Student seating arrangements will be available when the
                seating-chart API is connected.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
