import { NavLink, Navigate, useParams } from "react-router-dom";
import {
  Accessibility,
  Bell,
  Eye,
  KeyRound,
  Palette,
  UserRound,
} from "lucide-react";

import PageHeader from "../../components/PageHeader.jsx";
import SignedIn from "../../components/SignedIn.jsx";
import {
  AccessibilitySettings,
  AppearanceSettings,
  NotificationSettings,
  PrivacySettings,
} from "./PreferenceSettings.jsx";
import ProfileSettings from "./ProfileSettings.jsx";
import SecuritySettings from "./SecuritySettings.jsx";

const SECTIONS = [
  {
    id: "profile",
    label: "Profile",
    icon: UserRound,
    Component: ProfileSettings,
  },
  {
    id: "security",
    label: "Sign-in & security",
    icon: KeyRound,
    Component: SecuritySettings,
  },
  {
    id: "appearance",
    label: "Appearance",
    icon: Palette,
    Component: AppearanceSettings,
  },
  {
    id: "accessibility",
    label: "Accessibility",
    icon: Accessibility,
    Component: AccessibilitySettings,
  },
  {
    id: "notifications",
    label: "Notifications",
    icon: Bell,
    Component: NotificationSettings,
  },
  { id: "privacy", label: "Privacy", icon: Eye, Component: PrivacySettings },
];

// /settings/<section>: one page with a category list, so each category
// stays a short, focused form.
export default function SettingsPage() {
  const { section } = useParams();
  const current = SECTIONS.find(({ id }) => id === section);
  if (!current) return <Navigate to="/settings/profile" replace />;

  return (
    <SignedIn>
      {(user, onUserChange) => (
        <>
          <PageHeader
            eyebrow="Your account"
            title="Settings"
            description="Your profile, how you sign in, and how Substitute Handoff looks and behaves for you."
          />
          <div className="settings">
            <nav className="settings-nav" aria-label="Settings">
              {SECTIONS.map(({ id, label, icon: Icon }) => (
                <NavLink
                  key={id}
                  to={`/settings/${id}`}
                  className="settings-nav-link"
                  data-cy={`settings-${id}`}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </nav>
            <section
              className="settings-panel"
              aria-labelledby="settings-title"
              key={current.id}
            >
              <h2 className="settings-title" id="settings-title">
                {current.label}
              </h2>
              <current.Component user={user} onUserChange={onUserChange} />
            </section>
          </div>
        </>
      )}
    </SignedIn>
  );
}
