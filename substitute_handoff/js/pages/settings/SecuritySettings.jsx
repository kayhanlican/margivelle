import { useState } from "react";
import { LogOut, ShieldCheck } from "lucide-react";

import { apiRequest, useApiData } from "../../api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";
import { Notice } from "../../components/Feedback.jsx";
import { formatDateTime } from "../../dates.js";
import SettingsGroup from "./SettingsGroup.jsx";

const PASSWORD_MIN = 8;

export default function SecuritySettings({ user, onUserChange }) {
  return (
    <>
      <EmailForm user={user} onUserChange={onUserChange} />
      <PasswordForm />
      <Sessions />
    </>
  );
}

function PasswordField({ id, label, value, onChange, autoComplete, hint }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        type="password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        placeholder={hint}
        required
      />
    </div>
  );
}

function EmailForm({ user, onUserChange }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const updated = await apiRequest("/api/v1/accounts/me/email", {
        method: "POST",
        body: { email, current_password: password },
      });
      onUserChange(updated);
      setEmail("");
      setPassword("");
      setMessage({
        tone: "success",
        text: `Your email is now ${updated.email}. We sent a notice to both addresses.`,
      });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsGroup
      title="Email"
      description={
        user.role === "substitute"
          ? "You sign in with this address, and teachers email codes to it. Codes emailed to an address before it became yours can't be redeemed; ask the teacher to share them again."
          : "You sign in with this address."
      }
    >
      <form className="form settings-form" onSubmit={handleSubmit}>
        <p className="field-hint">
          Current email: <strong>{user.email}</strong>
        </p>
        <div className="field">
          <label className="field-label" htmlFor="new-email">
            New email
          </label>
          <input
            id="new-email"
            className="input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@school.edu"
            autoComplete="email"
            required
          />
        </div>
        <PasswordField
          id="email-password"
          label="Current password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          hint="Confirm it's you"
        />
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <div className="button-row">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? "Changing…" : "Change email"}
          </button>
        </div>
      </form>
    </SettingsGroup>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const mismatch = confirm.length > 0 && confirm !== next;

  async function handleSubmit(event) {
    event.preventDefault();
    if (next.length < PASSWORD_MIN || next !== confirm) {
      setMessage({
        tone: "error",
        text: "The new password needs 8 characters and must match.",
      });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await apiRequest("/api/v1/accounts/me/password", {
        method: "POST",
        body: { current_password: current, new_password: next },
      });
      setCurrent("");
      setNext("");
      setConfirm("");
      setMessage({
        tone: "success",
        text: "Password changed. Your other sessions were signed out.",
      });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsGroup
      title="Password"
      description="At least 8 characters. Changing it signs you out everywhere else."
    >
      <form className="form settings-form" onSubmit={handleSubmit}>
        <PasswordField
          id="current-password"
          label="Current password"
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
          hint="Your current password"
        />
        <div className="form-row">
          <PasswordField
            id="new-password"
            label="New password"
            value={next}
            onChange={setNext}
            autoComplete="new-password"
            hint="Create a password"
          />
          <PasswordField
            id="confirm-password"
            label="Confirm new password"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            hint="Confirm your password"
          />
        </div>
        {mismatch && (
          <p className="field-error">The passwords don&apos;t match.</p>
        )}
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <div className="button-row">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? "Changing…" : "Change password"}
          </button>
        </div>
      </form>
    </SettingsGroup>
  );
}

function Sessions() {
  const { data, error, reload } = useApiData("/api/v1/accounts/me/sessions");
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");

  async function signOutOthers() {
    await apiRequest("/api/v1/accounts/me/sessions/others", {
      method: "DELETE",
    });
    setConfirming(false);
    setMessage("Your other sessions were signed out.");
    reload();
  }

  return (
    <SettingsGroup
      title="Sessions"
      description="You stay signed in for 24 hours on each device, then sign in again."
    >
      {error && <Notice tone="error">{error}</Notice>}
      {data && (
        <dl className="summary">
          <div>
            <dt>This device</dt>
            <dd>
              <span className="status status--active">Signed in</span> since{" "}
              {formatDateTime(data.current.started_at)}
            </dd>
          </div>
          <div>
            <dt>Expires</dt>
            <dd>{formatDateTime(data.current.expires_at)}</dd>
          </div>
          <div>
            <dt>Other sessions</dt>
            <dd>
              {data.other_sessions === 0
                ? "None"
                : `${data.other_sessions} other device${data.other_sessions === 1 ? "" : "s"} or browser${data.other_sessions === 1 ? "" : "s"}`}
            </dd>
          </div>
        </dl>
      )}
      {message && <Notice tone="success">{message}</Notice>}
      <div className="button-row">
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => setConfirming(true)}
          disabled={!data || data.other_sessions === 0}
        >
          <LogOut size={15} /> Sign out other sessions
        </button>
      </div>
      <p className="field-hint settings-inline-note">
        <ShieldCheck size={14} aria-hidden="true" /> We always email you when
        your email or password changes.
      </p>
      {confirming && (
        <ConfirmDialog
          title="Sign out other sessions?"
          message="Every other browser and device signed in to your account will need to sign in again."
          confirmLabel="Sign out others"
          onCancel={() => setConfirming(false)}
          onConfirm={signOutOthers}
        />
      )}
    </SettingsGroup>
  );
}
