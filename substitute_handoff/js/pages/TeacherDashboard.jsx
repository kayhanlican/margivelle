import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  LayoutDashboard,
  School,
  BookOpen,
  ClipboardList,
  LayoutGrid,
  KeyRound,
  Building2,
  Settings,
  LogOut,
  UserRound,
  Users,
  Plus,
  ArrowRight,
  FileText,
  ShieldCheck,
  RefreshCw,
  X,
} from "lucide-react";

function formatAccessTime(utcTimestamp) {
  if (!utcTimestamp) return "Unknown";
  // SQLite timestamps are UTC but do not include a timezone suffix.
  const normalized = utcTimestamp.includes("T")
    ? utcTimestamp
    : `${utcTimestamp.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return utcTimestamp;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

export default function TeacherDashboard({ user }) {
  const navigate = useNavigate();

  const [error, setError] = useState("");
  const [classes, setClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [stats, setStats] = useState({
    lesson_plan_count: 0,
    active_access_code_count: 0,
  });

  const [showCreateClass, setShowCreateClass] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [newClassPeriod, setNewClassPeriod] = useState("");
  const [newClassRoom, setNewClassRoom] = useState("");
  const [creatingClass, setCreatingClass] = useState(false);
  const [createClassError, setCreateClassError] = useState("");

  const [showAccessForm, setShowAccessForm] = useState(false);
  const [selectedClassIds, setSelectedClassIds] = useState([]);
  const [accessStartsAt, setAccessStartsAt] = useState("");
  const [accessEndsAt, setAccessEndsAt] = useState("");
  const [generatingCode, setGeneratingCode] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [generatedCode, setGeneratedCode] = useState("");
  const [refreshingAccess, setRefreshingAccess] = useState(false);
  const [accessListError, setAccessListError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadClasses() {
      try {
        const response = await fetch("/api/v1/classes", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load classes.");
        }

        const data = await response.json();
        setClasses(data.classes);
        setStats(
          data.stats ?? {
            lesson_plan_count: 0,
            active_access_code_count: 0,
          },
        );
      } catch (err) {
        if (err.name !== "AbortError") {
          setError("Unable to load classes.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingClasses(false);
        }
      }
    }

    loadClasses();

    return () => controller.abort();
  }, []);

  // Update redeemed substitute access while the dashboard stays open.
  useEffect(() => {
    let mounted = true;
    const interval = setInterval(async () => {
      try {
        const response = await fetch("/api/v1/classes", {
          credentials: "same-origin",
        });
        if (!response.ok) return;
        const data = await response.json();
        if (mounted) {
          setClasses(data.classes ?? []);
          if (data.stats) setStats(data.stats);
        }
      } catch {
        // Keep the last known dashboard data if a background refresh fails.
      }
    }, 60000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!showCreateClass) return undefined;

    function handleEscape(event) {
      if (event.key === "Escape" && !creatingClass) {
        setShowCreateClass(false);
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [showCreateClass, creatingClass]);

  function openCreateClass() {
    setNewClassName("");
    setNewClassPeriod("");
    setNewClassRoom("");
    setCreateClassError("");
    setShowCreateClass(true);
  }

  async function handleCreateClass(event) {
    event.preventDefault();
    setCreateClassError("");

    const name = newClassName.trim();
    const room = newClassRoom.trim();
    const period = newClassPeriod === "" ? null : Number(newClassPeriod);

    if (!name) {
      setCreateClassError("Enter a class name.");
      return;
    }
    if (name.length > 200) {
      setCreateClassError("Class name must be 200 characters or fewer.");
      return;
    }
    if (
      period !== null &&
      (!Number.isInteger(period) || period < 1 || period > 20)
    ) {
      setCreateClassError("Period must be a whole number from 1 to 20.");
      return;
    }
    if (room.length > 100) {
      setCreateClassError("Room must be 100 characters or fewer.");
      return;
    }

    setCreatingClass(true);
    try {
      const response = await fetch("/api/v1/classes", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, period, room }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Unable to create class.");
      }
      if (!data.class_uuid) {
        throw new Error("Server did not return a classroom UUID.");
      }
      setShowCreateClass(false);
      navigate(`/classes/${data.class_uuid}`);
    } catch (err) {
      setCreateClassError(err.message || "Unable to connect to the server.");
    } finally {
      setCreatingClass(false);
    }
  }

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

  function handleOpenClass(classUuid) {
    if (!classUuid) {
      setError(
        "This classroom does not have a UUID yet. Run the class UUID migration.",
      );
      return;
    }

    navigate(`/classes/${classUuid}`);
  }

  function toggleClassSelection(classId) {
    setSelectedClassIds((previous) =>
      previous.includes(classId)
        ? previous.filter((id) => id !== classId)
        : [...previous, classId],
    );
  }

  function openAccessForm() {
    setSelectedClassIds(classes.map((classroom) => classroom.class_id));
    setAccessStartsAt("");
    setAccessEndsAt("");
    setGeneratedCode("");
    setCodeError("");
    setShowAccessForm(true);
  }

  async function handleGenerateCode(event) {
    event.preventDefault();

    setCodeError("");
    setGeneratedCode("");

    if (selectedClassIds.length === 0) {
      setCodeError("Select at least one class.");
      return;
    }

    if (!accessStartsAt || !accessEndsAt) {
      setCodeError("Select the access start and end times.");
      return;
    }

    const start = new Date(accessStartsAt);
    const end = new Date(accessEndsAt);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setCodeError("Enter valid access start and end times.");
      return;
    }

    if (end <= start) {
      setCodeError("The end time must be after the start time.");
      return;
    }

    if (end <= new Date()) {
      setCodeError("The access end time must be in the future.");
      return;
    }

    setGeneratingCode(true);

    try {
      const response = await fetch("/api/v1/access-codes", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          class_ids: selectedClassIds,
          access_starts_at: start.toISOString(),
          access_ends_at: end.toISOString(),
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));

        throw new Error(data.message || "Unable to generate access code.");
      }

      const data = await response.json();

      if (!data.code) {
        throw new Error("Server did not return an access code.");
      }

      setGeneratedCode(data.code);

      // Refresh statistics after generating an access code.
      try {
        const dashboardResponse = await fetch("/api/v1/classes");

        if (dashboardResponse.ok) {
          const dashboardData = await dashboardResponse.json();

          setClasses(dashboardData.classes);
          setStats(
            dashboardData.stats ?? {
              lesson_plan_count: 0,
              active_access_code_count: 0,
            },
          );
        }
      } catch {
        // Keep the generated code visible if refreshing fails.
      }
    } catch (err) {
      setCodeError(err.message);
    } finally {
      setGeneratingCode(false);
    }
  }

  async function refreshSubstituteAccess() {
    setRefreshingAccess(true);
    setAccessListError("");
    try {
      const response = await fetch("/api/v1/classes", {
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("Unable to refresh substitute access.");
      const data = await response.json();
      setClasses(data.classes ?? []);
      if (data.stats) setStats(data.stats);
    } catch (err) {
      setAccessListError(err.message || "Unable to refresh substitute access.");
    } finally {
      setRefreshingAccess(false);
    }
  }

  const substituteAccessByClass = classes.filter(
    (classroom) => (classroom.substitute_access ?? []).length > 0,
  );

  const totalStudents = classes.reduce(
    (total, classroom) => total + classroom.student_count,
    0,
  );

  return (
    <div className="teacher-dashboard">
      {/* Sidebar */}
      <aside className="teacher-sidebar">
        <div className="teacher-brand">
          <GraduationCap size={28} />
          <span>Substitute Handoff</span>
        </div>

        <div className="teacher-sidebar-label">WORKSPACE</div>

        <nav className="teacher-nav">
          <a href="#overview" className="teacher-nav-active">
            <LayoutDashboard size={19} />
            Dashboard
          </a>

          <a href="#my-classes">
            <School size={19} />
            My Classes
          </a>

          <a href="#lesson-plans">
            <BookOpen size={19} />
            Lesson Plans
          </a>

          <a href="#classroom-notes">
            <ClipboardList size={19} />
            Classroom Notes
          </a>

          <a href="#seating-charts">
            <LayoutGrid size={19} />
            Seating Charts
          </a>

          <a href="#substitute-access">
            <KeyRound size={19} />
            Substitute Access
          </a>

          <a href="#my-school">
            <Building2 size={19} />
            My School
          </a>

          <a href="#account-settings">
            <Settings size={19} />
            Account Settings
          </a>
        </nav>

        <div className="teacher-sidebar-bottom">
          <div className="teacher-profile">
            <div className="teacher-avatar">
              <UserRound size={21} />
            </div>

            <div className="teacher-profile-info">
              <strong>{user.fullname}</strong>
              <span>Teacher</span>
            </div>
          </div>

          <button
            type="button"
            className="teacher-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="teacher-main" id="overview">
        <header className="teacher-topbar">
          <div>
            <span className="teacher-eyebrow">TEACHER WORKSPACE</span>

            <h1>Welcome, {user.fullname}!</h1>

            <p>
              Manage your classroom and keep everything ready for substitute
              teachers.
            </p>
          </div>

          <div className="teacher-topbar-profile">
            <UserRound size={20} />
            <span>{user.fullname}</span>
          </div>
        </header>

        {error && (
          <p className="teacher-error" role="alert">
            {error}
          </p>
        )}

        {/* Overview Statistics */}
        <section className="teacher-stats">
          <div className="teacher-stat-card">
            <div className="teacher-stat-icon">
              <School size={23} />
            </div>

            <span>My Classes</span>
            <strong>{loadingClasses ? "—" : classes.length}</strong>
            <small>Classes you manage</small>
          </div>

          <div className="teacher-stat-card">
            <div className="teacher-stat-icon">
              <Users size={23} />
            </div>

            <span>Class Enrollments</span>
            <strong>{loadingClasses ? "—" : totalStudents}</strong>
            <small>Students counted across classes</small>
          </div>

          <div className="teacher-stat-card">
            <div className="teacher-stat-icon">
              <BookOpen size={23} />
            </div>

            <span>Lesson Plans</span>
            <strong>{loadingClasses ? "—" : stats.lesson_plan_count}</strong>
            <small>Prepared lesson plans</small>
          </div>

          <div className="teacher-stat-card">
            <div className="teacher-stat-icon">
              <KeyRound size={23} />
            </div>

            <span>Active Access Codes</span>
            <strong>
              {loadingClasses ? "—" : stats.active_access_code_count}
            </strong>
            <small>Codes shared with substitutes</small>
          </div>
        </section>

        {/* My Classes */}
        <section className="teacher-section" id="my-classes">
          <div className="teacher-section-heading">
            <div>
              <h2>My Classes</h2>
              <p>Create and manage the classrooms you teach.</p>
            </div>
            <button
              type="button"
              className="teacher-primary-button"
              onClick={openCreateClass}
            >
              <Plus size={18} />
              Create Class
            </button>
          </div>

          {loadingClasses ? (
            <p>Loading classes...</p>
          ) : classes.length === 0 ? (
            <div className="teacher-empty-state">
              <div className="teacher-empty-icon">
                <School size={30} />
              </div>

              <h3>No classes available</h3>
              <p>
                Create your first class to start adding students and resources.
              </p>
            </div>
          ) : (
            <div className="teacher-classes-grid">
              {classes.map((classroom) => (
                <button
                  type="button"
                  className="teacher-class-card"
                  key={classroom.class_id}
                  onClick={() => handleOpenClass(classroom.class_uuid)}
                >
                  <div className="teacher-class-card-top">
                    <School size={24} />
                    <ArrowRight size={18} />
                  </div>

                  <h3>{classroom.name}</h3>
                  <p>{classroom.school_name}</p>

                  <div className="teacher-class-card-meta">
                    <span>Period {classroom.period ?? "—"}</span>
                    <span>{classroom.room || "No room"}</span>
                    <span>{classroom.student_count} students</span>
                  </div>

                  {(classroom.substitute_access ?? []).length > 0 && (
                    <div className="teacher-class-access-summary">
                      <div className="teacher-class-access-heading">
                        <Users size={15} aria-hidden="true" />
                        <span>Substitute access</span>
                      </div>

                      {classroom.substitute_access.slice(0, 2).map((grant) => (
                        <div
                          className="teacher-class-access-item"
                          key={grant.membership_id}
                        >
                          <div className="teacher-class-access-person">
                            <strong>{grant.substitute_name}</strong>
                            <span
                              className={`teacher-access-status teacher-access-status-${grant.status}`}
                            >
                              {grant.status === "active"
                                ? "Active"
                                : "Upcoming"}
                            </span>
                          </div>
                          <div className="teacher-class-access-dates">
                            <div>
                              <span>Starts</span>
                              <time>{formatAccessTime(grant.starts_at)}</time>
                            </div>
                            <div>
                              <span>Until</span>
                              <time>{formatAccessTime(grant.expires_at)}</time>
                            </div>
                          </div>
                        </div>
                      ))}

                      {classroom.substitute_access.length > 2 && (
                        <span className="teacher-class-access-more">
                          +{classroom.substitute_access.length - 2} more access
                          grants
                        </span>
                      )}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Substitute Access */}
        <section className="teacher-section" id="substitute-access">
          <div className="teacher-section-heading">
            <div>
              <h2>Substitute Access</h2>
              <p>
                Manage which substitute teachers can access your classroom
                information.
              </p>
            </div>
          </div>

          <div className="teacher-access-card">
            <div className="teacher-access-content">
              <div className="teacher-access-icon">
                <KeyRound size={26} />
              </div>

              <div>
                <h3>Share Your Classroom</h3>

                <p>
                  Generate access codes for substitute teachers and control
                  which classroom materials they can view.
                </p>

                <button
                  type="button"
                  className="teacher-primary-button"
                  onClick={() => {
                    if (showAccessForm) {
                      setShowAccessForm(false);
                    } else {
                      openAccessForm();
                    }
                  }}
                >
                  <Plus size={18} />
                  {showAccessForm
                    ? "Close Access Form"
                    : "Generate Access Code"}
                </button>
              </div>
            </div>

            {showAccessForm && (
              <form
                className="teacher-access-form"
                onSubmit={handleGenerateCode}
              >
                <h3>Generate Access Code</h3>

                <fieldset className="teacher-form-field">
                  <legend>Classes to Share</legend>

                  {classes.length === 0 ? (
                    <p>No classes available to share.</p>
                  ) : (
                    classes.map((classroom) => (
                      <label
                        className="teacher-class-checkbox"
                        key={classroom.class_id}
                      >
                        <input
                          type="checkbox"
                          checked={selectedClassIds.includes(
                            classroom.class_id,
                          )}
                          onChange={() =>
                            toggleClassSelection(classroom.class_id)
                          }
                        />

                        <span>
                          {classroom.name}
                          {classroom.period != null
                            ? ` — Period ${classroom.period}`
                            : ""}
                          {classroom.room ? ` — ${classroom.room}` : ""}
                        </span>
                      </label>
                    ))
                  )}
                </fieldset>

                <div className="teacher-access-date-grid">
                  <div className="teacher-form-field">
                    <label htmlFor="access-start">Access Starts</label>

                    <input
                      id="access-start"
                      type="datetime-local"
                      value={accessStartsAt}
                      onChange={(event) =>
                        setAccessStartsAt(event.target.value)
                      }
                      required
                    />
                  </div>

                  <div className="teacher-form-field">
                    <label htmlFor="access-end">Access Ends</label>

                    <input
                      id="access-end"
                      type="datetime-local"
                      value={accessEndsAt}
                      onChange={(event) => setAccessEndsAt(event.target.value)}
                      required
                    />
                  </div>
                </div>

                {codeError && (
                  <p className="teacher-error" role="alert">
                    {codeError}
                  </p>
                )}

                {generatedCode && (
                  <div className="teacher-generated-code">
                    <span>Generated Access Code</span>
                    <strong>{generatedCode}</strong>
                    <p>Share this code with the substitute teacher.</p>
                  </div>
                )}

                <button
                  type="submit"
                  className="teacher-primary-button"
                  disabled={
                    generatingCode ||
                    loadingClasses ||
                    selectedClassIds.length === 0
                  }
                >
                  <KeyRound size={18} />
                  {generatingCode ? "Generating..." : "Create Access Code"}
                </button>
              </form>
            )}

            <div className="teacher-access-footer">
              <ShieldCheck size={18} />

              <span>
                Substitute access is limited to the selected classes and the
                specified date and time window.
              </span>
            </div>
          </div>
        </section>

        {/* Redeemed Substitute Access */}
        <section
          className="teacher-section"
          aria-label="Substitute access overview"
        >
          <div className="teacher-section-heading">
            <div>
              <h2>Who Has Access</h2>
              <p>Substitutes who redeemed a code for your classrooms.</p>
            </div>
            <button
              type="button"
              className="teacher-access-refresh"
              onClick={refreshSubstituteAccess}
              disabled={refreshingAccess}
            >
              <RefreshCw size={16} aria-hidden="true" />
              {refreshingAccess ? "Refreshing..." : "Refresh Access"}
            </button>
          </div>

          {accessListError && (
            <p className="teacher-error" role="alert">
              {accessListError}
            </p>
          )}
          {loadingClasses ? (
            <p>Loading substitute access...</p>
          ) : substituteAccessByClass.length === 0 ? (
            <div className="teacher-access-empty">
              <Users size={24} aria-hidden="true" />
              <div>
                <strong>No substitutes currently have access.</strong>
                <p>
                  Substitutes will appear here after redeeming a valid access
                  code.
                </p>
              </div>
            </div>
          ) : (
            <div className="teacher-access-overview">
              {substituteAccessByClass.map((classroom) => (
                <div className="teacher-access-class" key={classroom.class_id}>
                  <div className="teacher-access-class-heading">
                    <h3>{classroom.name}</h3>
                    <span>
                      Period {classroom.period ?? "—"} ·{" "}
                      {classroom.room || "No room"}
                    </span>
                  </div>
                  <div className="teacher-access-grants">
                    {classroom.substitute_access.map((grant) => (
                      <div
                        className="teacher-access-grant"
                        key={grant.membership_id}
                      >
                        <div className="teacher-access-grant-person">
                          <div
                            className="teacher-access-person-avatar"
                            aria-hidden="true"
                          >
                            <Users size={18} />
                          </div>
                          <div>
                            <strong>{grant.substitute_name}</strong>
                            <span
                              className={`teacher-access-status teacher-access-status-${grant.status}`}
                            >
                              {grant.status === "active"
                                ? "Active"
                                : "Upcoming"}
                            </span>
                          </div>
                        </div>
                        <div className="teacher-access-grant-window">
                          <div>
                            <span>Starts</span>
                            <time>{formatAccessTime(grant.starts_at)}</time>
                          </div>
                          <div>
                            <span>Until</span>
                            <time>{formatAccessTime(grant.expires_at)}</time>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* School and Account */}
        <section className="teacher-section">
          <div className="teacher-section-heading">
            <div>
              <h2>School & Account</h2>
              <p>View your school and personal account information.</p>
            </div>
          </div>

          <div className="teacher-info-grid">
            <div className="teacher-info-card" id="my-school">
              <Building2 size={24} />
              <h3>My School</h3>

              <div className="teacher-account-detail">
                <span>School Name</span>
                <strong>{user.school_name || "Not provided"}</strong>
              </div>

              <div className="teacher-account-detail">
                <span>Street Address</span>
                <strong>{user.school_address || "Not provided"}</strong>
              </div>

              <div className="teacher-account-detail">
                <span>City</span>
                <strong>{user.school_city || "Not provided"}</strong>
              </div>

              <div className="teacher-account-detail">
                <span>State</span>
                <strong>{user.school_state || "Not provided"}</strong>
              </div>

              <div className="teacher-account-detail">
                <span>ZIP Code</span>
                <strong>{user.school_zip_code || "Not provided"}</strong>
              </div>
            </div>

            <div className="teacher-info-card" id="account-settings">
              <FileText size={24} />
              <h3>Account Information</h3>

              <div className="teacher-account-detail">
                <span>Name</span>
                <strong>{user.fullname}</strong>
              </div>

              <div className="teacher-account-detail">
                <span>Email</span>
                <strong>{user.email}</strong>
              </div>

              <div className="teacher-account-detail">
                <span>Role</span>
                <strong>Teacher</strong>
              </div>
            </div>
          </div>
        </section>
      </main>

      {showCreateClass && (
        <div className="teacher-create-backdrop" role="presentation">
          <section
            className="teacher-create-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="teacher-create-title"
          >
            <div className="teacher-create-header">
              <div>
                <h2 id="teacher-create-title">Create New Class</h2>
                <p>Add a classroom to your teacher workspace.</p>
              </div>
              <button
                type="button"
                className="teacher-create-close"
                onClick={() => setShowCreateClass(false)}
                disabled={creatingClass}
                aria-label="Close create class dialog"
              >
                <X size={20} />
              </button>
            </div>

            <form className="teacher-create-form" onSubmit={handleCreateClass}>
              <label htmlFor="teacher-new-class-name">
                Class Name <span aria-hidden="true">*</span>
                <input
                  id="teacher-new-class-name"
                  type="text"
                  value={newClassName}
                  onChange={(event) => setNewClassName(event.target.value)}
                  placeholder="e.g. Geometry"
                  maxLength={200}
                  required
                />
              </label>
              <div className="teacher-create-fields">
                <label htmlFor="teacher-new-class-period">
                  Period
                  <input
                    id="teacher-new-class-period"
                    type="number"
                    min="1"
                    max="20"
                    step="1"
                    value={newClassPeriod}
                    onChange={(event) => setNewClassPeriod(event.target.value)}
                    placeholder="e.g. 3"
                  />
                </label>
                <label htmlFor="teacher-new-class-room">
                  Room
                  <input
                    id="teacher-new-class-room"
                    type="text"
                    value={newClassRoom}
                    onChange={(event) => setNewClassRoom(event.target.value)}
                    placeholder="e.g. Room 205"
                    maxLength={100}
                  />
                </label>
              </div>

              {createClassError && (
                <p className="teacher-error" role="alert">
                  {createClassError}
                </p>
              )}

              <div className="teacher-create-actions">
                <button
                  type="button"
                  className="teacher-create-cancel"
                  onClick={() => setShowCreateClass(false)}
                  disabled={creatingClass}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="teacher-primary-button"
                  disabled={creatingClass}
                >
                  <Plus size={17} />
                  {creatingClass ? "Creating..." : "Create Class"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
