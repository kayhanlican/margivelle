import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronDown,
  LifeBuoy,
  LogOut,
  Monitor,
  Moon,
  Settings,
  Sun,
  UserRound,
} from "lucide-react";

import { apiRequest } from "../api.js";
import { saveSettings } from "../settings.js";
import Avatar from "./Avatar.jsx";
import { Segmented } from "./Controls.jsx";
import Menu from "./Menu.jsx";

export const ROLE_LABELS = {
  teacher: "Teacher",
  substitute: "Substitute teacher",
  admin: "Administrator",
};

export const THEME_OPTIONS = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

// Account menu in the top bar: who is logged in, profile and settings
// links, a quick theme switch, and log out.
export default function UserMenu({ user, onUserChange }) {
  const [error, setError] = useState("");

  async function logout() {
    try {
      await apiRequest("/api/v1/accounts/sessions", { method: "DELETE" });
      window.location.assign("/login");
    } catch (err) {
      setError(err.message);
    }
  }

  async function changeTheme(theme) {
    setError("");
    try {
      onUserChange(await saveSettings(user, { theme }));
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
          <Avatar fullname={user.fullname} url={user.avatar_url} size="sm" />
          <span className="user-name">{user.fullname}</span>
          <ChevronDown size={15} aria-hidden="true" />
        </>
      }
    >
      {(close) => (
        <>
          <div className="user-card">
            <Avatar fullname={user.fullname} url={user.avatar_url} size="lg" />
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
          <Link className="menu-item" to="/settings/profile" onClick={close}>
            <UserRound size={16} /> My profile
          </Link>
          <Link
            className="menu-item"
            to="/settings/appearance"
            onClick={close}
            data-cy="menu-settings"
          >
            <Settings size={16} /> Settings
          </Link>
          <Link
            className="menu-item"
            to="/support"
            onClick={close}
            data-cy="menu-support"
          >
            <LifeBuoy size={16} /> Help &amp; support
          </Link>
          <div className="menu-section">
            <span className="menu-section-label">Theme</span>
            <Segmented
              label="Theme"
              size="sm"
              value={user.preferences.theme}
              options={THEME_OPTIONS}
              onChange={changeTheme}
            />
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
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </Menu>
  );
}
