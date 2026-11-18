import { useState } from "react";
import { Send } from "lucide-react";

import { apiRequest } from "../../api.js";

// Email form for one unused code.  If sending fails, the address stays
// filled in so the teacher can press Send again.
export default function ShareForm({ code, onShared, focusFirst = false }) {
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
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="share-form" onSubmit={handleSubmit}>
      <div className="field">
        <label className="field-label" htmlFor={`share-${code.access_code_id}`}>
          Substitute&apos;s email
        </label>
        <div className="share-form-row">
          <input
            id={`share-${code.access_code_id}`}
            className="input"
            type="email"
            name="email"
            placeholder="substitute@school.edu"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={busy}
            data-autofocus={focusFirst || undefined}
          />
          <button
            type="submit"
            className="btn btn--primary"
            disabled={busy}
            data-cy="send-email"
          >
            <Send size={14} /> {busy ? "Sending…" : "Send"}
          </button>
        </div>
        <p className="field-hint">
          Only the substitute account with this email can redeem the code.
        </p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
