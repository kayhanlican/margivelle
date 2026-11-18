import { useState } from "react";
import { KeyRound, Mail } from "lucide-react";

import { apiRequest } from "../api.js";
import { sharedLabels } from "../categories.js";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import CopyButton from "../components/CopyButton.jsx";
import { formatDateTime } from "../dates.js";

const STATUS_LABELS = {
  unused: "Not used yet",
  scheduled: "Scheduled",
  active: "Active",
  expired: "Expired",
  revoked: "Revoked",
};

// Email form for one unused code.  On failure the address stays filled in so
// the teacher can press Send again.
export function ShareForm({ code, onShared }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(code.recipient_email ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await apiRequest(`/api/v1/access-codes/${code.access_code_id}/share`, {
        method: "POST",
        body: { email },
      });
      setMessage(`Code sent to ${email}.`);
      setOpen(false);
      onShared();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="access-share">
      {!open && (
        <button
          type="button"
          className="dashboard-small-button"
          onClick={() => setOpen(true)}
        >
          <Mail size={15} /> Share by Email
        </button>
      )}
      {open && (
        <form className="access-share-form" onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="substitute@example.com"
            aria-label="Substitute's email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={busy}
          />
          <button
            type="submit"
            className="dashboard-small-button"
            disabled={busy}
          >
            {busy ? "Sending..." : "Send"}
          </button>
          <button
            type="button"
            className="dashboard-small-button"
            onClick={() => setOpen(false)}
            disabled={busy}
          >
            Cancel
          </button>
        </form>
      )}
      {message && <p className="access-share-message">{message}</p>}
      {error && (
        <p className="dashboard-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default function AccessCodeRow({ code, onChange }) {
  const [confirmingRevoke, setConfirmingRevoke] = useState(false);
  const canRevoke = code.status !== "revoked" && code.status !== "expired";

  async function revoke() {
    await apiRequest(`/api/v1/access-codes/${code.access_code_id}/revoke`, {
      method: "POST",
    });
    setConfirmingRevoke(false);
    onChange();
  }

  return (
    <div
      className="teacher-access-grant"
      data-cy="code-row"
      data-code={code.code}
    >
      <div className="teacher-access-grant-person">
        <div className="teacher-access-person-avatar" aria-hidden="true">
          <KeyRound size={18} />
        </div>
        <div>
          <strong className="access-code-text">{code.code}</strong>
          <span
            className={`teacher-access-status teacher-access-status-${code.status}`}
          >
            {STATUS_LABELS[code.status]}
          </span>
          <p className="access-code-details">
            {code.classes.map((classroom) => classroom.name).join(", ") ||
              "No classes (deleted)"}
            <br />
            Shares: {sharedLabels(code.shared)}
            {code.recipient_email && (
              <>
                <br />
                Sent to {code.recipient_email}
              </>
            )}
            {code.substitute_name && (
              <>
                <br />
                Used by {code.substitute_name}
              </>
            )}
          </p>
        </div>
      </div>

      <div className="teacher-access-grant-window">
        <div>
          <span>Starts</span>
          <time>{formatDateTime(code.starts_at)}</time>
        </div>
        <div>
          <span>Until</span>
          <time>{formatDateTime(code.ends_at)}</time>
        </div>
        <div className="access-code-actions">
          <CopyButton text={code.code} />
          {canRevoke && (
            <button
              type="button"
              className="dashboard-small-button dashboard-danger-button"
              onClick={() => setConfirmingRevoke(true)}
              data-cy="revoke-code"
            >
              Revoke
            </button>
          )}
        </div>
        {code.status === "unused" && (
          <ShareForm code={code} onShared={onChange} />
        )}
      </div>

      {confirmingRevoke && (
        <ConfirmDialog
          title="Revoke access code?"
          message={`${code.code} will stop working immediately. A substitute who used it loses access on their next page load.`}
          confirmLabel="Revoke"
          onCancel={() => setConfirmingRevoke(false)}
          onConfirm={revoke}
        />
      )}
    </div>
  );
}
