import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  UserRoundCheck,
  CalendarDays,
  School,
  KeyRound,
  Settings,
  LogOut,
  UserRound,
  Plus,
  ShieldCheck,
  ClipboardList,
  Building2,
  ArrowRight,
} from "lucide-react";

export default function AdminDashboard({ user }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");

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

  return (
    <div className="admin-dashboard">
      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <GraduationCap size={28} />
          <span>Substitute Handoff</span>
        </div>

        <div className="admin-sidebar-label">ADMIN WORKSPACE</div>

        <nav className="admin-nav">
          <a href="#overview" className="admin-nav-active">
            <LayoutDashboard size={19} />
            Dashboard
          </a>

          <a href="#teachers">
            <Users size={19} />
            Teachers
          </a>

          <a href="#substitutes">
            <UserRoundCheck size={19} />
            Substitutes
          </a>

          <a href="#assignments">
            <CalendarDays size={19} />
            Assignments
          </a>

          <a href="#school">
            <School size={19} />
            School Management
          </a>

          <a href="#access-codes">
            <KeyRound size={19} />
            Access Codes
          </a>

          <a href="#account-settings">
            <Settings size={19} />
            Account Settings
          </a>
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-profile">
            <div className="admin-avatar">
              <UserRound size={21} />
            </div>

            <div className="admin-profile-info">
              <strong>{user.fullname}</strong>
              <span>Administrator</span>
            </div>
          </div>

          <button type="button" className="admin-logout" onClick={handleLogout}>
            <LogOut size={18} />
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main" id="overview">
        <header className="admin-topbar">
          <div>
            <span className="admin-eyebrow">ADMINISTRATOR WORKSPACE</span>

            <h1>Welcome, {user.fullname}!</h1>

            <p>
              Manage your school, coordinate substitute assignments, and support
              your teachers.
            </p>
          </div>

          <div className="admin-topbar-profile">
            <ShieldCheck size={20} />
            <span>Administrator</span>
          </div>
        </header>

        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}

        {/* Overview Statistics */}
        <section className="admin-stats">
          <div className="admin-stat-card">
            <div className="admin-stat-icon">
              <Users size={23} />
            </div>

            <span>Total Teachers</span>
            <strong>—</strong>
            <small>Registered teachers</small>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon">
              <UserRoundCheck size={23} />
            </div>

            <span>Substitutes</span>
            <strong>—</strong>
            <small>Available substitute staff</small>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon">
              <CalendarDays size={23} />
            </div>

            <span>Assignments</span>
            <strong>—</strong>
            <small>Scheduled assignments</small>
          </div>

          <div className="admin-stat-card">
            <div className="admin-stat-icon">
              <School size={23} />
            </div>

            <span>Total Classes</span>
            <strong>—</strong>
            <small>Classes at your school</small>
          </div>
        </section>

        {/* Staff Management */}
        <section className="admin-section">
          <div className="admin-section-heading">
            <div>
              <h2>Staff Management</h2>
              <p>
                Manage the teachers and substitutes associated with your school.
              </p>
            </div>
          </div>

          <div className="admin-management-grid">
            <div className="admin-management-card" id="teachers">
              <div className="admin-management-icon">
                <Users size={25} />
              </div>

              <h3>Teachers</h3>

              <p>
                View teacher accounts, manage school memberships, and oversee
                classroom assignments.
              </p>

              <button type="button" className="admin-primary-button" disabled>
                <Plus size={18} />
                Add Teacher
              </button>
            </div>

            <div className="admin-management-card" id="substitutes">
              <div className="admin-management-icon">
                <UserRoundCheck size={25} />
              </div>

              <h3>Substitutes</h3>

              <p>
                View registered substitute teachers and coordinate their
                assignments with your school&apos;s teaching staff.
              </p>

              <button type="button" className="admin-primary-button" disabled>
                <Plus size={18} />
                Add Substitute
              </button>
            </div>
          </div>
        </section>

        {/* Assignments */}
        <section className="admin-section" id="assignments">
          <div className="admin-section-heading">
            <div>
              <h2>Substitute Assignments</h2>

              <p>Schedule substitutes and coordinate classroom coverage.</p>
            </div>

            <button type="button" className="admin-primary-button" disabled>
              <Plus size={18} />
              Create Assignment
            </button>
          </div>

          <div className="admin-empty-state">
            <div className="admin-empty-icon">
              <CalendarDays size={30} />
            </div>

            <h3>Assignment Management</h3>

            <p>
              Scheduled substitute assignments will appear here once the
              assignment API is connected.
            </p>
          </div>
        </section>

        {/* School Management */}
        <section className="admin-section" id="school">
          <div className="admin-section-heading">
            <div>
              <h2>School Management</h2>

              <p>
                Manage your school&apos;s information, classes, and
                administrative resources.
              </p>
            </div>
          </div>

          <div className="admin-management-grid">
            <div className="admin-management-card">
              <div className="admin-management-icon">
                <Building2 size={25} />
              </div>

              <h3>School Information</h3>

              <p>
                View your school&apos;s name, address, and associated staff.
              </p>

              <span className="admin-coming-soon">
                Coming soon
                <ArrowRight size={16} />
              </span>
            </div>

            <div className="admin-management-card">
              <div className="admin-management-icon">
                <ClipboardList size={25} />
              </div>

              <h3>Class Directory</h3>

              <p>
                View the classes offered at your school and the teachers
                responsible for them.
              </p>

              <span className="admin-coming-soon">
                Coming soon
                <ArrowRight size={16} />
              </span>
            </div>
          </div>
        </section>

        {/* Access Codes */}
        <section className="admin-section" id="access-codes">
          <div className="admin-section-heading">
            <div>
              <h2>Access Code Management</h2>

              <p>Oversee substitute access to classroom materials.</p>
            </div>
          </div>

          <div className="admin-access-card">
            <div className="admin-access-content">
              <div className="admin-management-icon">
                <KeyRound size={26} />
              </div>

              <div>
                <h3>Manage Classroom Access</h3>

                <p>
                  Access codes allow assigned substitutes to view the classroom
                  information they need. Manage codes associated with substitute
                  assignments.
                </p>

                <button type="button" className="admin-primary-button" disabled>
                  <KeyRound size={18} />
                  Manage Access Codes
                </button>
              </div>
            </div>

            <div className="admin-access-footer">
              <ShieldCheck size={18} />

              <span>
                Access should be restricted to authorized substitute
                assignments.
              </span>
            </div>
          </div>
        </section>

        {/* Account Settings */}
        <section className="admin-section" id="account-settings">
          <div className="admin-section-heading">
            <div>
              <h2>Account Information</h2>

              <p>Your administrator account details.</p>
            </div>
          </div>

          <div className="admin-account-card">
            <div className="admin-account-row">
              <span>Full Name</span>
              <strong>{user.fullname}</strong>
            </div>

            <div className="admin-account-row">
              <span>Email Address</span>
              <strong>{user.email}</strong>
            </div>

            <div className="admin-account-row">
              <span>Account Role</span>
              <strong>Administrator</strong>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
