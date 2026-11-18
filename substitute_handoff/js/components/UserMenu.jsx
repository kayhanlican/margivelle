import { useState } from "react";
import { ChevronDown, LogOut } from "lucide-react";

import { apiRequest } from "../api.js";
import Menu from "./Menu.jsx";

const ROLE_LABELS = {
  teacher: "Teacher",
  substitute: "Substitute teacher",
  admin: "Administrator",
};

export function initials(fullname) {
  return fullname
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

// Account menu in the top bar: who is logged in, their school, and log out.
export default function UserMenu({ user }) {
  const [error, setError] = useState("");

  async function logout() {
    try {
      await apiRequest("/api/v1/accounts/sessions", { method: "DELETE" });
      window.location.assign("/login");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Menu
      label={`Account menu for ${user.fullname}`}
      buttonClass="user-button"
      buttonContent={
        <>
          <span className="avatar" aria-hidden="true">
            {initials(user.fullname)}
          </span>
          <span className="user-name">{user.fullname}</span>
          <ChevronDown size={15} aria-hidden="true" />
        </>
      }
    >
      {() => (
        <>
          <div className="user-card">
            <span className="avatar avatar--lg" aria-hidden="true">
              {initials(user.fullname)}
            </span>
            <div>
              <div className="user-card-name">{user.fullname}</div>
              <div className="user-card-meta">
                {ROLE_LABELS[user.role]}
                {user.school && ` · ${user.school.name}`}
                <br />
                {user.email}
              </div>
            </div>
          </div>
          <div className="menu-divider" />
          <button
            type="button"
            className="menu-item"
            onClick={logout}
            data-cy="logout"
          >
            <LogOut size={16} /> Log out
          </button>
          {error && <p className="field-error">{error}</p>}
        </>
      )}
    </Menu>
  );
}
