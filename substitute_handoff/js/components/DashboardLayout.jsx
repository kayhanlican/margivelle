import { useState } from "react";
import { GraduationCap, LogOut, UserRound } from "lucide-react";

import { apiRequest } from "../api.js";

// Sidebar, top bar, and logout shared by the dashboards and the teacher's
// access-code page.  navItems: [{ href, label, icon }], where href is a
// "#section-id" on this page or a path such as "/access-codes".  activeHref
// marks the current item (default: the first).
export default function DashboardLayout({
  user,
  roleLabel,
  eyebrow,
  title = `Welcome, ${user.fullname}!`,
  subtitle,
  navItems,
  activeHref = navItems[0].href,
  children,
}) {
  const [error, setError] = useState("");

  async function handleLogout() {
    try {
      await apiRequest("/api/v1/accounts/sessions", { method: "DELETE" });
      window.location.assign("/login");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="dashboard">
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand">
          <GraduationCap size={28} />
          <span>Substitute Handoff</span>
        </div>

        <div className="dashboard-sidebar-label">WORKSPACE</div>

        <nav className="dashboard-nav">
          {navItems.map(({ href, label, icon: Icon }) => (
            <a
              key={href}
              href={href}
              className={
                href === activeHref ? "dashboard-nav-active" : undefined
              }
            >
              <Icon size={19} />
              {label}
            </a>
          ))}
        </nav>

        <div className="dashboard-sidebar-bottom">
          <div className="dashboard-profile">
            <div className="dashboard-avatar">
              <UserRound size={21} />
            </div>
            <div className="dashboard-profile-info">
              <strong>{user.fullname}</strong>
              <span>{roleLabel}</span>
            </div>
          </div>

          <button
            type="button"
            className="dashboard-logout"
            onClick={handleLogout}
            data-cy="logout"
          >
            <LogOut size={18} />
            Log Out
          </button>
        </div>
      </aside>

      <main className="dashboard-main" id="overview">
        <header className="dashboard-topbar">
          <div>
            <span className="dashboard-eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="dashboard-topbar-profile">
            <UserRound size={20} />
            <span>{user.fullname}</span>
          </div>
        </header>

        {error && (
          <p className="dashboard-error" role="alert">
            {error}
          </p>
        )}

        {children}
      </main>
    </div>
  );
}

// Card with an icon, a label, a number, and a caption.
export function StatCard({ icon: Icon, label, value, caption }) {
  return (
    <div className="dashboard-stat-card">
      <div className="dashboard-stat-icon">
        <Icon size={23} />
      </div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{caption}</small>
    </div>
  );
}

// Section with a heading, description, and optional action button(s).
export function DashboardSection({
  id,
  title,
  description,
  actions,
  children,
}) {
  return (
    <section className="dashboard-section" id={id}>
      <div className="dashboard-section-heading">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
