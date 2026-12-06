import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ImageUp, Trash2 } from "lucide-react";

import { apiRequest } from "../../api.js";
import Avatar from "../../components/Avatar.jsx";
import { Notice } from "../../components/Feedback.jsx";
import { ROLE_LABELS } from "../../components/UserMenu.jsx";
import { formatDate } from "../../dates.js";
import SettingsGroup from "./SettingsGroup.jsx";

const PHOTO_TYPES = "image/png,image/jpeg,image/webp";
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

// How each role's role and school were set; neither is changed here.
const ACCOUNT_NOTE = {
  substitute: "You chose your role when you signed up.",
  teacher:
    "You chose your role when you signed up. Your school's administrators confirm your school.",
  admin:
    "Your administrator account was set up with Margivelle for your school.",
};

export default function ProfileSettings({ user, onUserChange }) {
  return (
    <>
      <PhotoForm user={user} onUserChange={onUserChange} />
      <NameForm user={user} onUserChange={onUserChange} />
      <SettingsGroup title="Account" description={ACCOUNT_NOTE[user.role]}>
        <dl className="summary">
          <div>
            <dt>Email</dt>
            <dd>
              {user.email} <Link to="/settings/security">Change</Link>
            </dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{ROLE_LABELS[user.role]}</dd>
          </div>
          {user.role !== "substitute" && (
            <div>
              <dt>School</dt>
              <dd>
                {user.school ? user.school.name : "Waiting for school approval"}
              </dd>
            </div>
          )}
          <div>
            <dt>Member since</dt>
            <dd>{formatDate(user.created_at.slice(0, 10))}</dd>
          </div>
        </dl>
      </SettingsGroup>
    </>
  );
}

function PhotoForm({ user, onUserChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  async function upload(file) {
    if (!file) return;
    if (file.size > PHOTO_MAX_BYTES) {
      setMessage({ tone: "error", text: "Photos must be 2 MB or smaller." });
      return;
    }
    const body = new FormData();
    body.append("photo", file);
    setBusy(true);
    setMessage(null);
    try {
      onUserChange(
        await apiRequest("/api/v1/accounts/me/avatar", {
          method: "POST",
          body,
        }),
      );
      setMessage({ tone: "success", text: "Photo updated." });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
      input.current.value = "";
    }
  }

  async function remove() {
    setBusy(true);
    setMessage(null);
    try {
      onUserChange(
        await apiRequest("/api/v1/accounts/me/avatar", { method: "DELETE" }),
      );
      setMessage({ tone: "success", text: "Photo removed." });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsGroup
      title="Photo"
      description="PNG, JPEG, or WebP, up to 2 MB. Shown in your account menu."
    >
      <div className="photo-row">
        <Avatar fullname={user.fullname} url={user.avatar_url} size="xl" />
        <div className="button-row">
          <input
            ref={input}
            className="visually-hidden"
            type="file"
            accept={PHOTO_TYPES}
            id="photo-input"
            onChange={(event) => upload(event.target.files[0])}
            data-cy="photo-input"
          />
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => input.current.click()}
            disabled={busy}
          >
            <ImageUp size={15} />
            {user.avatar_url ? "Replace photo" : "Upload photo"}
          </button>
          {user.avatar_url && (
            <button
              type="button"
              className="btn btn--danger-quiet"
              onClick={remove}
              disabled={busy}
            >
              <Trash2 size={15} /> Remove
            </button>
          )}
        </div>
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </SettingsGroup>
  );
}

function NameForm({ user, onUserChange }) {
  const [fullname, setFullname] = useState(user.fullname);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      onUserChange(
        await apiRequest("/api/v1/accounts/me", {
          method: "PATCH",
          body: { fullname },
        }),
      );
      setMessage({ tone: "success", text: "Name saved." });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsGroup
      title="Name"
      description="Teachers, substitutes, and administrators see this name."
    >
      <form className="form settings-form" onSubmit={handleSubmit}>
        <div className="field">
          <label className="field-label" htmlFor="profile-name">
            Full name
          </label>
          <input
            id="profile-name"
            className="input"
            value={fullname}
            onChange={(event) => setFullname(event.target.value)}
            placeholder="e.g., Jordan Lee"
            autoComplete="name"
            maxLength={200}
            required
          />
        </div>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <div className="button-row">
          <button
            type="submit"
            className="btn btn--primary"
            disabled={busy || fullname.trim() === user.fullname}
          >
            {busy ? "Saving…" : "Save name"}
          </button>
        </div>
      </form>
    </SettingsGroup>
  );
}
