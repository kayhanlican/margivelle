import { useState } from "react";

import { apiRequest } from "../api.js";
import Dialog from "./Dialog.jsx";

// Shown over the current page when a change is refused because the session
// ended.  Logging in again here keeps the page, and anything typed on it, as
// it is; the user then saves again.  Only the same account can log in.
export default function SessionExpiredDialog({ user, onLoggedIn, onClose }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const me = await apiRequest("/api/v1/accounts/sessions", {
        method: "POST",
        body: { email: user.email, password },
      });
      onLoggedIn(me);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Your session expired"
      description="Log in again to keep working. Nothing on this page was lost; save again once you're back."
      onClose={onClose}
      busy={busy}
      size="narrow"
      onSubmit={handleSubmit}
      footer={
        <>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onClose}
            disabled={busy}
          >
            Not now
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={busy || !password}
            data-cy="session-login"
          >
            {busy ? "Logging in…" : "Log in"}
          </button>
        </>
      }
    >
      <div className="form" data-cy="session-expired">
        <div className="field">
          <label className="field-label" htmlFor="session-email">
            Email
          </label>
          <input
            id="session-email"
            className="input"
            type="email"
            value={user.email}
            readOnly
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="session-password">
            Password
          </label>
          <input
            id="session-password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            data-autofocus
            data-cy="session-password"
          />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
