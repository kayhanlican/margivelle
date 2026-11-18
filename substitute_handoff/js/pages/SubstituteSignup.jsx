import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { GraduationCap, UserRound } from "lucide-react";

import { Segmented } from "../components/Controls.jsx";

import { apiRequest } from "../api.js";
import { readStoredPreferences } from "../preferences.js";
import { AuthLayout } from "../components/PublicLayout.jsx";

const PASSWORD_MIN = 8;

const ROLE_OPTIONS = [
  { value: "substitute", label: "Substitute teacher", icon: UserRound },
  { value: "teacher", label: "Teacher", icon: GraduationCap },
];

const ROLE_COPY = {
  substitute: {
    eyebrow: "For substitute teachers",
    statement: "Walk into every classroom knowing the plan.",
    points: [
      "Redeem the code a teacher gives you.",
      "See their lesson plans, notes, roster, and seating, as they chose.",
      "Access opens and closes on the teacher's schedule.",
    ],
    subtitle: "Use the email address teachers will send codes to.",
  },
  teacher: {
    eyebrow: "For teachers",
    statement: "Your classroom logbook, ready to hand over.",
    points: [
      "Create your account, then ask your school to confirm you.",
      "Keep lesson plans, notes, roster, and seating together.",
      "Create a code when you need a substitute.",
    ],
    subtitle:
      "After signing up, you'll ask your school's administrators to confirm you.",
  },
};

// Signup for substitutes and teachers.  Teachers start without a school and
// request one next; administrator accounts are created by schools only.
export default function SubstituteSignup() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [role, setRole] = useState(
    searchParams.get("role") === "teacher" ? "teacher" : "substitute",
  );
  const copy = ROLE_COPY[role];
  const [form, setForm] = useState({
    fullname: "",
    email: "",
    password: "",
    confirm: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  const passwordShort =
    form.password.length > 0 && form.password.length < PASSWORD_MIN;
  const mismatch = form.confirm.length > 0 && form.confirm !== form.password;

  async function handleSubmit(event) {
    event.preventDefault();
    if (form.password.length < PASSWORD_MIN || form.password !== form.confirm) {
      setError("Check your password: it needs 8 characters and must match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      // The server creates the session and sets the cookie.
      await apiRequest("/api/v1/accounts", {
        method: "POST",
        body: {
          fullname: form.fullname,
          email: form.email,
          password: form.password,
          role,
        },
      });
      // Appearance chosen before signing up becomes the account's own.
      await apiRequest("/api/v1/accounts/me/settings", {
        method: "PATCH",
        body: readStoredPreferences(),
      });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow={copy.eyebrow}
      statement={copy.statement}
      points={copy.points}
    >
      <div className="auth-card">
        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">{copy.subtitle}</p>
        <form className="form" onSubmit={handleSubmit}>
          <div className="field">
            <span className="field-label" id="signup-role-label">
              I am a
            </span>
            <Segmented
              label="I am a"
              value={role}
              options={ROLE_OPTIONS}
              onChange={setRole}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="signup-name">
              Full name
            </label>
            <input
              id="signup-name"
              className="input"
              name="fullname"
              autoComplete="name"
              placeholder="e.g., Jordan Lee"
              value={form.fullname}
              onChange={update}
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="signup-email">
              Email
            </label>
            <input
              id="signup-email"
              className="input"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@school.edu"
              value={form.email}
              onChange={update}
              required
            />
          </div>
          <div className="form-row">
            <div className="field">
              <label className="field-label" htmlFor="signup-password">
                Password
              </label>
              <input
                id="signup-password"
                className="input"
                type="password"
                name="password"
                autoComplete="new-password"
                placeholder="Create a password"
                value={form.password}
                onChange={update}
                aria-describedby="signup-password-hint"
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="signup-confirm">
                Confirm password
              </label>
              <input
                id="signup-confirm"
                className="input"
                type="password"
                name="confirm"
                autoComplete="new-password"
                placeholder="Confirm your password"
                value={form.confirm}
                onChange={update}
                required
              />
            </div>
          </div>
          <p
            id="signup-password-hint"
            className={passwordShort || mismatch ? "field-error" : "field-hint"}
          >
            {mismatch ? "The passwords don't match." : "At least 8 characters."}
          </p>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="btn btn--primary btn--lg btn--block"
            disabled={busy}
          >
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>
        <p className="auth-alt">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
