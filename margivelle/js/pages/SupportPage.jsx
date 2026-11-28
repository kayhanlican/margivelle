import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail } from "lucide-react";

import { apiRequest, useApiData } from "../api.js";
import { Notice } from "../components/Feedback.jsx";
import { AuthLayout } from "../components/PublicLayout.jsx";

const MESSAGE_MAX = 5000;

// Contact Support, open with or without logging in.  The message is emailed
// to the support address (see api/support.py), which is also shown so
// people can write to it directly.  Logged-in users send as their account.
export default function SupportPage() {
  const info = useApiData("/api/v1/support");
  const user = info.data?.user ?? null;
  const supportEmail = info.data?.email;

  return (
    <AuthLayout
      eyebrow="Support"
      statement="Questions, problems, or feedback? We read every message."
      points={[
        "Teachers, substitutes, and administrators can all write to us.",
        "When you're logged in, we include your account so we can help faster.",
      ]}
    >
      <div className="auth-card">
        <h1 className="auth-title">Contact support</h1>
        <p className="auth-subtitle">
          Tell us what you need, and we&apos;ll reply by email.
        </p>
        {info.error && <Notice tone="error">{info.error}</Notice>}
        {info.data && <SupportForm user={user} supportEmail={supportEmail} />}
        {supportEmail && (
          <p className="auth-alt support-direct" data-cy="support-email">
            <Mail size={15} aria-hidden="true" /> Prefer email? Write to{" "}
            <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
          </p>
        )}
        <p className="auth-alt">
          {user ? (
            <Link to="/dashboard">Back to Margivelle</Link>
          ) : (
            <Link to="/login">Back to log in</Link>
          )}
        </p>
      </div>
    </AuthLayout>
  );
}

function SupportForm({ user, supportEmail }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
    website: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState(null);

  function update(field) {
    return (event) => setForm({ ...form, [field]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const body = {
      subject: form.subject,
      message: form.message,
      ...(user ? {} : { name: form.name, email: form.email }),
      ...(form.website ? { website: form.website } : {}),
    };
    try {
      await apiRequest("/api/v1/support", { method: "POST", body });
      setSentTo(user ? user.email : form.email);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <div data-cy="support-sent">
        <Notice tone="success">
          Thanks, your message was sent to {supportEmail}. We&apos;ll reply to{" "}
          {sentTo}.
        </Notice>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      {user ? (
        <p className="muted" data-cy="support-as">
          Sending as <strong>{user.fullname}</strong> ({user.email})
        </p>
      ) : (
        <>
          <div className="field">
            <label className="field-label" htmlFor="support-name">
              Your name
            </label>
            <input
              id="support-name"
              className="input"
              name="name"
              autoComplete="name"
              value={form.name}
              onChange={update("name")}
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="support-email">
              Your email
            </label>
            <input
              id="support-email"
              className="input"
              type="email"
              name="email"
              autoComplete="email"
              value={form.email}
              onChange={update("email")}
              required
            />
          </div>
        </>
      )}
      <div className="field">
        <label className="field-label" htmlFor="support-subject">
          Subject
        </label>
        <input
          id="support-subject"
          className="input"
          name="subject"
          maxLength={200}
          value={form.subject}
          onChange={update("subject")}
          required
        />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="support-message">
          Message
        </label>
        <textarea
          id="support-message"
          className="textarea"
          name="message"
          rows={6}
          maxLength={MESSAGE_MAX}
          value={form.message}
          onChange={update("message")}
          required
        />
      </div>
      {/* Hidden from people; bots that fill it in are ignored by the server. */}
      <div className="visually-hidden" aria-hidden="true">
        <label htmlFor="support-website">Website</label>
        <input
          id="support-website"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={form.website}
          onChange={update("website")}
        />
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        className="btn btn--primary btn--lg btn--block"
        disabled={busy}
        data-cy="support-submit"
      >
        {busy ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
