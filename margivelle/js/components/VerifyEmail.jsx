import { useState } from "react";
import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";

import { apiRequest } from "../api.js";
import { Notice } from "./Feedback.jsx";

// The "Check your email" card, centered on the page: enter the six-digit
// code, ask for a new one, or start over with a different address.  Used
// for new signups (SignupVerifyPage) and after an account changes its email
// (VerifyEmail below).  onVerify(code) and onResend() call the server and
// throw on failure; onDifferentEmail is the "Use a different email" action.
export function CodeCheck({
  email,
  intro,
  onVerify,
  onResend,
  onDifferentEmail,
  differentEmailExpanded,
  children,
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  async function handleVerify(event) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      await onVerify(code.replace(/\s/g, ""));
    } catch (err) {
      setStatus({ tone: "error", text: err.message });
      setBusy(false);
    }
  }

  async function handleResend() {
    setStatus(null);
    try {
      await onResend();
      setCode("");
      setStatus({ tone: "success", text: `We sent a new code to ${email}.` });
    } catch (err) {
      setStatus({ tone: "error", text: err.message });
    }
  }

  return (
    <div className="verify-page">
      <section className="verify-card" data-cy="verify-email">
        <span className="verify-mark">
          <MailCheck size={22} aria-hidden="true" />
        </span>
        <span className="eyebrow">{intro}</span>
        <h1 className="verify-title">Check your email</h1>
        <p className="verify-text">
          We sent a six-digit code to <strong>{email}</strong>. It expires in 15
          minutes. Check your spam folder if you don&apos;t see it.
        </p>
        <form className="verify-form" onSubmit={handleVerify}>
          <label className="visually-hidden" htmlFor="verify-code">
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
        <div className="verify-actions">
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
            onClick={onDifferentEmail}
            aria-expanded={differentEmailExpanded}
            data-cy="verify-different-email"
          >
            Use a different email
          </button>
        </div>
        {children}
        <p className="muted verify-help">
          Need help? <Link to="/support">Contact support</Link>
        </p>
      </section>
    </div>
  );
}

// Shown instead of every page while a signed-in account's new email address
// is unverified (after an email change; see verification.py).
export default function VerifyEmail({ user, onUserChange }) {
  const [changing, setChanging] = useState(false);

  return (
    <CodeCheck
      email={user.email}
      intro="Confirm your new address"
      onVerify={async (code) =>
        onUserChange(
          await apiRequest("/api/v1/accounts/me/verify-email", {
            method: "POST",
            body: { code },
          }),
        )
      }
      onResend={() =>
        apiRequest("/api/v1/accounts/me/verify-email/resend", {
          method: "POST",
        })
      }
      onDifferentEmail={() => setChanging((value) => !value)}
      differentEmailExpanded={changing}
    >
      {changing && (
        <ChangeEmailForm
          onChanged={(me) => {
            setChanging(false);
            onUserChange(me);
          }}
        />
      )}
    </CodeCheck>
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
