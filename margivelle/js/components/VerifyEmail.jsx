import { useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";

import { apiRequest } from "../api.js";
import { Notice } from "./Feedback.jsx";
import PageHeader from "./PageHeader.jsx";

// Shown instead of every page until the account's email address is
// verified.  The server emails a six-digit code at signup and after an
// email change; entering it here unlocks the account (see verification.py).
export default function VerifyEmail({ user, onUserChange }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [changing, setChanging] = useState(false);

  async function handleVerify(event) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const me = await apiRequest("/api/v1/accounts/me/verify-email", {
        method: "POST",
        body: { code },
      });
      onUserChange(me);
    } catch (err) {
      setStatus({ tone: "error", text: err.message });
      setBusy(false);
    }
  }

  async function handleResend() {
    setStatus(null);
    try {
      await apiRequest("/api/v1/accounts/me/verify-email/resend", {
        method: "POST",
      });
      setCode("");
      setStatus({
        tone: "success",
        text: `We sent a new code to ${user.email}.`,
      });
    } catch (err) {
      setStatus({ tone: "error", text: err.message });
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="One last step"
        title="Verify your email"
        description="Margivelle uses your email to sign you in and to send you access codes, so we check that it's yours."
      />
      <div className="onboarding">
        <section className="request-status" data-cy="verify-email">
          <span className="request-status-mark request-status-mark--pending">
            <MailCheck size={20} aria-hidden="true" />
          </span>
          <div className="request-status-body">
            <h2 className="request-status-title">Enter the code we emailed</h2>
            <p className="muted">
              We sent a six-digit code to <strong>{user.email}</strong>. It
              expires in 15 minutes. Check your spam folder if you don&apos;t
              see it.
            </p>
            <form className="verify-form" onSubmit={handleVerify}>
              <label className="field-label" htmlFor="verify-code">
                Verification code
              </label>
              <div className="verify-row">
                <input
                  id="verify-code"
                  className="input code-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9 ]*"
                  maxLength={7}
                  placeholder="000000"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  data-cy="verify-code"
                  required
                />
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={busy || code.replace(/\s/g, "").length !== 6}
                  data-cy="verify-submit"
                >
                  {busy ? "Verifying…" : "Verify"}
                </button>
              </div>
            </form>
            <div aria-live="polite" className="verify-status">
              {status && <Notice tone={status.tone}>{status.text}</Notice>}
            </div>
            <div className="button-row">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={handleResend}
                data-cy="verify-resend"
              >
                Send a new code
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setChanging((value) => !value)}
                aria-expanded={changing}
              >
                Use a different email
              </button>
            </div>
            {changing && (
              <ChangeEmailForm
                onChanged={(me) => {
                  setChanging(false);
                  setCode("");
                  setStatus({
                    tone: "success",
                    text: `We sent a code to ${me.email}.`,
                  });
                  onUserChange(me);
                }}
              />
            )}
            <p className="muted verify-help">
              Need help? <Link to="/support">Contact support</Link>
            </p>
          </div>
        </section>
      </div>
    </>
  );
}

// For a mistyped address: change it (with the password) and get a new code.
function ChangeEmailForm({ onChanged }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onChanged(
        await apiRequest("/api/v1/accounts/me/email", {
          method: "POST",
          body: { email, current_password: password },
        }),
      );
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="form verify-change" onSubmit={handleSubmit}>
      <div className="field">
        <label className="field-label" htmlFor="verify-new-email">
          Correct email
        </label>
        <input
          id="verify-new-email"
          className="input"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="verify-password">
          Password
        </label>
        <input
          id="verify-password"
          className="input"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? "Sending…" : "Send code to this email"}
        </button>
      </div>
    </form>
  );
}
