import { useState } from "react";
import { Lock } from "lucide-react";

import { OptionList, Switch } from "../../components/Controls.jsx";
import { Notice } from "../../components/Feedback.jsx";
import { saveSettings } from "../../settings.js";
import SettingsGroup from "./SettingsGroup.jsx";

// Saves one change at a time and reports the result in a polite live region.
function useSettingSaver(user, onUserChange) {
  const [status, setStatus] = useState(null);

  async function save(changes) {
    setStatus(null);
    try {
      onUserChange(await saveSettings(user, changes));
      setStatus({ tone: "success", text: "Saved." });
    } catch (err) {
      setStatus({ tone: "error", text: err.message });
    }
  }

  const feedback = (
    <div className="settings-status" aria-live="polite">
      {status && <Notice tone={status.tone}>{status.text}</Notice>}
    </div>
  );
  return [save, feedback];
}

const THEMES = [
  {
    value: "system",
    label: "System",
    description: "Match your device, and switch when it does.",
  },
  { value: "light", label: "Light", description: "Warm paper and ink." },
  { value: "dark", label: "Dark", description: "Charcoal, easy at night." },
];

export function AppearanceSettings({ user, onUserChange }) {
  const [save, feedback] = useSettingSaver(user, onUserChange);
  const current = user.preferences.theme;

  return (
    <>
      <SettingsGroup
        title="Theme"
        description="Saved to your account, so it follows you to every device."
      >
        <div className="theme-cards" role="radiogroup" aria-label="Theme">
          {THEMES.map((theme) => (
            <button
              type="button"
              key={theme.value}
              role="radio"
              aria-checked={current === theme.value}
              className="theme-card"
              onClick={() => save({ theme: theme.value })}
              data-cy={`theme-${theme.value}`}
            >
              <span
                className={`theme-preview theme-preview--${theme.value}`}
                aria-hidden="true"
              >
                <span className="theme-preview-bar" />
                <span className="theme-preview-line" />
                <span className="theme-preview-line theme-preview-line--short" />
                <span className="theme-preview-button" />
              </span>
              <span className="theme-card-label">{theme.label}</span>
              <span className="theme-card-description">
                {theme.description}
              </span>
            </button>
          ))}
        </div>
      </SettingsGroup>
      {feedback}
    </>
  );
}

export function AccessibilitySettings({ user, onUserChange }) {
  const [save, feedback] = useSettingSaver(user, onUserChange);
  const prefs = user.preferences;

  return (
    <>
      <SettingsGroup
        title="Text size"
        description="Makes all text and controls larger, everywhere."
      >
        <OptionList
          legend="Text size"
          name="text_size"
          value={prefs.text_size}
          onChange={(value) => save({ text_size: value })}
          options={[
            { value: "default", label: "Default" },
            {
              value: "large",
              label: "Large",
              description: "About 12% larger.",
            },
            {
              value: "xlarge",
              label: "Extra large",
              description: "About 25% larger.",
            },
          ]}
        />
      </SettingsGroup>
      <SettingsGroup
        title="Contrast"
        description="Stronger text, borders, and focus outlines, with underlined links."
      >
        <OptionList
          legend="Contrast"
          name="contrast"
          value={prefs.contrast}
          onChange={(value) => save({ contrast: value })}
          options={[
            { value: "standard", label: "Standard" },
            { value: "high", label: "High contrast" },
          ]}
        />
      </SettingsGroup>
      <SettingsGroup
        title="Motion"
        description="Dialogs, menus, and loading placeholders animate subtly."
      >
        <OptionList
          legend="Motion"
          name="motion"
          value={prefs.motion}
          onChange={(value) => save({ motion: value })}
          options={[
            {
              value: "system",
              label: "Follow system",
              description: "Use your device's reduce-motion setting.",
            },
            { value: "standard", label: "Standard" },
            {
              value: "reduced",
              label: "Reduced motion",
              description: "Turn animations and smooth scrolling off.",
            },
          ]}
        />
      </SettingsGroup>
      {feedback}
    </>
  );
}

export function NotificationSettings({ user, onUserChange }) {
  const [save, feedback] = useSettingSaver(user, onUserChange);

  return (
    <>
      <SettingsGroup
        title="Email notifications"
        description={`Sent to ${user.email}.`}
      >
        <div className="switch-list">
          {user.role === "teacher" && (
            <Switch
              label="School access updates"
              description="When a school approves or declines your request to join."
              checked={user.notifications.request_updates}
              onChange={(value) => save({ notify_request_updates: value })}
            />
          )}
          {user.role === "admin" && (
            <Switch
              label="New teacher access requests"
              description="When a teacher asks to join your school. Other administrators are notified separately."
              checked={user.notifications.new_requests}
              onChange={(value) => save({ notify_new_requests: value })}
            />
          )}
          <div className="switch-row switch-row--locked">
            <div className="switch-text">
              <span className="switch-label">
                <Lock size={13} aria-hidden="true" /> Security notices
              </span>
              <span className="switch-description">
                When your email or password changes. Always on, to protect your
                account.
              </span>
            </div>
            <span className="tag">Always on</span>
          </div>
          {user.role === "substitute" && (
            <p className="field-hint">
              Access codes a teacher emails to you are part of how you receive
              access, so they are always delivered.
            </p>
          )}
        </div>
      </SettingsGroup>
      {feedback}
    </>
  );
}

const PHOTO_AUDIENCE = {
  teacher: "the administrators of a school you ask to join",
  substitute: "teachers whose access codes you redeem",
};

export function PrivacySettings({ user, onUserChange }) {
  const [save, feedback] = useSettingSaver(user, onUserChange);

  return (
    <>
      <SettingsGroup
        title="Profile photo"
        description="You always see your own photo."
      >
        {user.role === "admin" ? (
          <p className="field-hint">
            Administrator photos are not shown to anyone else.
          </p>
        ) : (
          <div className="switch-list">
            <Switch
              label="Show my photo to others"
              description={`Lets ${PHOTO_AUDIENCE[user.role]} see your photo. When off, they see your initials.`}
              checked={user.privacy.show_photo}
              onChange={(value) => save({ show_photo: value })}
            />
          </div>
        )}
      </SettingsGroup>
      {feedback}
      <SettingsGroup title="How your information is used">
        <ul className="privacy-list">
          <li>
            Your name and email identify you to the people you work with:
            teachers see the substitute who used their code, and school
            administrators see teachers who ask to join.
          </li>
          <li>
            Substitutes see only the classes and categories a teacher shared,
            and only during the access window. Teachers can revoke access at any
            time.
          </li>
          <li>
            Administrators see their school&apos;s class directory, never lesson
            plans, notes, rosters, or seating charts.
          </li>
          <li>
            Your password is stored only as a secure hash. Settings and photos
            are never shared outside Substitute Handoff.
          </li>
        </ul>
      </SettingsGroup>
    </>
  );
}
