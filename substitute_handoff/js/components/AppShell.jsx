import { NavLink, useLocation } from "react-router-dom";

import Brand from "./Logo.jsx";
import UserMenu from "./UserMenu.jsx";

const NAV_BY_ROLE = {
  teacher: [
    { to: "/dashboard", label: "Classes", also: "/classes/" },
    { to: "/access-codes", label: "Substitute access" },
  ],
  substitute: [{ to: "/dashboard", label: "Classrooms", also: "/classes/" }],
  admin: [{ to: "/dashboard", label: "School" }],
};

// Frame for every signed-in page: top bar with the brand, the role's
// navigation, and the account menu.  A class page counts as part of
// "Classes" for highlighting.
export default function AppShell({ user, children }) {
  const { pathname } = useLocation();
  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <Brand to="/dashboard" />
          <nav className="nav" aria-label="Main">
            {NAV_BY_ROLE[user.role].map(({ to, label, also }) => (
              <NavLink
                key={to}
                to={to}
                end
                className={({ isActive }) =>
                  isActive || (also && pathname.startsWith(also))
                    ? "nav-link active"
                    : "nav-link"
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="topbar-end">
            <UserMenu user={user} />
          </div>
        </div>
      </header>
      <main id="main" className="page">
        {children}
      </main>
    </div>
  );
}
