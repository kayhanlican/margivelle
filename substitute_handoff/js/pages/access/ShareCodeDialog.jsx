import { useState } from "react";

import { apiRequest } from "../../api.js";
import Modal from "../../components/Modal.jsx";

// Email an unused code.  If sending fails, the address stays filled in so
// the teacher can press Send again.
export default function ShareCodeDialog({ code, onClose, onShared }) {
  const [email, setEmail] = useState(code.recipient_email ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/api/v1/access-codes/${code.access_code_id}/share`, {
        method: "POST",
        body: { email },
      });
      onShared(email);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Share Code by Email" onClose={onClose} busy={busy}>
      <form className="classroom-editor-form" onSubmit={handleSubmit}>
        <p className="classroom-editor-hint">
          We will email <strong>{code.code}</strong> with instructions. Only the
          substitute account with this email address can redeem it.
        </p>
        <label>
          Substitute&apos;s Email
          <input
            type="email"
            name="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={busy}
          />
        </label>
        {error && (
          <p className="classroom-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="classroom-modal-actions">
          <button
            type="button"
            className="classroom-secondary-button"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="classroom-primary-button"
            disabled={busy}
            data-cy="send-email"
          >
            {busy ? "Sending..." : "Send"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
